# Swiggy Campus+

> **More students. One drop. Better deals.**
> An AI-powered campus food ordering prototype built for **Swiggy's Food for Thought 2.0 Hackathon**.

> [!IMPORTANT]
> **Business & Prototype Distinction:** **Campus Drops** is a *proposed* Swiggy product feature — not an existing Swiggy service. All restaurant availability, student profiles, demand curves, discount tiers, and group savings shown in Demo Mode are **illustrative simulated data** requiring operational validation and Swiggy approval. No real payments or orders are ever placed automatically.

---

## Key Features & Modules

| Module | Route | What It Does |
| --- | --- | --- |
| **Student Dashboard** | `/` | Personalized Bennett University hub with KPI overview (`08` active drops, `124+` participating, `₹45` est. savings, North Indian), featured Campus Drops, student deals, AI picks, popular restaurants, and recent orders. |
| **Campus Drops** | `/campus-drops` | Interactive group ordering: create drops, browse/filter/sort by **AI Match Score (0–100)**, view live countdown timers & dynamic progress bars, join a drop, keep individual student carts separate, enforce single-restaurant-per-drop, and run a **Checkout Simulation**. |
| **Crave AI** | `/crave-ai` | Conversational food discovery assistant with intent extraction (budget, spice, protein, dietary, late-night, group size), structured JSON recommendation cards, Add/Join Drop buttons, and honest labeling between **LLM API** and **Local Rule-Based Fallback Engine**. |
| **Smart Savings** | `/savings` | Personal savings dashboard with Recharts visualizations (monthly trend, solo vs Campus Drops comparison, group participation, cuisine breakdown) plus a configurable **Group Savings Calculator** (`(₹35 − ₹10) ÷ N`). |
| **Campus Pulse** | `/campus-pulse` | Campus demand intelligence featuring a **Scikit-learn Ridge Regression** forecasting model across Breakfast, Lunch, Evening Snacks, Dinner, and Late Night with 80% prediction intervals and dynamic restaurant-facing insights. |
| **Profile** | `/profile` | Demo authentication & persistent student profile editor (hostel location, monthly budget, dietary, preferences) driving AI Matching & Crave AI rankings. |
| **Swiggy Food MCP Panel** | Header button | Live **Green / Orange / Red** status indicator, RFC 8414/9728 OAuth 2.1 + PKCE (`S256`) flow generator, `tools/list` discovery inspector, safe tool tester, and graceful **Demo Mode** fallback. |

---

## Architecture

```text
swiggy-hackathon/
├── backend/                     # FastAPI + SQLAlchemy + SQLite + Scikit-learn + MCP
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, startup seed
│   │   ├── config.py            # Environment settings (Pydantic Settings)
│   │   ├── database.py          # SQLite SQLAlchemy engine & session
│   │   ├── models.py            # User, Restaurant, FoodItem, CampusDrop, DropParticipant, Order, HistoricalDemand, ChatMessage
│   │   ├── schemas.py           # Pydantic v2 request/response models
│   │   ├── seed.py              # Idempotent demo data (8 restaurants, 37 dishes, 8 active drops, 20 students, 28d demand)
│   │   ├── services/
│   │   │   ├── mcp_client.py    # Swiggy Food MCP Streamable HTTP + OAuth 2.1 PKCE + Demo Mode fallback
│   │   │   ├── ai_service.py    # Crave AI (OpenAI/Gemini env-configured + honest local fallback)
│   │   │   ├── matching_engine.py # 0-100 group compatibility (Cuisine 35%, Budget 30%, Time 20%, Location 15%)
│   │   │   ├── savings_engine.py  # Illustrative tier engine, checkout simulator, formula calculator
│   │   │   └── demand_forecast.py # Scikit-learn Ridge Regression forecasting + uncertainty bounds
│   │   └── routers/             # auth, dashboard, restaurants, drops, crave_ai, savings, pulse, mcp
│   ├── requirements.txt
│   └── .env.example
├── frontend/                    # React 18 + TypeScript + Vite + Tailwind + Framer Motion + Recharts
│   └── src/
│       ├── api/client.ts        # Typed API client
│       ├── context/             # AuthContext, McpContext, ToastContext
│       ├── components/          # Layout, DropCard, JoinDropDrawer, CreateDropModal, McpStatusPanel, AuthModal, FoodImage
│       └── pages/               # DashboardPage, CampusDropsPage, CraveAiPage, SavingsPage, CampusPulsePage, ProfilePage
├── .env.example
└── README.md
```

