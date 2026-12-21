import os
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Swiggy Campus+"
    app_version: str = "1.0.0-prototype"
    database_url: str = "sqlite:///./swiggy_campus.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # AI Provider Settings
    ai_provider: str = "auto"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_base_url: str = "https://api.openai.com/v1"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"

    # Swiggy Food MCP Settings
    swiggy_mcp_url: str = "https://mcp.swiggy.com/food"
    swiggy_mcp_redirect_uri: str = "http://localhost:8000/api/mcp/oauth/callback"
    swiggy_mcp_client_id: str = ""
    swiggy_mcp_access_token: str = ""

    # Illustrative Savings Assumptions (INR)
    individual_delivery_fee: float = 35.0
    shared_delivery_fee: float = 10.0
    platform_fee: float = 7.0

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def has_openai(self) -> bool:
        return bool(self.openai_api_key and self.openai_api_key.strip())

    @property
    def has_gemini(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def active_llm_provider(self) -> str:
        prov = (self.ai_provider or "auto").lower()
        if prov == "openai" and self.has_openai:
            return "openai"
        if prov == "gemini" and self.has_gemini:
            return "gemini"
        if prov == "auto":
            if self.has_openai:
                return "openai"
            if self.has_gemini:
                return "gemini"
        return "local_fallback"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
