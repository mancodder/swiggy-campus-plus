from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict


# ----------------- Auth / User -----------------

class UserBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=180)
    college: str = "Bennett University, Greater Noida"
    location: str = "Block B Hostel"
    budget: float = Field(default=4500.0, ge=500, le=50000)
    max_order_budget: float = Field(default=220.0, ge=50, le=2000)
    preferences: List[str] = Field(default_factory=lambda: ["North Indian", "Biryani", "Spicy"])
    dietary: str = "Any"
    preferred_window: str = "Dinner (8 PM - 10 PM)"


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    name: Optional[str] = None
    college: Optional[str] = None
    location: Optional[str] = None
    budget: Optional[float] = Field(default=None, ge=500, le=50000)
    max_order_budget: Optional[float] = Field(default=None, ge=50, le=2000)
    preferences: Optional[List[str]] = None
    dietary: Optional[str] = None
    preferred_window: Optional[str] = None


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    avatar_initials: str
    is_demo: bool
    created_at: datetime


class DemoLoginRequest(BaseModel):
    email: str
    name: Optional[str] = None
    college: Optional[str] = "Bennett University, Greater Noida"
    location: Optional[str] = "Block B Hostel"
    budget: Optional[float] = 4500.0
    max_order_budget: Optional[float] = 220.0
    preferences: Optional[List[str]] = None
    dietary: Optional[str] = "Any"
    preferred_window: Optional[str] = "Dinner (8 PM - 10 PM)"


# ----------------- Restaurants & Food Items -----------------

class FoodItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    restaurant_id: int
    restaurant_name: Optional[str] = None
    name: str
    description: str
    category: str
    price: float
    original_price: Optional[float] = None
    is_veg: bool
    is_spicy: bool
    is_high_protein: bool
    is_late_night: bool
    is_filling: bool
    serves: int
    rating: float
    prep_time_mins: int
    calories: int
    protein_g: int
    image_url: str
    availability: bool


class RestaurantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    cuisine: str
    cuisines: List[str]
    rating: float
    rating_count: str
    delivery_time_mins: int
    avg_price_for_one: float
    distance_km: float
    image_url: str
    banner_tag: str
    is_veg_only: bool
    is_open: bool
    description: str
    peak_window: str
    external_source: str
    active_drop_id: Optional[int] = None
    item_count: Optional[int] = None


class RestaurantDetailOut(RestaurantOut):
    food_items: List[FoodItemOut] = Field(default_factory=list)


# ----------------- Campus Drops -----------------

class SelectedItem(BaseModel):
    food_item_id: int
    name: str
    price: float
    qty: int = Field(..., ge=1, le=20)
    is_veg: bool = True
    image_url: Optional[str] = None


class CompatibilityInfo(BaseModel):
    score: int
    breakdown: Dict[str, int]
    reasons: List[str]
    label: str  # Excellent Match | Strong Match | Good Match | Flexible Match


class DropParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    drop_id: int
    user_id: int
    user_name: str
    user_location: str
    avatar_initials: str
    order_total: float
    selected_items: List[Dict[str, Any]]
    checked_out: bool
    joined_at: datetime


class SavingsTierInfo(BaseModel):
    current_tier: str
    discount_pct: int
    flat_bonus: float
    estimated_per_student_savings: float
    shared_delivery_share: float
    next_tier_name: Optional[str] = None
    next_tier_target: Optional[int] = None
    next_tier_savings: Optional[float] = None
    participants_needed: int = 0
    is_illustrative: bool = True


class CampusDropOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    group_name: str
    restaurant_id: int
    restaurant_name: str
    restaurant_cuisine: str
    restaurant_image: str
    restaurant_rating: float
    category: str
    creator_id: Optional[int] = None
    creator_name: str
    pickup_location: str
    ordering_window: str
    target_participants: int
    current_participants: int
    progress_pct: int
    status: str
    created_at: datetime
    expiry_time: datetime
    seconds_remaining: int
    savings_info: SavingsTierInfo
    compatibility: Optional[CompatibilityInfo] = None
    user_joined: bool = False
    user_checked_out: bool = False
    user_cart_total: float = 0.0
    participants_preview: List[str] = Field(default_factory=list)


