from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import (
    CampusDrop,
    DropParticipant,
    FoodItem,
    HistoricalDemand,
    Order,
    Restaurant,
    User,
)
from app.schemas import (
    CampusDropDetailOut,
    CampusDropOut,
    CheckoutDropRequest,
    CheckoutSummaryOut,
    CreateDropRequest,
    DropParticipantOut,
    FoodItemOut,
    JoinDropRequest,
    OrderOut,
    QuickOrderRequest,
)
from app.services.matching_engine import compute_drop_compatibility
from app.services.savings_engine import compute_checkout_summary, compute_savings_tier

router = APIRouter(prefix="/api/drops", tags=["campus-drops"])


def _seconds_left(expiry: datetime) -> int:
    now = datetime.now(timezone.utc)
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    return max(0, int((expiry - now).total_seconds()))


def _is_expired(drop: CampusDrop) -> bool:
    return drop.status == "expired" or _seconds_left(drop.expiry_time) <= 0


def sync_expired_drops(db: Session) -> int:
    """Flip any overdue 'active' drops to 'expired' so active drops never display 00:00."""
    active = db.query(CampusDrop).filter(CampusDrop.status == "active").all()
    changed = 0
    for d in active:
        if _seconds_left(d.expiry_time) <= 0:
            d.status = "expired"
            changed += 1
    if changed:
        db.commit()
    return changed


def _serialize_drop(drop: CampusDrop, db: Session, user: Optional[User]) -> CampusDropOut:
    rest = db.query(Restaurant).filter(Restaurant.id == drop.restaurant_id).first()
    creator = db.query(User).filter(User.id == drop.creator_id).first() if drop.creator_id else None
    parts = db.query(DropParticipant).filter(DropParticipant.drop_id == drop.id).all()
    user_part = next((p for p in parts if user and p.user_id == user.id), None)

    # Keep current_participants synced with actual DropParticipant table count
    actual_count = len(parts)
    if actual_count > 0 and drop.current_participants != actual_count:
        drop.current_participants = actual_count
        db.commit()

    preview = []
    for p in parts[:5]:
        pu = db.query(User).filter(User.id == p.user_id).first()
        if pu:
            preview.append(pu.avatar_initials)

    # Use user's actual cart subtotal when joined with items, otherwise restaurant avg_price_for_one
    # so Drop Card and Checkout Preview match exactly once items are selected!
    ref_subtotal = (
        float(user_part.order_total)
        if (user_part and user_part.order_total and user_part.order_total > 0)
        else (float(rest.avg_price_for_one) if rest else 190.0)
    )
    savings_info = compute_savings_tier(drop.current_participants, avg_order_value=ref_subtotal)
    compat = compute_drop_compatibility(user, drop, rest) if (user and rest) else None

    secs = _seconds_left(drop.expiry_time)
    effective_status = "expired" if (drop.status == "expired" or secs <= 0) else drop.status

    return CampusDropOut(
        id=drop.id,
        group_name=drop.group_name,
        restaurant_id=drop.restaurant_id,
        restaurant_name=drop.restaurant_name,
        restaurant_cuisine=rest.cuisine if rest else drop.category,
        restaurant_image=rest.image_url if rest else "",
        restaurant_rating=rest.rating if rest else 4.2,
        category=drop.category,
        creator_id=drop.creator_id,
        creator_name=creator.name if creator else "Campus Host",
        pickup_location=drop.pickup_location,
        ordering_window=drop.ordering_window,
        target_participants=drop.target_participants,
        current_participants=drop.current_participants,
        progress_pct=min(100, int(round(drop.current_participants * 100 / max(1, drop.target_participants)))),
        status=effective_status,
        created_at=drop.created_at,
        expiry_time=drop.expiry_time,
        seconds_remaining=secs,
        savings_info=savings_info,
        compatibility=compat,
        user_joined=user_part is not None,
        user_checked_out=bool(user_part.checked_out) if user_part else False,
        user_cart_total=float(user_part.order_total) if user_part else 0.0,
        participants_preview=preview,
    )


