from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import ChatMessage, User
from app.schemas import AiChatRequest, AiChatResponse, ChatMessageOut
from app.services.ai_service import process_crave_ai_message

router = APIRouter(prefix="/api/crave-ai", tags=["crave-ai"])

QUICK_PROMPTS = [
    "Find me something filling under ₹200. I prefer spicy food.",
    "Find me something under ₹150.",
    "I want a high-protein meal.",
    "Recommend spicy food under ₹200.",
    "Find affordable food for three people.",
    "Suggest vegetarian meals.",
    "What can I order for a late-night study session?",
    "Find the best value meal available near my campus.",
]


@router.get("/meta")
def get_crave_ai_meta():
    settings = get_settings()
    provider = settings.active_llm_provider
    return {
        "active_provider": provider,
        "provider_label": (
            f"LLM Connected ({settings.openai_model})"
            if provider == "openai"
            else (
                f"LLM Connected ({settings.gemini_model})"
                if provider == "gemini"
                else "Local Rule-Based Fallback Engine (No API Key)"
            )
        ),
        "is_llm_live": provider != "local_fallback",
        "quick_prompts": QUICK_PROMPTS,
    }


@router.get("/history", response_model=List[ChatMessageOut])
def get_chat_history(user_id: int = Query(1), db: Session = Depends(get_db)):
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user_id)
        .order_by(ChatMessage.created_at.asc())
        .limit(40)
        .all()
    )


@router.delete("/history")
def clear_chat_history(user_id: int = Query(1), db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(ChatMessage.user_id == user_id).delete()
    db.commit()
    return {"ok": True}


@router.post("/chat", response_model=AiChatResponse)
async def chat_with_crave_ai(payload: AiChatRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    result = await process_crave_ai_message(db, user, payload.message)
    return AiChatResponse(**result)
