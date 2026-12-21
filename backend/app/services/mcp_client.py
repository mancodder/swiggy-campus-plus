"""
Swiggy Food MCP integration service.

Official references:
- Endpoint: https://mcp.swiggy.com/food (Streamable HTTP transport)
- Docs:     https://mcp.swiggy.com/builders/docs/
- Manifest: https://github.com/Swiggy/swiggy-mcp-server-manifest

Authentication:
- OAuth 2.1 with PKCE (S256)
- RFC 8414 (/.well-known/oauth-authorization-server)
- RFC 9728 (/.well-known/oauth-protected-resource)
- Dynamic Client Registration when supported

Safety rule:
- NEVER auto-place a real order. Mutating cart/order tools require explicit user confirmation.
- When OAuth credentials are missing or connection fails, gracefully switch to clearly labeled
  DEMO MODE without blocking the user experience.
"""

import base64
import hashlib
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode
import httpx
from app.config import get_settings


# Official documented Swiggy Food MCP tools referenced in Swiggy Builders docs.
# Live tools/list response always supersedes this reference list when connected.
DOCUMENTED_FOOD_TOOLS = [
    {"name": "get_addresses", "description": "Retrieve saved Swiggy delivery addresses.", "category": "read", "mutating": False},
    {"name": "search_restaurants", "description": "Search open restaurants near an address by query or cuisine.", "category": "read", "mutating": False},
    {"name": "search_menu", "description": "Search dishes and items across restaurants with variant schemas.", "category": "read", "mutating": False},
    {"name": "get_restaurant_menu", "description": "Fetch paginated categories and menu items for a restaurant.", "category": "read", "mutating": False},
    {"name": "get_food_cart", "description": "Retrieve current active Swiggy food cart contents.", "category": "read", "mutating": False},
    {"name": "fetch_food_coupons", "description": "Discover applicable coupons and offers for the active cart.", "category": "read", "mutating": False},
    {"name": "update_food_cart", "description": "Update items, variations, or add-ons in the Swiggy food cart (requires confirmation).", "category": "write", "mutating": True},
    {"name": "apply_food_coupon", "description": "Apply a coupon code to the active cart (requires confirmation).", "category": "write", "mutating": True},
]

MUTATING_TOOLS = {"update_food_cart", "apply_food_coupon", "place_food_order", "clear_food_cart"}


def _pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return verifier, challenge