---

## Prerequisites

- **Python** 3.10+ (tested on 3.12)
- **Node.js** 18+ (tested on 24) & **npm**

---

## Installation & Setup

### 1. Environment Variables

Copy `.env.example` to `.env` (in the repo root or `backend/`). **Never commit real secrets or OAuth tokens.**

```powershell
Copy-Item .env.example .env
```

Key environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./swiggy_campus.db` | SQLite DB URL (auto-created & seeded on startup). |
| `AI_PROVIDER` | `auto` | `openai`, `gemini`, or `auto` (falls back honestly to local engine when no key is set). |
| `OPENAI_API_KEY` | *(empty)* | Optional OpenAI (or compatible) API key for live Crave AI LLM responses. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model name when using OpenAI provider. |
| `GEMINI_API_KEY` | *(empty)* | Optional Google Gemini API key for live Crave AI LLM responses. |
| `SWIGGY_MCP_URL` | `https://mcp.swiggy.com/food` | Official Swiggy Food MCP Streamable HTTP endpoint. |
| `SWIGGY_MCP_REDIRECT_URI` | `http://localhost:8000/api/mcp/oauth/callback` | Local OAuth 2.1 callback URI for PKCE prototyping. |
| `SWIGGY_MCP_ACCESS_TOKEN` | *(empty)* | Optional server-side Bearer token. Never exposed to the frontend. |

### 2. Backend Startup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

- API Base URL: `http://127.0.0.1:8000`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Startup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

- Web App: `http://localhost:5173` (proxies `/api` to `http://127.0.0.1:8000`).

---

## Swiggy Food MCP Integration

- **Endpoint:** `https://mcp.swiggy.com/food` (Streamable HTTP JSON-RPC 2.0)
- **Official Docs:** https://mcp.swiggy.com/builders/docs/
- **Server Manifest:** https://github.com/Swiggy/swiggy-mcp-server-manifest
- **Auth Protocol:** OAuth 2.1 with PKCE (`S256`) + RFC 8414/9728 metadata discovery + Dynamic Client Registration.
- **Safety Guardrail:** `place_food_order` is permanently disabled in this prototype. Mutating cart calls (`update_food_cart`, `apply_food_coupon`) require explicit confirmation (`confirm_mutating=true`).
- **Demo Mode Fallback:** When no OAuth token is configured, the MCP status pill displays **Demo Mode (Orange)** and preserves the complete end-to-end UX using the local Bennett University demonstration catalog without falsely claiming live connectivity.

Click the **MCP: Demo Mode** badge in the top header (or sidebar card) to:
1. Probe `https://mcp.swiggy.com/food` and `.well-known` OAuth metadata.
2. Generate a live OAuth 2.1 + PKCE (`S256`) authorization request.
3. Inspect discovered tools via `tools/list` (or documented reference tools in Demo Mode).
4. Test read-only tool invocation and verify safety guardrails on mutating tools.

---

## End-to-End Presentation Demo Flow

1. Open `http://localhost:5173` — see Bennett University dashboard with `08` active Campus Drops and `124+` participating students (labelled Demo Data).
2. Click **Crave AI** and ask: `"Find me something filling under ₹200. I prefer spicy food."`
3. Inspect the ranked recommendations (explicitly labelled **Local Rule-Based Fallback** or live LLM, and **Demo Catalog** vs live MCP).
4. Click **Join Drop** on a recommended restaurant (e.g., **Biryani Blues** or **Domino's Pizza**).
5. Select food items and adjust quantities — individual student cart stays separate and single-restaurant rules are enforced.
6. Click **Save Cart** / **Review & Checkout** — participant count, group progress bar, savings tier, and checkout bill simulation update live.
7. Confirm **Demo Checkout** (no real payment).
8. Open **Smart Savings** — see the newly persisted order reflected in the totals, comparison bars, and cuisine breakdown; test the interactive savings calculator.
9. Open **Campus Pulse** — toggle **Next Day** vs **Weekend Peak** to inspect the Scikit-learn Ridge Regression forecast, uncertainty bounds, and dynamic restaurant-facing peak window insight.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide React
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy ORM, SQLite, Scikit-learn, NumPy, HTTPX, MCP SDK
