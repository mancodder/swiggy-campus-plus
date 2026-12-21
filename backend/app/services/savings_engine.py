"""
Central Savings Engine — Single Source of Truth for Swiggy Campus+.

Every page and endpoint (Campus Drops cards, Crave AI estimates, Join Drop Drawer,
Checkout Simulation, Dashboard KPIs, Smart Savings Dashboard, and Calculator) MUST
derive pricing and savings numbers from this module so figures stay consistent.

Note: All group discount tiers and delivery-split assumptions are ILLUSTRATIVE
PROPOSED prototype estimates — NOT existing Swiggy offers or guaranteed discounts.
"""

from typing import Any, Dict, List, Optional
from app.config import get_settings
from app.schemas import SavingsCalculatorOut, SavingsCalculatorRequest, SavingsTierInfo


# Configurable ILLUSTRATIVE proposed group discount tiers (NOT actual Swiggy offers)
ILLUSTRATIVE_TIERS = [
    {"min_participants": 20, "name": "Mega Drop", "discount_pct": 12, "flat_bonus": 20.0},
    {"min_participants": 12, "name": "Squad Saver", "discount_pct": 8, "flat_bonus": 15.0},
    {"min_participants": 6, "name": "Hostel Huddle", "discount_pct": 5, "flat_bonus": 10.0},
    {"min_participants": 1, "name": "Starter Drop", "discount_pct": 0, "flat_bonus": 0.0},
]

DEMO_DISCLAIMER = (
    "Illustrative proposed Campus Drops estimate only. Not an existing Swiggy offer, "
    "guaranteed discount, or validated delivery consolidation commitment."
)


def _select_tier(participants: int):
    count = max(1, participants)
    current = ILLUSTRATIVE_TIERS[-1]
    next_tier = None
    for idx, tier in enumerate(ILLUSTRATIVE_TIERS):
        if count >= tier["min_participants"]:
            current = tier
            if idx > 0:
                next_tier = ILLUSTRATIVE_TIERS[idx - 1]
            break
    return current, next_tier


