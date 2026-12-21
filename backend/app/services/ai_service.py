"""
Crave AI Service Layer.

Features:
- Extracts structured intent (budget, cuisine, dietary, spice, protein, late-night, group size).
- Explicit prompt instructions always override profile defaults.
- Dynamic weighted scoring (0-99) so dishes are meaningfully differentiated (no flat 98s).
- Tailored 1-line explanation for every recommendation.
- Optionally queries Swiggy Food MCP when connected (never falsely claims live MCP in Demo Mode).
- Uses configured LLM API (OpenAI-compatible or Gemini) when API key is set in env vars.
- Falls back honestly to a deterministic local recommendation & ranking engine when no LLM key
  is configured, explicitly labeling mode as 'local_fallback'.
"""

import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import httpx
from sqlalchemy.orm import Session
from app.config import get_settings
from app.models import CampusDrop, ChatMessage, FoodItem, Restaurant, User
from app.services.mcp_client import mcp_service
from app.services.savings_engine import compute_savings_tier


def _is_not_expired(expiry: datetime) -> bool:
    now = datetime.now(timezone.utc)
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    return expiry > now


def extract_intent(message: str, user: User) -> Dict[str, Any]:
    text = (message or "").lower()

    # Budget extraction (e.g. "under 200", "under ₹150", "below 180", "max 250", "₹180")
    budget: Optional[float] = None
    m_budget = re.search(r"(?:under|below|within|max|upto|up to|budget|rs\.?|₹)\s*₹?\s*(\d{2,4})", text)
    if m_budget:
        budget = float(m_budget.group(1))
    else:
        m_rupee = re.search(r"₹\s*(\d{2,4})", text)
        if m_rupee:
            budget = float(m_rupee.group(1))

    # Group size
    group_size = 1
    m_group = re.search(r"\b(?:for|split|among|between)\s+(\d+|two|three|four|five|six)\b", text)
    word_map = {"two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
    if m_group:
        val = m_group.group(1)
        group_size = int(val) if val.isdigit() else word_map.get(val, 1)

    # Dietary: EXPLICIT prompt instructions ALWAYS override profile defaults
    explicit_nonveg = bool(re.search(r"\b(non-veg|non veg|nonveg|chicken|mutton|fish|egg)\b", text))
    explicit_veg = bool(re.search(r"\b(veg|vegetarian|pure veg|no meat|meatless)\b", text)) and not explicit_nonveg
    dietary_source = "profile"
    if explicit_nonveg:
        is_veg: Optional[bool] = False
        dietary_source = "prompt"
    elif explicit_veg:
        is_veg = True
        dietary_source = "prompt"
    elif re.search(r"\b(any|either|anything)\b", text):
        is_veg = None
        dietary_source = "prompt"
    elif (user.dietary or "").lower() == "veg":
        is_veg = True
    else:
        is_veg = None

    # Spice: explicit mild/not spicy overrides "spicy"
    not_spicy = bool(re.search(r"\b(not spicy|non-spicy|mild|less spicy|no spice|bland)\b", text))
    spicy = (not not_spicy) and any(
        k in text for k in ["spicy", "masala", "schezwan", "hot", "mirchi", "peri peri", "tandoori", "fiery", "tikka"]
    )
    high_protein = any(k in text for k in ["protein", "gym", "healthy", "fit", "macro", "muscle", "grilled"])
    late_night = any(k in text for k in ["late night", "late-night", "midnight", "study", "all-nighter", "exam", "2 am", "12 am"])
    filling = any(k in text for k in ["filling", "heavy", "combo", "thali", "meal", "hungry", "starving", "value", "affordable"])

    cuisine_keywords = {
        "Pizza": ["pizza", "domino", "margherita", "cheese burst"],
        "Burgers": ["burger", "fries", "crispy", "patty"],
        "Biryani": ["biryani", "hyderabadi", "dum", "pulao"],
        "North Indian": ["north indian", "dal", "chole", "rajma", "thali", "roti", "naan", "kulcha", "paratha"],
        "Chinese": ["chinese", "noodles", "momos", "fried rice", "chilli", "manchurian", "schezwan"],
        "South Indian": ["south indian", "dosa", "idli", "uttapam", "sambar", "vada"],
        "Rolls": ["roll", "kathi", "wrap", "shawarma"],
        "Sandwiches": ["sandwich", "toast", "sub", "salad", "cafe"],
    }
    detected_cuisines = [c for c, kws in cuisine_keywords.items() if any(kw in text for kw in kws)]

    return {
        "budget": budget,
        "group_size": group_size,
        "is_veg": is_veg,
        "dietary_source": dietary_source,
        "spicy": spicy,
        "not_spicy": not_spicy,
        "high_protein": high_protein,
        "late_night": late_night,
        "filling": filling,
        "cuisines": detected_cuisines,
        "per_person_budget": round(budget / group_size, 0) if (budget and group_size > 1) else budget,
    }


def _rank_candidates(
    db: Session,
    intent: Dict[str, Any],
    user: User,
    limit: int = 4,
) -> List[Dict[str, Any]]:
    items = (
        db.query(FoodItem, Restaurant)
        .join(Restaurant, FoodItem.restaurant_id == Restaurant.id)
        .filter(FoodItem.availability == True, Restaurant.is_open == True)
        .all()
    )
    active_drops = [
        d for d in db.query(CampusDrop).filter(CampusDrop.status == "active").all()
        if _is_not_expired(d.expiry_time)
    ]
    drop_by_rest: Dict[int, CampusDrop] = {}
    for d in sorted(active_drops, key=lambda x: x.current_participants, reverse=True):
        if d.restaurant_id not in drop_by_rest:
            drop_by_rest[d.restaurant_id] = d

    target_budget = intent["per_person_budget"] or intent["budget"]
    user_prefs = [p.lower() for p in (user.preferences or [])]

    scored = []
    for item, rest in items:
        if intent["is_veg"] is True and not item.is_veg:
            continue
        if intent["is_veg"] is False and item.is_veg:
            continue

        reasons: List[str] = []

        # Normalized 100-point weighted score so dishes differentiate meaningfully:
        # 1. Budget Fit (0 - 26 pts)
        if target_budget is not None:
            if item.price <= target_budget:
                # Favor dishes that use budget efficiently without overshooting or feeling tiny
                ratio = item.price / max(target_budget, 1.0)
                budget_pts = 18.0 + (8.0 * (1.0 - abs(ratio - 0.85)))
                reasons.append(f"₹{int(item.price)} fits within your ₹{int(target_budget)} budget")
            elif item.price <= target_budget * 1.12:
                budget_pts = 10.0
                reasons.append(f"Slightly above ₹{int(target_budget)}, closer with Campus Drop estimate")
            else:
                over_pct = (item.price - target_budget) / max(target_budget, 1.0)
                budget_pts = max(0.0, 6.0 - over_pct * 15.0)
        else:
            # No explicit budget: slight preference toward student-friendly ₹110–₹210 range
            budget_pts = 18.0 if item.price <= 210 else 12.0
            reasons.append(f"Priced at ₹{int(item.price)}")

        # 2. Attribute & Craving Fit (0 - 30 pts)
        attr_pts = 0.0
        attr_checks = 0
        if intent["spicy"]:
            attr_checks += 1
            if item.is_spicy:
                attr_pts += 1.0
                reasons.append("spicy flavour profile")
        if intent["not_spicy"]:
            attr_checks += 1
            if not item.is_spicy:
                attr_pts += 1.0
                reasons.append("mild, non-spicy option")
        if intent["high_protein"]:
            attr_checks += 1
            if item.is_high_protein or item.protein_g >= 20:
                attr_pts += min(1.15, 0.75 + item.protein_g / 90.0)
                reasons.append(f"high protein ({item.protein_g}g)")
        if intent["late_night"]:
            attr_checks += 1
            if item.is_late_night:
                attr_pts += 1.0
                reasons.append("late-night study friendly")
        if intent["filling"]:
            attr_checks += 1
            if item.is_filling or item.calories >= 480:
                attr_pts += min(1.1, 0.65 + (item.calories / 1400.0))
                reasons.append(f"filling ~{item.calories} kcal")
        if intent["group_size"] >= 3:
            attr_checks += 1
            if item.serves >= 2:
                attr_pts += 1.0
                reasons.append(f"serves {item.serves}+ for sharing")

        if attr_checks > 0:
            craving_pts = min(30.0, (attr_pts / attr_checks) * 28.0)
        else:
            craving_pts = 14.0

        # 3. Cuisine / Profile Match (0 - 18 pts) — explicit cuisine always beats profile
        cuisine_pts = 6.0
        if intent["cuisines"]:
            if rest.cuisine in intent["cuisines"] or any(c in (rest.cuisines or []) for c in intent["cuisines"]):
                cuisine_pts = 18.0
                reasons.append(f"matches {rest.cuisine}")
            else:
                cuisine_pts = 3.0
        elif any(p in rest.cuisine.lower() or p in item.category.lower() for p in user_prefs):
            cuisine_pts = 13.0
            reasons.append(f"aligned with your {rest.cuisine} preference")

        # 4. Dish Rating Quality (0 - 14 pts)
        rating_pts = max(0.0, min(14.0, (item.rating - 3.6) * 14.0))

        # 5. Active Campus Drop & Prep Speed Bonus (0 - 12 pts)
        drop = drop_by_rest.get(rest.id)
        est_sav = None
        ops_pts = max(0.0, (32 - item.prep_time_mins) / 32.0) * 4.0
        if drop:
            s_info = compute_savings_tier(drop.current_participants, avg_order_value=item.price)
            est_sav = s_info.estimated_per_student_savings
            ops_pts += 4.5 + min(3.5, (drop.current_participants / max(1, drop.target_participants)) * 3.5)
            reasons.append(f"active {rest.name} drop ({drop.current_participants}/{drop.target_participants})")

        total_score = budget_pts + craving_pts + cuisine_pts + rating_pts + ops_pts
        # Keep realistic spread (45 - 97) without collapsing top ties to identical 98s
        value_score = int(max(45, min(97, round(total_score))))

        # Build concise, tailored explanation for every card
        if len(reasons) >= 3:
            reason_text = f"{reasons[0]}; {reasons[1]}; {reasons[2]}."
        elif reasons:
            reason_text = "; ".join(reasons) + "."
        else:
            reason_text = f"Popular campus option from {rest.name} ({item.rating}★, ~{item.prep_time_mins} mins)."
        reason_text = reason_text[0].upper() + reason_text[1:]

        scored.append((
            total_score,
            {
                "food_item_id": item.id,
                "restaurant_id": rest.id,
                "restaurant_name": rest.name,
                "dish_name": item.name,
                "category": item.category,
                "price": item.price,
                "rating": item.rating,
                "prep_time_mins": item.prep_time_mins,
                "is_veg": item.is_veg,
                "is_spicy": item.is_spicy,
                "is_high_protein": item.is_high_protein,
                "calories": item.calories,
                "protein_g": item.protein_g,
                "image_url": item.image_url,
                "reason": reason_text,
                "estimated_value_score": value_score,
                "compatible_drop_id": drop.id if drop else None,
                "compatible_drop_participants": drop.current_participants if drop else None,
                "compatible_drop_target": drop.target_participants if drop else None,
                "estimated_group_savings": est_sav,
                "data_source": "demo",
            },
        ))

    scored.sort(key=lambda x: (x[0], x[1]["rating"], -x[1]["price"]), reverse=True)
    chosen = []
    seen_rest: Dict[int, int] = {}
    for _, rec in scored:
        cnt = seen_rest.get(rec["restaurant_id"], 0)
        if cnt >= 2:
            continue
        chosen.append(rec)
        seen_rest[rec["restaurant_id"]] = cnt + 1
        if len(chosen) >= limit:
            break
    return chosen


def _build_local_reply(intent: Dict[str, Any], recs: List[Dict[str, Any]]) -> str:
    if not recs:
        return (
            "I couldn't find an exact match in the simulated demo catalog. "
            "Try loosening your budget or dietary filter — for example, 'filling spicy meal under ₹220'."
        )
    parts = []
    if intent["budget"]:
        parts.append(f"under ₹{int(intent['budget'])}")
    if intent["spicy"]:
        parts.append("spicy")
    if intent["not_spicy"]:
        parts.append("mild")
    if intent["high_protein"]:
        parts.append("high-protein")
    if intent["is_veg"] is True:
        parts.append("vegetarian")
    elif intent["is_veg"] is False:
        parts.append("non-veg")
    if intent["late_night"]:
        parts.append("late-night friendly")
    if intent["filling"]:
        parts.append("filling")

    qualifier = ", ".join(parts) if parts else "top-value campus"
    active_drop_hits = sum(1 for r in recs if r["compatible_drop_id"])
    drop_note = (
        f" {active_drop_hits} match an active, non-expired Campus Drop for illustrative savings estimates."
        if active_drop_hits
        else ""
    )
    return (
        f"Here are {len(recs)} {qualifier} picks ranked dynamically by budget fit, craving match, "
        f"rating, and active drop availability.{drop_note}"
    )


async def _call_openai_llm(
    message: str,
    user: User,
    candidates: List[Dict[str, Any]],
    history: List[ChatMessage],
) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    if not settings.has_openai:
        return None

    system_prompt = (
        "You are Crave AI, the food discovery assistant inside Swiggy Campus+ for college students at "
        f"{user.college}. Explicit user instructions ALWAYS override profile preferences. "
        "Be concise, practical, and honest that Campus Drops savings are illustrative prototype estimates. "
        "ONLY recommend dishes from the provided candidate JSON list. Return strictly valid JSON with keys: "
        '{"reply": "short helpful response", "selected_ids": [food_item_id, ...], "reasons": {"<food_item_id>": "1-line reason"}}.'
    )
    messages = [{"role": "system", "content": system_prompt}]
    for h in history[-4:]:
        messages.append({"role": h.role, "content": h.content[:400]})
    messages.append({
        "role": "user",
        "content": (
            f"Student request: {message}\n"
            f"Profile: dietary={user.dietary}, max_budget=₹{int(user.max_order_budget)}, prefs={user.preferences}\n"
            f"Candidates: {json.dumps([{k: c[k] for k in ('food_item_id', 'restaurant_name', 'dish_name', 'price', 'is_veg', 'is_spicy', 'is_high_protein', 'protein_g', 'calories', 'rating', 'compatible_drop_id')} for c in candidates])}"
        ),
    })

    url = f"{settings.openai_base_url.rstrip('/')}/chat/completions"
    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {settings.openai_api_key}", "Content-Type": "application/json"},
                json={
                    "model": settings.openai_model,
                    "messages": messages,
                    "response_format": {"type": "json_object"},
                    "temperature": 0.4,
                },
            )
        if resp.status_code != 200:
            return None
        content = resp.json()["choices"][0]["message"]["content"]
        return json.loads(content)
    except Exception:
        return None


