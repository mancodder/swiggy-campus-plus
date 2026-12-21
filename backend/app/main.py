from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.seed import seed_database
from app.routers import auth, crave_ai, dashboard, drops, intelligence, mcp, pulse, restaurants, savings

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Swiggy Campus+ prototype backend for Food for Thought 2.0 Hackathon. "
        "Note: Campus Drops and group savings are illustrative proposed features, "
        "not existing Swiggy services."
    ),
    lifespan=lifespan,
)

cors_origins = settings.cors_origin_list
allow_all = "*" in cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else cors_origins,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(restaurants.router)
app.include_router(drops.router)
app.include_router(crave_ai.router)
app.include_router(savings.router)
app.include_router(pulse.router)
app.include_router(intelligence.router)
app.include_router(mcp.router)


@app.get("/")
def root():
    return {
        "app": settings.app_name,
        "version": settings.app_version,
        "status": "ok",
        "notice": "Prototype with illustrative demonstration data.",
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "llm_provider": settings.active_llm_provider,
    }
