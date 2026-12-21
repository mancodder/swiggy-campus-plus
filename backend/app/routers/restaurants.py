from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import CampusDrop, FoodItem, Restaurant
from app.schemas import FoodItemOut, RestaurantDetailOut, RestaurantOut

router = APIRouter(prefix="/api/restaurants", tags=["restaurants"])


@router.get("", response_model=List[RestaurantOut])
def list_restaurants(
    q: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    veg_only: Optional[bool] = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Restaurant)
    if veg_only:
        query = query.filter(Restaurant.is_veg_only == True)
    restaurants = query.order_by(Restaurant.rating.desc()).all()

    active_drops = db.query(CampusDrop).filter(CampusDrop.status == "active").all()
    drop_map = {}
    for d in active_drops:
        drop_map.setdefault(d.restaurant_id, d.id)

    items_counts = {}
    for fi in db.query(FoodItem.restaurant_id).filter(FoodItem.availability == True).all():
        items_counts[fi.restaurant_id] = items_counts.get(fi.restaurant_id, 0) + 1

    results = []
    q_low = (q or "").strip().lower()
    c_low = (cuisine or "").strip().lower()

    for r in restaurants:
        if c_low and c_low != "all":
            c_list = [r.cuisine.lower()] + [c.lower() for c in (r.cuisines or [])]
            if not any(c_low in c for c in c_list):
                continue
        if q_low:
            haystack = " ".join([r.name, r.cuisine, " ".join(r.cuisines or []), r.description]).lower()
            dish_match = db.query(FoodItem).filter(
                FoodItem.restaurant_id == r.id,
                FoodItem.name.ilike(f"%{q_low}%"),
            ).first() is not None
            if q_low not in haystack and not dish_match:
                continue
        results.append(RestaurantOut(
            id=r.id,
            name=r.name,
            cuisine=r.cuisine,
            cuisines=r.cuisines or [],
            rating=r.rating,
            rating_count=r.rating_count,
            delivery_time_mins=r.delivery_time_mins,
            avg_price_for_one=r.avg_price_for_one,
            distance_km=r.distance_km,
            image_url=r.image_url,
            banner_tag=r.banner_tag,
            is_veg_only=r.is_veg_only,
            is_open=r.is_open,
            description=r.description,
            peak_window=r.peak_window,
            external_source=r.external_source,
            active_drop_id=drop_map.get(r.id),
            item_count=items_counts.get(r.id, 0),
        ))
    return results


@router.get("/{restaurant_id}", response_model=RestaurantDetailOut)
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db)):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    drop = db.query(CampusDrop).filter(
        CampusDrop.restaurant_id == r.id, CampusDrop.status == "active"
    ).order_by(CampusDrop.current_participants.desc()).first()
    items = db.query(FoodItem).filter(FoodItem.restaurant_id == r.id, FoodItem.availability == True).all()
    return RestaurantDetailOut(
        id=r.id,
        name=r.name,
        cuisine=r.cuisine,
        cuisines=r.cuisines or [],
        rating=r.rating,
        rating_count=r.rating_count,
        delivery_time_mins=r.delivery_time_mins,
        avg_price_for_one=r.avg_price_for_one,
        distance_km=r.distance_km,
        image_url=r.image_url,
        banner_tag=r.banner_tag,
        is_veg_only=r.is_veg_only,
        is_open=r.is_open,
        description=r.description,
        peak_window=r.peak_window,
        external_source=r.external_source,
        active_drop_id=drop.id if drop else None,
        item_count=len(items),
        food_items=[FoodItemOut(
            id=fi.id,
            restaurant_id=fi.restaurant_id,
            restaurant_name=r.name,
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
        ) for fi in items],
    )
