from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import DemoLoginRequest, UserOut, UserUpdate

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _make_initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "BU"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


@router.get("/demo-users", response_model=List[UserOut])
def list_demo_users(db: Session = Depends(get_db)):
    return db.query(User).order_by(User.id.asc()).limit(10).all()


@router.post("/demo-login", response_model=UserOut)
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user:
        return user

    name = (payload.name or email.split("@")[0].replace(".", " ").title()).strip()
    user = User(
        name=name,
        email=email,
        college=payload.college or "Bennett University, Greater Noida",
        location=payload.location or "Block B Hostel",
        budget=float(payload.budget or 4500.0),
        max_order_budget=float(payload.max_order_budget or 220.0),
        preferences=payload.preferences or ["North Indian", "Biryani", "Spicy"],
        dietary=payload.dietary or "Any",
        preferred_window=payload.preferred_window or "Dinner (8 PM - 10 PM)",
        avatar_initials=_make_initials(name),
        is_demo=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/profile/{user_id}", response_model=UserOut)
def get_profile(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/profile/{user_id}", response_model=UserOut)
def update_profile(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        if val is not None:
            setattr(user, field, val)
    if payload.name:
        user.avatar_initials = _make_initials(payload.name)
    db.commit()
    db.refresh(user)
    return user