class SwiggyMcpService:
    def __init__(self):
        self.settings = get_settings()
        self.endpoint = self.settings.swiggy_mcp_url.rstrip("/")
        self._access_token: Optional[str] = self.settings.swiggy_mcp_access_token or None
        self._session_id: Optional[str] = None
        self._discovered_tools: List[Dict[str, Any]] = []
        self._oauth_metadata: Optional[Dict[str, Any]] = None
        self._pending_pkce: Dict[str, Dict[str, str]] = {}
        self._last_error: Optional[str] = None
        self._last_checked: Optional[str] = None
        self._mode: str = "demo"  # "connected" | "demo" | "disconnected"
        self._force_demo: bool = False

    def _headers(self) -> Dict[str, str]:
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
        }
        if self._access_token:
            headers["Authorization"] = f"Bearer {self._access_token}"
        if self._session_id:
            headers["Mcp-Session-Id"] = self._session_id
        return headers

    def get_status(self) -> Dict[str, Any]:
        if self._access_token and not self._force_demo and self._mode == "connected":
            status = "connected"
            label = "Connected"
            color = "green"
            message = "Connected to live Swiggy Food MCP endpoint with OAuth 2.1 Bearer token."
        elif self._mode == "disconnected" and not self._force_demo:
            status = "disconnected"
            label = "Disconnected"
            color = "red"
            message = self._last_error or "Unable to reach Swiggy Food MCP endpoint."
        else:
            status = "demo"
            label = "Demo Mode"
            color = "orange"
            message = (
                "No live Swiggy OAuth 2.1 token configured. Running realistic DEMO MODE with "
                "local Bennett University restaurant & menu catalog."
            )
            if self._last_error:
                message += f" ({self._last_error})"

        return {
            "status": status,
            "label": label,
            "color": color,
            "endpoint": self.endpoint,
            "docs_url": "https://mcp.swiggy.com/builders/docs/",
            "github_manifest": "https://github.com/Swiggy/swiggy-mcp-server-manifest",
            "transport": "Streamable HTTP (JSON-RPC 2.0)",
            "auth_protocol": "OAuth 2.1 + PKCE (S256)",
            "has_token": bool(self._access_token),
            "force_demo": self._force_demo,
            "session_initialized": bool(self._session_id),
            "tools_count": len(self._discovered_tools) if self._discovered_tools else len(DOCUMENTED_FOOD_TOOLS),
            "tools_source": "live_tools_list" if self._discovered_tools else "documented_reference",
            "last_error": self._last_error,
            "last_checked": self._last_checked,
            "message": message,
            "oauth_metadata_discovered": bool(self._oauth_metadata),
        }

    def set_demo_mode(self, enabled: bool) -> Dict[str, Any]:
        self._force_demo = enabled
        if enabled:
            self._mode = "demo"
        elif self._access_token:
            self._mode = "connected"
        else:
            self._mode = "demo"
        return self.get_status()

    def disconnect(self) -> Dict[str, Any]:
        self._access_token = None
        self._session_id = None
        self._discovered_tools = []
        self._mode = "demo"
        self._last_error = None
        return self.get_status()

    async def discover_oauth_metadata(self) -> Dict[str, Any]:
        """Fetch RFC 9728 / RFC 8414 OAuth metadata from Swiggy MCP origin."""
        origin = "https://mcp.swiggy.com"
        if self.endpoint.startswith("http"):
            parts = self.endpoint.split("/")
            if len(parts) >= 3:
                origin = f"{parts[0]}//{parts[2]}"

        result: Dict[str, Any] = {
            "origin": origin,
            "protected_resource": None,
            "authorization_server": None,
            "errors": [],
        }
        async with httpx.AsyncClient(timeout=8.0) as client:
            for path, key in [
                ("/.well-known/oauth-protected-resource", "protected_resource"),
                ("/.well-known/oauth-authorization-server", "authorization_server"),
            ]:
                try:
                    resp = await client.get(f"{origin}{path}")
                    if resp.status_code == 200:
                        result[key] = resp.json()
                    else:
                        result["errors"].append(f"{path}: HTTP {resp.status_code}")
                except Exception as exc:
                    result["errors"].append(f"{path}: {type(exc).__name__}: {exc}")

        if result["authorization_server"] or result["protected_resource"]:
            self._oauth_metadata = result
        return result

    async def initiate_oauth_pkce(self) -> Dict[str, Any]:
        """Generate OAuth 2.1 PKCE authorization URL (or explain setup steps if unreachable)."""
        verifier, challenge = _pkce_pair()
        state = secrets.token_urlsafe(24)
        redirect_uri = self.settings.swiggy_mcp_redirect_uri
        client_id = self.settings.swiggy_mcp_client_id or "swiggy-campus-plus-local-dev"

        metadata = self._oauth_metadata or await self.discover_oauth_metadata()
        auth_server = metadata.get("authorization_server") or {}
        auth_endpoint = auth_server.get("authorization_endpoint", "https://mcp.swiggy.com/auth/authorize")
        token_endpoint = auth_server.get("token_endpoint", "https://mcp.swiggy.com/auth/token")
        registration_endpoint = auth_server.get("registration_endpoint")

        # Attempt Dynamic Client Registration only if no client_id configured and endpoint discovered
        if not self.settings.swiggy_mcp_client_id and registration_endpoint:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    reg_resp = await client.post(
                        registration_endpoint,
                        json={
                            "client_name": "Swiggy Campus+ Prototype",
                            "redirect_uris": [redirect_uri, "http://localhost/callback"],
                            "grant_types": ["authorization_code", "refresh_token"],
                            "response_types": ["code"],
                            "token_endpoint_auth_method": "none",
                        },
                    )
                    if reg_resp.status_code in (200, 201):
                        reg_data = reg_resp.json()
                        client_id = reg_data.get("client_id", client_id)
            except Exception as exc:
                self._last_error = f"Dynamic registration skipped: {type(exc).__name__}"

        self._pending_pkce[state] = {
            "verifier": verifier,
            "client_id": client_id,
            "token_endpoint": token_endpoint,
            "redirect_uri": redirect_uri,
        }

        params = {
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "scope": "mcp:tools",
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
        return {
            "authorization_url": f"{auth_endpoint}?{urlencode(params)}",
            "token_endpoint": token_endpoint,
            "redirect_uri": redirect_uri,
            "client_id": client_id,
            "state": state,
            "code_challenge_method": "S256",
            "code_challenge_preview": challenge[:16] + "...",
            "metadata_discovered": bool(metadata.get("authorization_server")),
            "discovery_errors": metadata.get("errors", []),
            "note": (
                "Complete sign-in on Swiggy's OAuth 2.1 authorization page. "
                "Localhost callbacks are supported for prototyping; tokens remain backend-only."
            ),
        }

    async def complete_oauth_pkce(self, code: str, state: str) -> Dict[str, Any]:
        pending = self._pending_pkce.pop(state, None)
        if not pending:
            return {"ok": False, "error": "Invalid or expired OAuth state parameter."}

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    pending["token_endpoint"],
                    data={
                        "grant_type": "authorization_code",
                        "code": code,
                        "redirect_uri": pending["redirect_uri"],
                        "client_id": pending["client_id"],
                        "code_verifier": pending["verifier"],
                    },
                    headers={"Content-Type": "application/x-www-form-urlencoded"},
                )
            if resp.status_code != 200:
                self._last_error = f"Token exchange failed: HTTP {resp.status_code}"
                return {"ok": False, "error": self._last_error}
            token_data = resp.json()
            access_token = token_data.get("access_token")
            if not access_token:
                return {"ok": False, "error": "No access_token returned by OAuth server."}
            self._access_token = access_token
            self._force_demo = False
            init_res = await self.initialize_session()
            return {"ok": init_res.get("ok", False), "status": self.get_status()}
        except Exception as exc:
            self._last_error = f"Token exchange error: {type(exc).__name__}: {exc}"
            return {"ok": False, "error": self._last_error}

    def _parse_jsonrpc_response(self, resp: httpx.Response) -> Dict[str, Any]:
        ctype = resp.headers.get("content-type", "")
        if "text/event-stream" in ctype:
            # Parse first SSE data payload containing JSON-RPC object
            import json
            for line in resp.text.splitlines():
                if line.startswith("data:"):
                    raw = line[5:].strip()
                    if raw:
                        return json.loads(raw)
            return {}
        return resp.json()

    async def initialize_session(self) -> Dict[str, Any]:
        """Initialize Streamable HTTP MCP session against https://mcp.swiggy.com/food."""
        self._last_checked = datetime.now(timezone.utc).isoformat()
        if not self._access_token:
            self._mode = "demo"
            self._last_error = "OAuth 2.1 access token not configured."
            return {"ok": False, "mode": "demo", "error": self._last_error}

        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-03-26",
                "capabilities": {},
                "clientInfo": {"name": "SwiggyCampusPlus", "version": "1.0.0"},
            },
        }
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(self.endpoint, json=payload, headers=self._headers())
            if resp.status_code == 401:
                self._mode = "demo"
                self._last_error = "HTTP 401 Unauthorized — OAuth 2.1 Bearer token required or expired."
                return {"ok": False, "mode": "demo", "error": self._last_error}
            if resp.status_code >= 400:
                self._mode = "disconnected"
                self._last_error = f"HTTP {resp.status_code} from {self.endpoint}"
                return {"ok": False, "mode": "disconnected", "error": self._last_error}

            sid = resp.headers.get("Mcp-Session-Id") or resp.headers.get("mcp-session-id")
            if sid:
                self._session_id = sid
            data = self._parse_jsonrpc_response(resp)
            if "error" in data:
                self._mode = "disconnected"
                self._last_error = str(data["error"])
                return {"ok": False, "mode": "disconnected", "error": self._last_error}

            self._mode = "connected"
            self._last_error = None
            await self.list_tools()
            return {"ok": True, "mode": "connected", "server_info": data.get("result", {})}
        except Exception as exc:
            self._mode = "demo"
            self._last_error = f"{type(exc).__name__}: unable to reach MCP endpoint ({exc})"
            return {"ok": False, "mode": "demo", "error": self._last_error}

    async def list_tools(self) -> Dict[str, Any]:
        """Call tools/list on Swiggy Food MCP if connected, else return documented reference tools."""
        if self._access_token and not self._force_demo:
            try:
                async with httpx.AsyncClient(timeout=12.0) as client:
                    resp = await client.post(
                        self.endpoint,
                        json={"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
                        headers=self._headers(),
                    )
                if resp.status_code == 200:
                    data = self._parse_jsonrpc_response(resp)
                    tools = data.get("result", {}).get("tools", [])
                    if tools:
                        self._discovered_tools = [
                            {
                                "name": t.get("name"),
                                "description": t.get("description", ""),
                                "inputSchema": t.get("inputSchema", {}),
                                "mutating": t.get("name") in MUTATING_TOOLS,
                                "source": "live",
                            }
                            for t in tools
                        ]
                        self._mode = "connected"
                        return {
                            "source": "live_tools_list",
                            "endpoint": self.endpoint,
                            "tools": self._discovered_tools,
                        }
                else:
                    self._last_error = f"tools/list returned HTTP {resp.status_code}"
            except Exception as exc:
                self._last_error = f"tools/list error: {type(exc).__name__}"

        return {
            "source": "documented_reference",
            "endpoint": self.endpoint,
            "note": (
                "Showing documented Swiggy Food MCP tool names as reference while in Demo Mode. "
                "Live tools/list will override this list upon OAuth 2.1 authentication."
            ),
            "tools": [
                {**t, "source": "reference"}
                for t in DOCUMENTED_FOOD_TOOLS
            ],
        }

    async def call_tool(
        self,
        tool_name: str,
        arguments: Dict[str, Any],
        confirm_mutating: bool = False,
    ) -> Dict[str, Any]:
        """Invoke a Swiggy Food MCP tool via tools/call and return structuredContent."""
        # Safety guardrail: NEVER place real orders automatically
        if tool_name == "place_food_order":
            return {
                "ok": False,
                "blocked": True,
                "source": "safety_guardrail",
                "message": "Automatic real order placement is disabled in Swiggy Campus+ prototype. Please use the explicit checkout flow in the Swiggy app.",
            }
        if tool_name in MUTATING_TOOLS and not confirm_mutating:
            return {
                "ok": False,
                "blocked": True,
                "source": "confirmation_required",
                "message": f"Tool '{tool_name}' modifies cart state and requires explicit user confirmation.",
            }

        if not self._access_token or self._force_demo or self._mode != "connected":
            return {
                "ok": False,
                "source": "demo_mode",
                "tool_name": tool_name,
                "message": (
                    f"Swiggy Food MCP is in Demo Mode. '{tool_name}' was NOT executed against live Swiggy servers; "
                    "using local demonstration catalog instead."
                ),
            }

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    self.endpoint,
                    json={
                        "jsonrpc": "2.0",
                        "id": 3,
                        "method": "tools/call",
                        "params": {"name": tool_name, "arguments": arguments},
                    },
                    headers=self._headers(),
                )
            if resp.status_code != 200:
                return {"ok": False, "source": "live_error", "error": f"HTTP {resp.status_code}"}

            data = self._parse_jsonrpc_response(resp)
            if "error" in data:
                return {"ok": False, "source": "live_error", "error": data["error"]}

            result = data.get("result", {})
            return {
                "ok": not result.get("isError", False),
                "source": "swiggy_mcp_live",
                "tool_name": tool_name,
                "structuredContent": result.get("structuredContent"),
                "content": result.get("content", []),
            }
        except Exception as exc:
            return {"ok": False, "source": "live_error", "error": f"{type(exc).__name__}: {exc}"}

    async def probe_connection(self) -> Dict[str, Any]:
        """Manually test reachability & initialize session if token exists."""
        self._last_checked = datetime.now(timezone.utc).isoformat()
        metadata = await self.discover_oauth_metadata()
        if self._access_token and not self._force_demo:
            init_res = await self.initialize_session()
            return {"probe": init_res, "metadata": metadata, "status": self.get_status()}
        self._mode = "demo"
        return {
            "probe": {
                "ok": False,
                "mode": "demo",
                "message": "Reachability checked. Configure OAuth 2.1 token to enable live MCP tool calls.",
            },
            "metadata": metadata,
            "status": self.get_status(),
        }


mcp_service = SwiggyMcpService()
