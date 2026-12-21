from fastapi import APIRouter, Query
from app.schemas import McpOAuthCallbackRequest, McpToolInvokeRequest
from app.services.mcp_client import mcp_service

router = APIRouter(prefix="/api/mcp", tags=["mcp"])


@router.get("/status")
def get_mcp_status():
    return mcp_service.get_status()


@router.get("/tools")
async def get_mcp_tools():
    return await mcp_service.list_tools()


@router.post("/probe")
async def probe_mcp():
    return await mcp_service.probe_connection()


@router.post("/demo-mode")
def toggle_demo_mode(enabled: bool = Query(default=True)):
    return mcp_service.set_demo_mode(enabled)


@router.post("/oauth/init")
async def init_oauth_pkce():
    return await mcp_service.initiate_oauth_pkce()


@router.post("/oauth/callback")
async def oauth_callback(payload: McpOAuthCallbackRequest):
    return await mcp_service.complete_oauth_pkce(payload.code, payload.state)


@router.post("/disconnect")
def disconnect_mcp():
    return mcp_service.disconnect()


@router.post("/invoke")
async def invoke_mcp_tool(payload: McpToolInvokeRequest):
    return await mcp_service.call_tool(
        tool_name=payload.tool_name,
        arguments=payload.arguments,
        confirm_mutating=payload.confirm_mutating,
    )
