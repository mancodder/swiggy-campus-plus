from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import CampusDrop, DropParticipant, Restaurant, User
from app.services.intelligence_engine import generate_intelligence_pipeline

router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


class LaunchPoolRequest(BaseModel):
    restaurant_id: int
    pickup_location: str
    ordering_window: str
    target_participants: int = 12
    creator_id: int = 1
    group_name: Optional[str] = None


@router.get("")
def get_intelligence(user_id: int = Query(default=1), db: Session = Depends(get_db)):
    return generate_intelligence_pipeline(db, user_id=user_id)


@router.post("/launch-recommended-pool")
def launch_recommended_pool(payload: LaunchPoolRequest, db: Session = Depends(get_db)):
    rest = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    user = db.query(User).filter(User.id == payload.creator_id).first() or db.query(User).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now = datetime.now(timezone.utc)
    gname = (payload.group_name or "").strip() or f"AI-Suggested {rest.name} Drop"
    drop = CampusDrop(
        group_name=gname,
        restaurant_id=rest.id,
        restaurant_name=rest.name,
        category=rest.cuisine,
        creator_id=user.id,
        pickup_location=payload.pickup_location,
        ordering_window=payload.ordering_window,
        target_participants=max(4, min(40, payload.target_participants)),
        current_participants=1,
        status="active",
        created_at=now,
        expiry_time=now + timedelta(minutes=35),
    )
    db.add(drop)
    db.flush()
    db.add(DropParticipant(
        drop_id=drop.id,
        user_id=user.id,
        order_total=0.0,
        selected_items=[],
        checked_out=False,
    ))
    db.commit()
    db.refresh(drop)
    return {
        "ok": True,
        "drop_id": drop.id,
        "group_name": drop.group_name,
        "restaurant_name": drop.restaurant_name,
        "pickup_location": drop.pickup_location,
    }