@router.get("", response_model=List[CampusDropOut])
def list_drops(
    user_id: Optional[int] = Query(default=1),
    cuisine: Optional[str] = Query(default=None),
    sort: Optional[str] = Query(default="match"),  # match | progress | ending
    include_expired: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    sync_expired_drops(db)
    user = db.query(User).filter(User.id == user_id).first() if user_id else None
    query = db.query(CampusDrop)
    if not include_expired:
        query = query.filter(CampusDrop.status == "active")
    drops = query.all()
    serialized = [_serialize_drop(d, db, user) for d in drops]

    if cuisine and cuisine.lower() != "all":
        c_low = cuisine.lower()
        serialized = [s for s in serialized if c_low in s.restaurant_cuisine.lower() or c_low in s.category.lower()]

    if sort == "progress":
        serialized.sort(key=lambda x: x.progress_pct, reverse=True)
    elif sort == "ending":
        serialized.sort(key=lambda x: x.seconds_remaining)
    else:
        serialized.sort(key=lambda x: (x.compatibility.score if x.compatibility else 0), reverse=True)
    return serialized


@router.post("", response_model=CampusDropDetailOut)
def create_drop(payload: CreateDropRequest, db: Session = Depends(get_db)):
    rest = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    creator = db.query(User).filter(User.id == payload.creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator user not found")

    now = datetime.now(timezone.utc)
    group_name = (payload.group_name or "").strip() or f"{rest.name} {payload.pickup_location.split()[0]} Drop"

    drop = CampusDrop(
        group_name=group_name,
        restaurant_id=rest.id,
        restaurant_name=rest.name,
        category=rest.cuisine,
        creator_id=creator.id,
        pickup_location=payload.pickup_location,
        ordering_window=payload.ordering_window,
        target_participants=payload.target_participants,
        current_participants=1,
        status="active",
        created_at=now,
        expiry_time=now + timedelta(minutes=payload.duration_minutes),
    )
    db.add(drop)
    db.flush()

    db.add(DropParticipant(
        drop_id=drop.id,
        user_id=creator.id,
        order_total=0.0,
        selected_items=[],
        checked_out=False,
    ))
    db.commit()
    db.refresh(drop)
    return get_drop_detail(drop.id, user_id=creator.id, db=db)


@router.get("/{drop_id}", response_model=CampusDropDetailOut)
def get_drop_detail(drop_id: int, user_id: Optional[int] = Query(default=1), db: Session = Depends(get_db)):
    sync_expired_drops(db)
    drop = db.query(CampusDrop).filter(CampusDrop.id == drop_id).first()
    if not drop:
        raise HTTPException(status_code=404, detail="Campus Drop not found")
    user = db.query(User).filter(User.id == user_id).first() if user_id else None
    base = _serialize_drop(drop, db, user)

    parts = db.query(DropParticipant).filter(DropParticipant.drop_id == drop.id).order_by(DropParticipant.joined_at.desc()).all()
    participants_out = []
    user_items = []
    for p in parts:
        pu = db.query(User).filter(User.id == p.user_id).first()
        participants_out.append(DropParticipantOut(
            id=p.id,
            drop_id=p.drop_id,
            user_id=p.user_id,
            user_name=pu.name if pu else "Student",
            user_location=pu.location if pu else "Campus",
            avatar_initials=pu.avatar_initials if pu else "ST",
            order_total=p.order_total,
            selected_items=p.selected_items or [],
            checked_out=p.checked_out,
            joined_at=p.joined_at,
        ))
        if user and p.user_id == user.id:
            user_items = p.selected_items or []

    menu = db.query(FoodItem).filter(
        FoodItem.restaurant_id == drop.restaurant_id,
        FoodItem.availability == True,
    ).all()
    menu_out = [
        FoodItemOut(
            id=fi.id,
            restaurant_id=fi.restaurant_id,
            restaurant_name=drop.restaurant_name,
            name=fi.name,
            description=fi.description,
            category=fi.category,
            price=fi.price,
            original_price=fi.original_price,
            is_veg=fi.is_veg,
            is_spicy=fi.is_spicy,
            is_high_protein=fi.is_high_protein,
            is_late_night=fi.is_late_night,
            is_filling=fi.is_filling,
            serves=fi.serves,
            rating=fi.rating,
            prep_time_mins=fi.prep_time_mins,
            calories=fi.calories,
            protein_g=fi.protein_g,
            image_url=fi.image_url,
            availability=fi.availability,
        )
        for fi in menu
    ]

    return CampusDropDetailOut(
        **base.model_dump(),
        participants=participants_out,
        menu_items=menu_out,
        user_selected_items=user_items,
    )


@router.post("/{drop_id}/join", response_model=CampusDropDetailOut)
def join_or_update_drop(drop_id: int, payload: JoinDropRequest, db: Session = Depends(get_db)):
    sync_expired_drops(db)
    drop = db.query(CampusDrop).filter(CampusDrop.id == drop_id).first()
    if not drop:
        raise HTTPException(status_code=404, detail="Campus Drop not found")
    if _is_expired(drop):
        raise HTTPException(
            status_code=400,
            detail=f"This {drop.restaurant_name} Campus Drop has expired and can no longer accept participants.",
        )

    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    validated_items = []
    order_total = 0.0
    for si in payload.selected_items:
        fi = db.query(FoodItem).filter(FoodItem.id == si.food_item_id).first()
        if not fi:
            raise HTTPException(status_code=400, detail=f"Food item {si.food_item_id} not found")
        if fi.restaurant_id != drop.restaurant_id:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot merge '{fi.name}' into a {drop.restaurant_name} Campus Drop. Keep orders per restaurant.",
            )
        line_total = fi.price * si.qty
        order_total += line_total
        validated_items.append({
            "food_item_id": fi.id,
            "name": fi.name,
            "price": fi.price,
            "qty": si.qty,
            "is_veg": fi.is_veg,
            "image_url": fi.image_url,
        })

    participant = db.query(DropParticipant).filter(
        DropParticipant.drop_id == drop.id, DropParticipant.user_id == user.id
    ).first()
    if participant:
        participant.selected_items = validated_items
        participant.order_total = round(order_total, 2)
    else:
        participant = DropParticipant(
            drop_id=drop.id,
            user_id=user.id,
            selected_items=validated_items,
            order_total=round(order_total, 2),
            checked_out=False,
        )
        db.add(participant)
        db.flush()

    drop.current_participants = db.query(DropParticipant).filter(DropParticipant.drop_id == drop.id).count()
    db.commit()
    return get_drop_detail(drop.id, user_id=user.id, db=db)


@router.get("/{drop_id}/checkout-preview", response_model=CheckoutSummaryOut)
def preview_checkout(drop_id: int, user_id: int = Query(1), db: Session = Depends(get_db)):
    sync_expired_drops(db)
    drop = db.query(CampusDrop).filter(CampusDrop.id == drop_id).first()
    if not drop:
        raise HTTPException(status_code=404, detail="Campus Drop not found")
    if _is_expired(drop):
        raise HTTPException(status_code=400, detail="This Campus Drop has expired.")
    part = db.query(DropParticipant).filter(
        DropParticipant.drop_id == drop.id, DropParticipant.user_id == user_id
    ).first()
    if not part or not part.selected_items:
        raise HTTPException(status_code=400, detail="Add at least one item from this restaurant before checkout.")

    summary = compute_checkout_summary(
        drop_id=drop.id,
        restaurant_name=drop.restaurant_name,
        items=part.selected_items,
        participants_count=drop.current_participants,
    )
    return CheckoutSummaryOut(**summary)


@router.post("/{drop_id}/checkout", response_model=OrderOut)
def demo_checkout(drop_id: int, payload: CheckoutDropRequest, db: Session = Depends(get_db)):
    if not payload.confirmed:
        raise HTTPException(status_code=400, detail="Explicit confirmation is required before demo checkout.")

    sync_expired_drops(db)
    drop = db.query(CampusDrop).filter(CampusDrop.id == drop_id).first()
    if not drop:
        raise HTTPException(status_code=404, detail="Campus Drop not found")
    if _is_expired(drop):
        raise HTTPException(
            status_code=400,
            detail=f"This {drop.restaurant_name} Campus Drop has expired and cannot complete checkout.",
        )
    part = db.query(DropParticipant).filter(
        DropParticipant.drop_id == drop.id, DropParticipant.user_id == payload.user_id
    ).first()
    if not part or not part.selected_items:
        raise HTTPException(status_code=400, detail="Join the drop and select items before checking out.")

    summary = compute_checkout_summary(
        drop_id=drop.id,
        restaurant_name=drop.restaurant_name,
        items=part.selected_items,
        participants_count=drop.current_participants,
    )
    order = Order(
        user_id=payload.user_id,
        drop_id=drop.id,
        restaurant_id=drop.restaurant_id,
        restaurant_name=drop.restaurant_name,
        items=part.selected_items,
        subtotal=summary["subtotal"],
        delivery_fee=summary["delivery_share"],
        platform_fee=summary["platform_fee"],
        discount=summary["proposed_group_incentive"],
        total=summary["estimated_final_amount"],
        estimated_savings=summary["potential_savings"],
        is_group_order=True,
        status="confirmed_demo",
    )
    part.checked_out = True
    db.add(order)

    # Increment existing today/Dinner/restaurant aggregate row if present, instead of inserting
    # a tiny sparse row that pollutes historical demand averages for Ridge Regression!
    now = datetime.now(timezone.utc)
    today_str = now.strftime("%Y-%m-%d")
    rest = db.query(Restaurant).filter(Restaurant.id == drop.restaurant_id).first()
    existing_hd = db.query(HistoricalDemand).filter(
        HistoricalDemand.date_str == today_str,
        HistoricalDemand.meal_period == "Dinner",
        HistoricalDemand.restaurant_name == drop.restaurant_name,
    ).first()
    if existing_hd:
        prev_total_val = existing_hd.avg_order_value * existing_hd.order_count
        existing_hd.order_count += 1
        existing_hd.group_orders_count += 1
        existing_hd.avg_order_value = round((prev_total_val + summary["subtotal"]) / existing_hd.order_count, 2)
    else:
        db.add(HistoricalDemand(
            date_str=today_str,
            day_of_week=now.weekday(),
            is_weekend=now.weekday() >= 5,
            meal_period="Dinner",
            cuisine=rest.cuisine if rest else drop.category,
            restaurant_name=drop.restaurant_name,
            order_count=1,
            group_orders_count=1,
            avg_order_value=summary["subtotal"],
            campus_location="Bennett University",
        ))

    db.commit()
    db.refresh(order)
    return order


@router.post("/quick-order", response_model=OrderOut)
def quick_individual_order(payload: QuickOrderRequest, db: Session = Depends(get_db)):
    if not payload.confirmed:
        raise HTTPException(status_code=400, detail="Explicit confirmation is required.")
    settings = get_settings()
    rest = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    items_list = []
    subtotal = 0.0
    for si in payload.items:
        fi = db.query(FoodItem).filter(FoodItem.id == si.food_item_id, FoodItem.restaurant_id == rest.id).first()
        if not fi:
            raise HTTPException(status_code=400, detail="Invalid food item for this restaurant")
        subtotal += fi.price * si.qty
        items_list.append({
            "food_item_id": fi.id,
            "name": fi.name,
            "price": fi.price,
            "qty": si.qty,
            "is_veg": fi.is_veg,
        })
    delivery = settings.individual_delivery_fee
    platform = settings.platform_fee
    order = Order(
        user_id=payload.user_id,
        drop_id=None,
        restaurant_id=rest.id,
        restaurant_name=rest.name,
        items=items_list,
        subtotal=round(subtotal, 2),
        delivery_fee=delivery,
        platform_fee=platform,
        discount=0.0,
        total=round(subtotal + delivery + platform, 2),
        estimated_savings=0.0,
        is_group_order=False,
        status="confirmed_demo",
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order
