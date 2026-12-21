from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.demand_forecast import generate_pulse_analytics

router = APIRouter(prefix="/api/pulse", tags=["campus-pulse"])


@router.get("")
def get_campus_pulse(
    horizon: str = Query(default="next_day", pattern="^(next_day|weekend)$"),
    db: Session = Depends(get_db),
):
    return generate_pulse_analytics(db, target_day=horizon)