def calculate_order_pricing(
    subtotal: float,
    participants_count: int,
    individual_delivery: Optional[float] = None,
    shared_delivery: Optional[float] = None,
    platform_fee: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Canonical pricing & savings formula used across the entire backend.

    Assumptions:
      - Solo order pays: subtotal + individual_delivery + platform_fee
      - Group drop pays: subtotal + (shared_delivery / participants) + platform_fee - proposed_incentive
      - Incentive = round(subtotal * discount_pct/100 + (flat_bonus * 0.5 if subtotal >= 120 else 0), 2)
        capped at 30% of subtotal so unit economics remain bounded.
      - estimated_savings = max(0, solo_total - group_total)
    """
    settings = get_settings()
    indiv = float(settings.individual_delivery_fee if individual_delivery is None else individual_delivery)
    shared = float(settings.shared_delivery_fee if shared_delivery is None else shared_delivery)
    plat = float(settings.platform_fee if platform_fee is None else platform_fee)

    sub = round(max(0.0, float(subtotal)), 2)
    count = max(1, int(participants_count))
    current, next_tier = _select_tier(count)

    delivery_share = round(shared / count, 2) if count >= 2 else indiv
    raw_incentive = (sub * current["discount_pct"] / 100.0) + (
        current["flat_bonus"] * 0.5 if sub >= 120.0 else 0.0
    )
    proposed_incentive = round(min(raw_incentive, sub * 0.30), 2)

    solo_total = round(sub + indiv + plat, 2)
    group_total = round(max(sub * 0.65, sub + delivery_share + plat - proposed_incentive), 2)
    potential_savings = round(max(0.0, solo_total - group_total), 2)
    delivery_savings = round(max(0.0, indiv - delivery_share), 2)

    return {
        "subtotal": sub,
        "participants_count": count,
        "discount_tier": current["name"],
        "discount_pct": current["discount_pct"],
        "flat_bonus": current["flat_bonus"],
        "individual_delivery_fee": indiv,
        "shared_delivery_fee_assumption": shared,
        "delivery_share": delivery_share,
        "delivery_savings": delivery_savings,
        "platform_fee": plat,
        "proposed_group_incentive": proposed_incentive,
        "individual_comparison_total": solo_total,
        "estimated_final_amount": group_total,
        "potential_savings": potential_savings,
        "next_tier": next_tier,
        "disclaimer": DEMO_DISCLAIMER,
    }


def compute_savings_tier(
    participants: int,
    avg_order_value: float = 190.0,
    individual_delivery: Optional[float] = None,
    shared_delivery: Optional[float] = None,
) -> SavingsTierInfo:
    """Derive card-level tier & estimated savings using the exact canonical order pricing formula."""
    pricing = calculate_order_pricing(
        subtotal=avg_order_value,
        participants_count=participants,
        individual_delivery=individual_delivery,
        shared_delivery=shared_delivery,
    )
    next_tier = pricing["next_tier"]
    next_name = None
    next_target = None
    next_savings = None
    needed = 0
    if next_tier:
        next_name = next_tier["name"]
        next_target = next_tier["min_participants"]
        needed = max(0, next_target - pricing["participants_count"])
        next_pricing = calculate_order_pricing(
            subtotal=avg_order_value,
            participants_count=next_target,
            individual_delivery=individual_delivery,
            shared_delivery=shared_delivery,
        )
        next_savings = round(next_pricing["potential_savings"], 2)

    return SavingsTierInfo(
        current_tier=pricing["discount_tier"],
        discount_pct=pricing["discount_pct"],
        flat_bonus=pricing["flat_bonus"],
        estimated_per_student_savings=round(pricing["potential_savings"], 2),
        shared_delivery_share=pricing["delivery_share"],
        next_tier_name=next_name,
        next_tier_target=next_target,
        next_tier_savings=next_savings,
        participants_needed=needed,
        is_illustrative=True,
    )


def compute_checkout_summary(
    drop_id: int,
    restaurant_name: str,
    items: List[Dict[str, Any]],
    participants_count: int,
) -> Dict[str, Any]:
    subtotal = round(sum(float(i.get("price", 0)) * int(i.get("qty", 1)) for i in items), 2)
    p = calculate_order_pricing(subtotal=subtotal, participants_count=participants_count)

    return {
        "drop_id": drop_id,
        "restaurant_name": restaurant_name,
        "items": items,
        "subtotal": p["subtotal"],
        "individual_delivery_fee": p["individual_delivery_fee"],
        "shared_delivery_fee_assumption": p["shared_delivery_fee_assumption"],
        "delivery_share": p["delivery_share"],
        "platform_fee": p["platform_fee"],
        "proposed_group_incentive": p["proposed_group_incentive"],
        "discount_tier": p["discount_tier"],
        "estimated_final_amount": p["estimated_final_amount"],
        "individual_comparison_total": p["individual_comparison_total"],
        "potential_savings": p["potential_savings"],
        "disclaimer": DEMO_DISCLAIMER,
    }


def calculate_savings_projection(req: SavingsCalculatorRequest) -> SavingsCalculatorOut:
    """
    Configurable delivery-split calculator.
    Uses the product brief formula: (individual_delivery_cost - shared_delivery_cost) / participants
    plus optional illustrative group discount incentive on avg_order_value.
    Note: If shared_delivery_cost >= individual_delivery_cost, delivery savings are floored at ₹0.00.
    """
    base_split_saving = max(
        0.0,
        (req.individual_delivery_cost - req.shared_delivery_cost) / max(1, req.participants),
    )
    incentive = (req.avg_order_value * req.illustrative_group_discount_pct) / 100.0
    total_per_order = round(base_split_saving + incentive, 2)
    monthly = round(total_per_order * req.orders_per_week * 4, 2)
    semester = round(monthly * 4.5, 0)

    if req.shared_delivery_cost >= req.individual_delivery_cost:
        formula_text = (
            f"Shared cost (₹{req.shared_delivery_cost:.0f}) ≥ individual (₹{req.individual_delivery_cost:.0f}) "
            f"→ ₹0.00 delivery saving + ₹{incentive:.2f} illustrative incentive"
        )
    else:
        formula_text = (
            f"(₹{req.individual_delivery_cost:.0f} − ₹{req.shared_delivery_cost:.0f}) ÷ {req.participants} "
            f"= ₹{base_split_saving:.2f} delivery split + ₹{incentive:.2f} illustrative incentive"
        )

    return SavingsCalculatorOut(
        individual_delivery_cost=req.individual_delivery_cost,
        shared_delivery_cost=req.shared_delivery_cost,
        participants=req.participants,
        delivery_savings_per_order=round(base_split_saving, 2),
        group_incentive_per_order=round(incentive, 2),
        total_savings_per_order=total_per_order,
        monthly_savings_estimate=monthly,
        semester_savings_estimate=semester,
        formula_text=formula_text,
        disclaimer=(
            "Calculator models conservative per-student delivery savings using "
            "(Individual − Shared) ÷ Participants. " + DEMO_DISCLAIMER
        ),
    )