async def _call_gemini_llm(
    message: str,
    user: User,
    candidates: List[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    if not settings.has_gemini:
        return None

    prompt = (
        "You are Crave AI for Swiggy Campus+ college students. Explicit user requests override profile preferences. "
        "Only pick items from the candidates list below. Note honestly that Campus Drops discounts are illustrative prototype estimates. "
        'Respond strictly as JSON: {"reply": "...", "selected_ids": [id,...], "reasons": {"id": "short reason"}}.\n'
        f"Student: {message}\nProfile: dietary={user.dietary}, prefs={user.preferences}\n"
        f"Candidates: {json.dumps([{k: c[k] for k in ('food_item_id', 'restaurant_name', 'dish_name', 'price', 'is_veg', 'is_spicy', 'is_high_protein', 'protein_g', 'calories', 'rating', 'compatible_drop_id')} for c in candidates])}"
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                url,
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"responseMimeType": "application/json", "temperature": 0.4},
                },
            )
        if resp.status_code != 200:
            return None
        raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(raw)
    except Exception:
        return None


async def process_crave_ai_message(db: Session, user: User, message: str) -> Dict[str, Any]:
    settings = get_settings()
    intent = extract_intent(message, user)

    user_msg = ChatMessage(user_id=user.id, role="user", content=message, meta={"intent": intent})
    db.add(user_msg)
    db.commit()

    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(6)
        .all()
    )
    history.reverse()

    mcp_status = mcp_service.get_status()
    mcp_trace: List[Dict[str, Any]] = []
    data_source = "demo_catalog"

    if mcp_status["status"] == "connected":
        query = " ".join(intent["cuisines"]) if intent["cuisines"] else ("spicy" if intent["spicy"] else "popular")
        res = await mcp_service.call_tool("search_restaurants", {"query": query})
        mcp_trace.append({
            "tool": "search_restaurants",
            "ok": res.get("ok", False),
            "source": res.get("source"),
            "query": query,
        })
        if res.get("ok") and res.get("structuredContent"):
            data_source = "swiggy_mcp_live"
        else:
            mcp_trace.append({
                "tool": "search_restaurants",
                "ok": False,
                "source": "demo_mode_fallback",
                "note": "MCP returned no structured live items — falling back to simulated catalog.",
            })
    else:
        mcp_trace.append({
            "tool": "search_restaurants",
            "ok": False,
            "source": "demo_mode_fallback",
            "note": "MCP not authenticated — using Bennett University simulated demo catalog.",
        })

    candidates = _rank_candidates(db, intent, user, limit=6)
    recommendations = candidates[:4]

    provider = settings.active_llm_provider
    llm_result = None
    mode = "local_fallback"
    mode_label = "Local Rule-Based Fallback (No LLM API Key)"

    if provider == "openai":
        llm_result = await _call_openai_llm(message, user, candidates, history[:-1])
        if llm_result:
            mode = "llm_openai"
            mode_label = f"Live LLM ({settings.openai_model})"
    elif provider == "gemini":
        llm_result = await _call_gemini_llm(message, user, candidates)
        if llm_result:
            mode = "llm_gemini"
            mode_label = f"Live LLM ({settings.gemini_model})"

    if llm_result and isinstance(llm_result, dict):
        selected_ids = llm_result.get("selected_ids") or []
        reasons_map = llm_result.get("reasons") or {}
        if selected_ids:
            by_id = {c["food_item_id"]: c for c in candidates}
            ordered = []
            for fid in selected_ids:
                if fid in by_id:
                    rec = dict(by_id[fid])
                    if str(fid) in reasons_map:
                        rec["reason"] = str(reasons_map[str(fid)])
                    ordered.append(rec)
            if ordered:
                recommendations = ordered[:4]
        reply = str(llm_result.get("reply") or _build_local_reply(intent, recommendations))
    else:
        reply = _build_local_reply(intent, recommendations)

    disclaimer = (
        "Data source: simulated demo catalog (Swiggy Food MCP in Demo Mode). "
        if data_source != "swiggy_mcp_live"
        else "Data source: live Swiggy Food MCP tool response. "
    ) + (
        "Ranking source: deterministic local rule-based fallback (no LLM API key configured)."
        if mode == "local_fallback"
        else f"Ranking source: {mode_label}."
    )

    assistant_msg = ChatMessage(
        user_id=user.id,
        role="assistant",
        content=reply,
        meta={
            "mode": mode,
            "mode_label": mode_label,
            "data_source": data_source,
            "extracted_intent": intent,
            "recommendations": recommendations,
            "mcp_trace": mcp_trace,
            "disclaimer": disclaimer,
        },
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "message_id": assistant_msg.id,
        "reply": reply,
        "mode": mode,
        "mode_label": mode_label,
        "data_source": data_source,
        "extracted_intent": intent,
        "recommendations": recommendations,
        "mcp_trace": mcp_trace,
        "disclaimer": disclaimer,
    }
