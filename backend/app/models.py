from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    college = Column(String(180), default="Bennett University, Greater Noida", nullable=False)
    location = Column(String(120), default="Block B Hostel", nullable=False)
    budget = Column(Float, default=4500.0, nullable=False)  # monthly food budget (INR)
    max_order_budget = Column(Float, default=220.0, nullable=False)  # per-meal target (INR)
    preferences = Column(JSON, default=list, nullable=False)  # e.g. ["North Indian", "Biryani", "Spicy"]
    dietary = Column(String(40), default="Any", nullable=False)  # Veg | Non-Veg | Eggetarian | Any
    preferred_window = Column(String(60), default="Dinner (8 PM - 10 PM)", nullable=False)
    avatar_initials = Column(String(4), default="BU", nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    created_drops = relationship("CampusDrop", back_populates="creator")
    participations = relationship("DropParticipant", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="user", cascade="all, delete-orphan")


class Restaurant(Base):
    __tablename__ = "restaurants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), unique=True, nullable=False, index=True)
    cuisine = Column(String(100), nullable=False, index=True)
    cuisines = Column(JSON, default=list, nullable=False)
    rating = Column(Float, default=4.2, nullable=False)
    rating_count = Column(String(20), default="1.2K+", nullable=False)
    delivery_time_mins = Column(Integer, default=28, nullable=False)
    avg_price_for_one = Column(Float, default=180.0, nullable=False)
    distance_km = Column(Float, default=2.4, nullable=False)
    image_url = Column(String(500), nullable=False)
    banner_tag = Column(String(80), default="Campus Favorite", nullable=False)
    is_veg_only = Column(Boolean, default=False, nullable=False)
    is_open = Column(Boolean, default=True, nullable=False)
    description = Column(Text, default="", nullable=False)
    peak_window = Column(String(60), default="8 PM - 10 PM", nullable=False)
    external_source = Column(String(40), default="demo", nullable=False)

    food_items = relationship("FoodItem", back_populates="restaurant", cascade="all, delete-orphan")
    campus_drops = relationship("CampusDrop", back_populates="restaurant")


class FoodItem(Base):
    __tablename__ = "food_items"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(160), nullable=False, index=True)
    description = Column(Text, default="", nullable=False)
    category = Column(String(80), nullable=False, index=True)
    price = Column(Float, nullable=False, index=True)
    original_price = Column(Float, nullable=True)
    is_veg = Column(Boolean, default=True, nullable=False)
    is_spicy = Column(Boolean, default=False, nullable=False)
    is_high_protein = Column(Boolean, default=False, nullable=False)
    is_late_night = Column(Boolean, default=True, nullable=False)
    is_filling = Column(Boolean, default=True, nullable=False)
    serves = Column(Integer, default=1, nullable=False)
    rating = Column(Float, default=4.3, nullable=False)
    prep_time_mins = Column(Integer, default=20, nullable=False)
    calories = Column(Integer, default=420, nullable=False)
    protein_g = Column(Integer, default=14, nullable=False)
    image_url = Column(String(500), nullable=False)
    availability = Column(Boolean, default=True, nullable=False)

    restaurant = relationship("Restaurant", back_populates="food_items")


class CampusDrop(Base):
    __tablename__ = "campus_drops"

    id = Column(Integer, primary_key=True, index=True)
    group_name = Column(String(160), nullable=False)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True)
    restaurant_name = Column(String(140), nullable=False)
    category = Column(String(80), default="Group Meal", nullable=False)
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    pickup_location = Column(String(120), nullable=False, index=True)
    ordering_window = Column(String(60), default="Dinner (8 PM - 10 PM)", nullable=False)
    target_participants = Column(Integer, default=15, nullable=False)
    current_participants = Column(Integer, default=1, nullable=False)
    status = Column(String(30), default="active", nullable=False, index=True)  # active | locked | completed | expired
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    expiry_time = Column(DateTime(timezone=True), nullable=False, index=True)

    restaurant = relationship("Restaurant", back_populates="campus_drops")
    creator = relationship("User", back_populates="created_drops")
    participants = relationship("DropParticipant", back_populates="drop", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="drop")


class DropParticipant(Base):
    __tablename__ = "drop_participants"
    __table_args__ = (
        UniqueConstraint("drop_id", "user_id", name="uq_drop_user"),
        Index("ix_drop_participants_drop_user", "drop_id", "user_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    drop_id = Column(Integer, ForeignKey("campus_drops.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    order_total = Column(Float, default=0.0, nullable=False)
    selected_items = Column(JSON, default=list, nullable=False)  # [{food_item_id, name, price, qty, is_veg}]
    checked_out = Column(Boolean, default=False, nullable=False)
    joined_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    drop = relationship("CampusDrop", back_populates="participants")
    user = relationship("User", back_populates="participations")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    drop_id = Column(Integer, ForeignKey("campus_drops.id", ondelete="SET NULL"), nullable=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True, index=True)
    restaurant_name = Column(String(140), nullable=False)
    items = Column(JSON, default=list, nullable=False)
    subtotal = Column(Float, nullable=False)
    delivery_fee = Column(Float, default=0.0, nullable=False)
    platform_fee = Column(Float, default=7.0, nullable=False)
    discount = Column(Float, default=0.0, nullable=False)
    total = Column(Float, nullable=False)
    estimated_savings = Column(Float, default=0.0, nullable=False)
    is_group_order = Column(Boolean, default=False, nullable=False)
    status = Column(String(40), default="confirmed_demo", nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user = relationship("User", back_populates="orders")
    drop = relationship("CampusDrop", back_populates="orders")


class HistoricalDemand(Base):
    __tablename__ = "historical_demand"
    __table_args__ = (
        Index("ix_hist_demand_date_period", "date_str", "meal_period"),
    )

    id = Column(Integer, primary_key=True, index=True)
    date_str = Column(String(10), nullable=False, index=True)  # YYYY-MM-DD
    day_of_week = Column(Integer, nullable=False)  # 0=Mon .. 6=Sun
    is_weekend = Column(Boolean, default=False, nullable=False)
    meal_period = Column(String(30), nullable=False, index=True)  # Breakfast | Lunch | Evening Snacks | Dinner | Late Night
    cuisine = Column(String(80), nullable=False, index=True)
    restaurant_name = Column(String(140), nullable=False, index=True)
    order_count = Column(Integer, nullable=False)
    group_orders_count = Column(Integer, default=0, nullable=False)
    avg_order_value = Column(Float, nullable=False)
    campus_location = Column(String(120), default="Bennett University", nullable=False)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    meta = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="chat_messages")