class CampusDropDetailOut(CampusDropOut):
    participants: List[DropParticipantOut] = Field(default_factory=list)
    menu_items: List[FoodItemOut] = Field(default_factory=list)
    user_selected_items: List[Dict[str, Any]] = Field(default_factory=list)


class CreateDropRequest(BaseModel):
    restaurant_id: int
    pickup_location: str = "Block B Hostel Gate"
    ordering_window: str = "Dinner (8 PM - 10 PM)"
    duration_minutes: int = Field(default=30, ge=10, le=180)
    target_participants: int = Field(default=15, ge=3, le=60)
    group_name: Optional[str] = None
    creator_id: int


class JoinDropRequest(BaseModel):
    user_id: int
    selected_items: List[SelectedItem] = Field(default_factory=list)


class CheckoutDropRequest(BaseModel):
    user_id: int
    confirmed: bool = Field(..., description="Must be explicitly true for demo checkout")


class CheckoutSummaryOut(BaseModel):
    drop_id: int
    restaurant_name: str
    items: List[Dict[str, Any]]
    subtotal: float
    individual_delivery_fee: float
    shared_delivery_fee_assumption: float
    delivery_share: float
    platform_fee: float
    proposed_group_incentive: float
    discount_tier: str
    estimated_final_amount: float
    individual_comparison_total: float
    potential_savings: float
    disclaimer: str


class QuickOrderRequest(BaseModel):
    user_id: int
    restaurant_id: int
    items: List[SelectedItem]
    confirmed: bool = True


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    drop_id: Optional[int]
    restaurant_id: Optional[int]
    restaurant_name: str
    items: List[Dict[str, Any]]
    subtotal: float
    delivery_fee: float
    platform_fee: float
    discount: float
    total: float
    estimated_savings: float
    is_group_order: bool
    status: str
    created_at: datetime


# ----------------- Crave AI -----------------

class AiChatRequest(BaseModel):
    user_id: int
    message: str = Field(..., min_length=1, max_length=1000)


class AiRecommendation(BaseModel):
    food_item_id: int
    restaurant_id: int
    restaurant_name: str
    dish_name: str
    category: str
    price: float
    rating: float
    prep_time_mins: int
    is_veg: bool
    is_spicy: bool
    is_high_protein: bool
    calories: int
    protein_g: int
    image_url: str
    reason: str
    estimated_value_score: int
    compatible_drop_id: Optional[int] = None
    compatible_drop_participants: Optional[int] = None
    compatible_drop_target: Optional[int] = None
    estimated_group_savings: Optional[float] = None
    data_source: str = "demo"


class AiChatResponse(BaseModel):
    message_id: int
    reply: str
    mode: str  # "llm_openai" | "llm_gemini" | "local_fallback"
    mode_label: str
    data_source: str  # "swiggy_mcp_live" | "demo_catalog"
    extracted_intent: Dict[str, Any]
    recommendations: List[AiRecommendation]
    mcp_trace: Optional[List[Dict[str, Any]]] = None
    disclaimer: str


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    role: str
    content: str
    meta: Dict[str, Any]
    created_at: datetime


# ----------------- Smart Savings -----------------

class SavingsCalculatorRequest(BaseModel):
    individual_delivery_cost: float = Field(default=35.0, ge=0, le=200)
    shared_delivery_cost: float = Field(default=10.0, ge=0, le=200)
    participants: int = Field(default=5, ge=1, le=50)
    orders_per_week: int = Field(default=4, ge=1, le=30)
    avg_order_value: float = Field(default=190.0, ge=50, le=2000)
    illustrative_group_discount_pct: float = Field(default=8.0, ge=0, le=30)


class SavingsCalculatorOut(BaseModel):
    individual_delivery_cost: float
    shared_delivery_cost: float
    participants: int
    delivery_savings_per_order: float
    group_incentive_per_order: float
    total_savings_per_order: float
    monthly_savings_estimate: float
    semester_savings_estimate: float
    formula_text: str
    disclaimer: str


# ----------------- MCP -----------------

class McpToolInvokeRequest(BaseModel):
    tool_name: str
    arguments: Dict[str, Any] = Field(default_factory=dict)
    confirm_mutating: bool = False


class McpOAuthCallbackRequest(BaseModel):
    code: str
    state: str
