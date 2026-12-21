from collections import defaultdict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import CampusDrop, DropParticipant, FoodItem, HistoricalDemand, Order, Restaurant, User
from app.routers.drops import sync_expired_drops
from app.services.matching_engine import compute_drop_compatibility
from app.services.mcp_client import mcp_service
from app.services.savings_engine import compute_savings_tier

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _seconds_left(expiry: datetime) -> int:
    now = datetime.now(timezone.utc)
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    return max(0, int((expiry - now).total_seconds()))


@router.get("")
def get_dashboard(user_id: int = Query(1), db: Session = Depends(get_db)):
    sync_expired_drops(db)
    now = datetime.now(timezone.utc)
    current_month_key = now.strftime("%Y-%m")

    user = db.query(User).filter(User.id == user_id).first() or db.query(User).first()
    active_drops = (
        db.query(CampusDrop)
        .filter(CampusDrop.status == "active")
        .order_by(CampusDrop.current_participants.desc())
        .all()
    )
    restaurants = db.query(Restaurant).order_by(Restaurant.rating.desc()).all()
    food_items = db.query(FoodItem).filter(FoodItem.availability == True).all()

    rest_map = {r.id: r for r in restaurants}
    drop_by_rest = {}
    for d in active_drops:
        if d.restaurant_id not in drop_by_rest:
            drop_by_rest[d.restaurant_id] = d

    # Derive participant counts directly from DropParticipant table (no arbitrary magic offsets!)
    active_drop_ids = [d.id for d in active_drops]
    active_slots_count = (
        db.query(DropParticipant).filter(DropParticipant.drop_id.in_(active_drop_ids)).count()
        if active_drop_ids
        else 0
    )

    # Derive popular cuisine directly from HistoricalDemand table
    cuisine_counts = defaultdict(int)
    for c_name, cnt in db.query(HistoricalDemand.cuisine, HistoricalDemand.order_count).all():
        cuisine_counts[c_name] += cnt
    popular_cuisine = max(cuisine_counts.items(), key=lambda x: x[1])[0] if cuisine_counts else "North Indian"

    # User savings & monthly spend filtered strictly to CURRENT CALENDAR MONTH (same period as monthly budget!)
    user_orders = (
        db.query(Order).filter(Order.user_id == user.id).order_by(Order.created_at.desc()).all()
        if user
        else []
    )
    month_orders = [
        o for o in user_orders
        if (o.created_at.strftime("%Y-%m") if o.created_at else "") == current_month_key
    ]
    monthly_savings = round(sum(o.estimated_savings for o in month_orders), 2)
    monthly_spend = round(sum(o.total for o in month_orders), 2)
    month_group_orders = [o for o in month_orders if o.is_group_order]
    avg_potential_saving = (
        round(sum(o.estimated_savings for o in month_group_orders) / len(month_group_orders), 2)
        if month_group_orders
        else (
            round(
                sum(
                    compute_savings_tier(d.current_participants, rest_map[d.restaurant_id].avg_price_for_one).estimated_per_student_savings
                    for d in active_drops
                    if d.restaurant_id in rest_map
                )
                / max(1, len(active_drops)),
                2,
            )
            if active_drops
            else 0.0
        )
    )

    featured_drops = []
    for d in active_drops[:4]:
        rest = rest_map.get(d.restaurant_id)
        if not rest:
            continue
        user_part = (
            db.query(DropParticipant)
            .filter(DropParticipant.drop_id == d.id, DropParticipant.user_id == user.id)
            .first()
            if user
            else None
        )
        ref_sub = (
            float(user_part.order_total)
            if (user_part and user_part.order_total and user_part.order_total > 0)
            else float(rest.avg_price_for_one)
        )
        tier = compute_savings_tier(d.current_participants, avg_order_value=ref_sub)
        compat = compute_drop_compatibility(user, d, rest) if user else None
        featured_drops.append({
            "id": d.id,
            "group_name": d.group_name,
            "restaurant_id": d.restaurant_id,
            "restaurant_name": d.restaurant_name,
            "restaurant_cuisine": rest.cuisine,
            "restaurant_image": rest.image_url,
            "restaurant_rating": rest.rating,
            "category": d.category,
            "pickup_location": d.pickup_location,
            "ordering_window": d.ordering_window,
            "target_participants": d.target_participants,
            "current_participants": d.current_participants,
            "progress_pct": min(100, int(round(d.current_participants * 100 / max(1, d.target_participants)))),
            "seconds_remaining": _seconds_left(d.expiry_time),
            "savings_info": tier.model_dump(),
            "compatibility": compat.model_dump() if compat else None,
            "user_joined": user_part is not None,
        })

    prefs = [p.lower() for p in (user.preferences or [])] if user else []
    max_b = user.max_order_budget if user else 220
    rec_items = sorted(
        food_items,
        key=lambda fi: (
            (1 if fi.price <= max_b else 0)
            + (1 if fi.is_spicy and "spicy" in prefs else 0)
            + (0.5 if fi.rating >= 4.4 else 0)
            + (0.5 if fi.restaurant_id in drop_by_rest else 0)
        ),
        reverse=True,
    )[:6]

    ai_picks = [
        {
            "id": fi.id,
            "restaurant_id": fi.restaurant_id,
            "restaurant_name": rest_map[fi.restaurant_id].name,
            "name": fi.name,
            "category": fi.category,
            "price": fi.price,
            "original_price": fi.original_price,
            "rating": fi.rating,
            "prep_time_mins": fi.prep_time_mins,
            "is_veg": fi.is_veg,
            "is_spicy": fi.is_spicy,
            "is_high_protein": fi.is_high_protein,
            "image_url": fi.image_url,
            "active_drop_id": drop_by_rest[fi.restaurant_id].id if fi.restaurant_id in drop_by_rest else None,
        }
        for fi in rec_items
    ]

    student_deals = [
        {
            "id": "deal-1",
            "title": "Campus Drops Delivery Split",
            "subtitle": "Proposed illustrative feature · Share delivery cost with your hostel block",
            "tag": "ILLUSTRATIVE",
            "badge": f"~₹{round(avg_potential_saving)} est.",
            "action_route": "/campus-drops",
        },
        {
            "id": "deal-2",
            "title": "Under ₹199 Spicy Picks",
            "subtitle": "Curated high-value filling dinners around Bennett University",
            "tag": "DEMO CATALOG",
            "badge": "Ask Crave AI",
            "action_route": "/crave-ai",
        },
        {
            "id": "deal-3",
            "title": "Late-Night Study Fuel",
            "subtitle": "Group order rolls, pizza & wok bowls between 10:30 PM – 1 AM",
            "tag": "DEMO DROPS",
            "badge": "Join Squad",
            "action_route": "/campus-drops",
        },
    ]

    return {
        "is_demo_data": True,
        "campus": user.college if user else "Bennett University, Greater Noida",
        "current_month_label": now.strftime("%b %Y"),
        "kpis": {
            "active_campus_drops": len(active_drops),
            "students_participating": active_slots_count,
            "potential_savings": round(avg_potential_saving, 2),
            "popular_cuisine": popular_cuisine,
            "total_monthly_savings": round(monthly_savings, 2),
            "monthly_spend": round(monthly_spend, 2),
            "group_orders_count": len(month_group_orders),
        },
        "featured_drops": featured_drops,
        "student_deals": student_deals,
        "popular_restaurants": [
            {
                "id": r.id,
                "name": r.name,
                "cuisine": r.cuisine,
                "rating": r.rating,
                "rating_count": r.rating_count,
                "delivery_time_mins": r.delivery_time_mins,
                "avg_price_for_one": r.avg_price_for_one,
                "image_url": r.image_url,
                "banner_tag": r.banner_tag,
                "is_veg_only": r.is_veg_only,
                "active_drop_id": drop_by_rest[r.id].id if r.id in drop_by_rest else None,
            }
            for r in restaurants
        ],
        "ai_recommendations": ai_picks,
        "recent_orders": [
            {
                "id": o.id,
                "restaurant_name": o.restaurant_name,
                "items": o.items,
                "total": o.total,
                "estimated_savings": o.estimated_savings,
                "is_group_order": o.is_group_order,
                "status": o.status,
                "created_at": o.created_at.isoformat(),
            }
            for o in user_orders[:4]
        ],
        "mcp_status": mcp_service.get_status(),
    }
