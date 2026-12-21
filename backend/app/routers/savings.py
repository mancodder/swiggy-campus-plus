from collections import defaultdict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import Order, Restaurant, User
from app.schemas import SavingsCalculatorOut, SavingsCalculatorRequest
from app.services.savings_engine import DEMO_DISCLAIMER, calculate_savings_projection

router = APIRouter(prefix="/api/savings", tags=["savings"])


@router.get("")
def get_savings_dashboard(user_id: int = Query(1), db: Session = Depends(get_db)):
    settings = get_settings()
    now = datetime.now(timezone.utc)
    current_month_key = now.strftime("%Y-%m")
    current_month_label = now.strftime("%b %Y")

    user = db.query(User).filter(User.id == user_id).first() or db.query(User).first()
    orders = (
        db.query(Order)
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.asc())
        .all()
        if user
        else []
    )
    rest_by_id = {r.id: r.cuisine for r in db.query(Restaurant).all()}
    rest_by_name = {r.name: r.cuisine for r in db.query(Restaurant).all()}

    def _order_cuisine(o: Order) -> str:
        if o.restaurant_id and o.restaurant_id in rest_by_id:
            return rest_by_id[o.restaurant_id]
        return rest_by_name.get(o.restaurant_name, "Other")

    # Separate current calendar month orders vs all-time persisted demo orders
    month_orders = [o for o in orders if o.created_at and o.created_at.strftime("%Y-%m") == current_month_key]
    month_group = [o for o in month_orders if o.is_group_order]
    month_solo = [o for o in month_orders if not o.is_group_order]

    all_group = [o for o in orders if o.is_group_order]
    all_solo = [o for o in orders if not o.is_group_order]

    # Consistent solo comparison using configured individual_delivery_fee
    indiv_fee = settings.individual_delivery_fee
    monthly_savings = round(sum(o.estimated_savings for o in month_orders), 2)
    monthly_spend = round(sum(o.total for o in month_orders), 2)
    monthly_solo_equiv = round(sum(o.subtotal + indiv_fee + o.platform_fee for o in month_orders), 2)

    all_time_savings = round(sum(o.estimated_savings for o in orders), 2)
    all_time_spend = round(sum(o.total for o in orders), 2)
    all_time_solo_equiv = round(sum(o.subtotal + indiv_fee + o.platform_fee for o in orders), 2)

    avg_savings_per_group_month = (
        round(sum(o.estimated_savings for o in month_group) / len(month_group), 2)
        if month_group
        else 0.0
    )

    # REAL persisted monthly aggregation (NO fabricated Jul-Nov cliff mixed into Dec!)
    by_month = defaultdict(lambda: {"solo_spend": 0.0, "campus_drop_spend": 0.0, "savings": 0.0, "group_orders": 0, "total_orders": 0, "days_seen": set()})
    for o in orders:
        if not o.created_at:
            continue
        mk = o.created_at.strftime("%Y-%m")
        by_month[mk]["solo_spend"] += o.subtotal + indiv_fee + o.platform_fee
        by_month[mk]["campus_drop_spend"] += o.total
        by_month[mk]["savings"] += o.estimated_savings
        by_month[mk]["total_orders"] += 1
        if o.is_group_order:
            by_month[mk]["group_orders"] += 1
        by_month[mk]["days_seen"].add(o.created_at.day)

    monthly_savings_series = []
    for mk in sorted(by_month.keys()):
        dt = datetime.strptime(mk + "-01", "%Y-%m-%d")
        bucket = by_month[mk]
        is_current = mk == current_month_key
        is_partial = is_current or len(bucket["days_seen"]) < 10
        lbl = f"{dt.strftime('%b %Y')} (Partial)" if is_partial else dt.strftime("%b %Y")
        monthly_savings_series.append({
            "month_key": mk,
            "month": lbl,
            "solo_spend": round(bucket["solo_spend"], 2),
            "campus_drop_spend": round(bucket["campus_drop_spend"], 2),
            "savings": round(bucket["savings"], 2),
            "group_orders": bucket["group_orders"],
            "total_orders": bucket["total_orders"],
            "is_partial": is_partial,
            "note": (
                f"Partial month ({bucket['total_orders']} persisted demo orders through day {now.day})"
                if is_current
                else f"Partial seeded history ({bucket['total_orders']} persisted demo orders)"
            ),
        })

    # Complete cuisine breakdown across ALL persisted demo orders (including every cuisine present)
    cuisine_spend = defaultdict(float)
    cuisine_orders = defaultdict(int)
    for o in orders:
        c = _order_cuisine(o)
        cuisine_spend[c] += o.total
        cuisine_orders[c] += 1

    spending_breakdown = sorted(
        [
            {"name": k, "value": round(v, 2), "orders": cuisine_orders[k]}
            for k, v in cuisine_spend.items()
        ],
        key=lambda x: x["value"],
        reverse=True,
    )

    # Individual vs Campus Drops comparison (same period: current month, plus all-time metadata)
    comparison_chart = [
        {
            "label": f"Solo Equivalent ({current_month_label})",
            "food_subtotal": round(sum(o.subtotal for o in month_orders), 2),
            "delivery_and_fees": round(sum(indiv_fee + o.platform_fee for o in month_orders), 2),
            "discount": 0.0,
            "total": monthly_solo_equiv,
        },
        {
            "label": f"With Campus Drops ({current_month_label})",
            "food_subtotal": round(sum(o.subtotal for o in month_orders), 2),
            "delivery_and_fees": round(sum(o.delivery_fee + o.platform_fee for o in month_orders), 2),
            "discount": round(sum(o.discount for o in month_orders), 2),
            "total": monthly_spend,
        },
    ]

    budget = float(user.budget) if user else 4500.0
    budget_used_pct = round(monthly_spend * 100.0 / max(1.0, budget), 1)

    return {
        "is_illustrative": True,
        "disclaimer": DEMO_DISCLAIMER,
        "period_label": f"{current_month_label} (Month-to-date, partial)",
        "budget": budget,
        "budget_used_pct": budget_used_pct,
        "summary": {
            "total_potential_savings": monthly_savings,
            "all_time_potential_savings": all_time_savings,
            "group_orders_count": len(month_group),
            "solo_orders_count": len(month_solo),
            "total_orders_count": len(month_orders),
            "all_time_group_orders_count": len(all_group),
            "all_time_solo_orders_count": len(all_solo),
            "all_time_orders_count": len(orders),
            "avg_savings_per_group_order": avg_savings_per_group_month,
            "monthly_food_spending": monthly_spend,
            "all_time_food_spending": all_time_spend,
            "solo_equivalent_total": monthly_solo_equiv,
            "all_time_solo_equivalent_total": all_time_solo_equiv,
            "savings_rate_pct": round(monthly_savings * 100.0 / max(1.0, monthly_solo_equiv), 1),
        },
        "data_notes": {
            "monthly_series_note": (
                "Only months containing persisted demo orders are plotted. No prior months are fabricated. "
                "Partial months are explicitly marked."
            ),
            "budget_note": (
                f"Monthly food spend (₹{monthly_spend:.2f}) and budget target (₹{budget:.0f}) both cover "
                f"{current_month_label} month-to-date."
            ),
            "assumptions": {
                "individual_delivery_fee": indiv_fee,
                "shared_delivery_assumption": settings.shared_delivery_fee,
                "platform_fee": settings.platform_fee,
            },
        },
        "monthly_savings_series": monthly_savings_series,
        "spending_breakdown": spending_breakdown,
        "comparison_chart": comparison_chart,
        "recent_orders": [
            {
                "id": o.id,
                "restaurant_name": o.restaurant_name,
                "cuisine": _order_cuisine(o),
                "subtotal": o.subtotal,
                "delivery_fee": o.delivery_fee,
                "platform_fee": o.platform_fee,
                "discount": o.discount,
                "total": o.total,
                "estimated_savings": o.estimated_savings,
                "is_group_order": o.is_group_order,
                "created_at": o.created_at.isoformat(),
            }
            for o in reversed(orders[-10:])
        ],
    }


@router.post("/calculate", response_model=SavingsCalculatorOut)
def calculate_savings(payload: SavingsCalculatorRequest):
    return calculate_savings_projection(payload)
