from typing import List
from app.models import CampusDrop, Restaurant, User
from app.schemas import CompatibilityInfo


# Weighting formula from product specification:
# Cuisine compatibility: 35%
# Budget compatibility:  30%
# Time compatibility:    20%
# Location compatibility:15%
WEIGHT_CUISINE = 35
WEIGHT_BUDGET = 30
WEIGHT_TIME = 20
WEIGHT_LOCATION = 15


def _normalize(text: str) -> str:
    return (text or "").strip().lower()


def _extract_location_zone(loc: str) -> str:
    text = _normalize(loc)
    for zone in ["block a", "block b", "block c", "block d", "hostel", "library", "academic", "sports", "main gate", "food court", "c-block", "d-block"]:
        if zone in text:
            return zone
    return text


def compute_drop_compatibility(
    user: User,
    drop: CampusDrop,
    restaurant: Restaurant,
) -> CompatibilityInfo:
    reasons: List[str] = []
    prefs = [_normalize(p) for p in (user.preferences or [])]

    # 1. Cuisine compatibility (35%)
    rest_cuisines = [_normalize(restaurant.cuisine)] + [_normalize(c) for c in (restaurant.cuisines or [])]
    rest_tokens = " ".join(rest_cuisines + [_normalize(drop.category), _normalize(restaurant.name)])
    exact_hit = any(p in rest_tokens for p in prefs if p not in ("spicy", "veg", "non-veg", "high protein", "late night", "budget"))
    dietary_ok = True
    if _normalize(user.dietary) == "veg" and restaurant.cuisine.lower() in ("biryani",) and not restaurant.is_veg_only:
        dietary_ok = True  # most Indian biryani places have veg biryani

    if exact_hit:
        cuisine_score = 35
        matched_pref = next(
            (p.title() for p in (user.preferences or []) if _normalize(p) in rest_tokens and _normalize(p) not in ("spicy", "veg", "budget")),
            restaurant.cuisine,
        )
        reasons.append(f"matches your {matched_pref} cuisine preference")
    elif any(k in rest_tokens for k in ["north indian", "pizza", "burger", "chinese", "rolls", "biryani", "south indian"]) and prefs:
        cuisine_score = 22 if dietary_ok else 14
    else:
        cuisine_score = 18

    # 2. Budget compatibility (30%)
    max_budget = float(user.max_order_budget or 220.0)
    avg_price = float(restaurant.avg_price_for_one or 180.0)
    if avg_price <= max_budget:
        budget_score = 30
        reasons.append(f"fits comfortably within your ₹{int(max_budget)} meal budget")
    elif avg_price <= max_budget * 1.2:
        budget_score = 22
        reasons.append(f"close to your ₹{int(max_budget)} budget with group savings")
    elif avg_price <= max_budget * 1.45:
        budget_score = 14
    else:
        budget_score = 8

    # 3. Time compatibility (20%)
    user_win = _normalize(user.preferred_window)
    drop_win = _normalize(drop.ordering_window)
    if user_win and drop_win and (user_win == drop_win or user_win.split("(")[0].strip() in drop_win or drop_win.split("(")[0].strip() in user_win):
        time_score = 20
        reasons.append("aligns with your preferred ordering window")
    elif any(w in user_win and w in drop_win for w in ["dinner", "lunch", "late", "snack", "evening", "breakfast"]):
        time_score = 17
        reasons.append("aligns with your meal timing")
    elif "dinner" in drop_win or "late" in drop_win:
        time_score = 12
    else:
        time_score = 9

    # 4. Location compatibility (15%)
    u_loc = _normalize(user.location)
    d_loc = _normalize(drop.pickup_location)
    if u_loc and d_loc and (u_loc in d_loc or d_loc in u_loc):
        loc_score = 15
        reasons.append(f"same pickup zone ({drop.pickup_location})")
    elif _extract_location_zone(u_loc) == _extract_location_zone(d_loc):
        loc_score = 13
        reasons.append(f"nearby campus drop point ({drop.pickup_location})")
    elif "hostel" in u_loc and "hostel" in d_loc:
        loc_score = 11
        reasons.append("convenient hostel pickup cluster")
    else:
        loc_score = 7

    total = max(0, min(100, cuisine_score + budget_score + time_score + loc_score))

    if total >= 88:
        label = "Excellent Match"
    elif total >= 74:
        label = "Strong Match"
    elif total >= 58:
        label = "Good Match"
    else:
        label = "Flexible Match"

    if not reasons:
        formatted_reasons = [f"Active student drop at {drop.pickup_location} with group savings potential."]
    else:
        formatted_reasons = [
            "Recommended because this group " + (
                ", ".join(reasons[:-1]) + f" and {reasons[-1]}."
                if len(reasons) > 1
                else f"{reasons[0]}."
            )
        ]

    return CompatibilityInfo(
        score=total,
        breakdown={
            "cuisine": cuisine_score,
            "cuisine_max": WEIGHT_CUISINE,
            "budget": budget_score,
            "budget_max": WEIGHT_BUDGET,
            "time": time_score,
            "time_max": WEIGHT_TIME,
            "location": loc_score,
            "location_max": WEIGHT_LOCATION,
        },
        reasons=formatted_reasons,
        label=label,
    )
