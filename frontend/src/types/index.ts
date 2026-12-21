export interface User {
  id: number
  name: string
  email: string
  college: string
  location: string
  budget: number
  max_order_budget: number
  preferences: string[]
  dietary: string
  preferred_window: string
  avatar_initials: string
  is_demo: boolean
  created_at: string
}

export interface FoodItem {
  id: number
  restaurant_id: number
  restaurant_name?: string
  name: string
  description: string
  category: string
  price: number
  original_price?: number | null
  is_veg: boolean
  is_spicy: boolean
  is_high_protein: boolean
  is_late_night: boolean
  is_filling: boolean
  serves: number
  rating: number
  prep_time_mins: number
  calories: number
  protein_g: number
  image_url: string
  availability: boolean
}

export interface Restaurant {
  id: number
  name: string
  cuisine: string
  cuisines: string[]
  rating: number
  rating_count: string
  delivery_time_mins: number
  avg_price_for_one: number
  distance_km: number
  image_url: string
  banner_tag: string
  is_veg_only: boolean
  is_open: boolean
  description: string
  peak_window: string
  external_source: string
  active_drop_id?: number | null
  item_count?: number | null
}

export interface RestaurantDetail extends Restaurant {
  food_items: FoodItem[]
}

export interface SavingsTierInfo {
  current_tier: string
  discount_pct: number
  flat_bonus: number
  estimated_per_student_savings: number
  shared_delivery_share: number
  next_tier_name?: string | null
  next_tier_target?: number | null
  next_tier_savings?: number | null
  participants_needed: number
  is_illustrative: boolean
}

export interface CompatibilityInfo {
  score: number
  breakdown: Record<string, number>
  reasons: string[]
  label: string
}

export interface CampusDrop {
  id: number
  group_name: string
  restaurant_id: number
  restaurant_name: string
  restaurant_cuisine: string
  restaurant_image: string
  restaurant_rating: number
  category: string
  creator_id?: number | null
  creator_name: string
  pickup_location: string
  ordering_window: string
  target_participants: number
  current_participants: number
  progress_pct: number
  status: string
  created_at: string
  expiry_time: string
  seconds_remaining: number
  savings_info: SavingsTierInfo
  compatibility?: CompatibilityInfo | null
  user_joined: boolean
  user_checked_out: boolean
  user_cart_total: number
  participants_preview: string[]
}

export interface DropParticipant {
  id: number
  drop_id: number
  user_id: number
  user_name: string
  user_location: string
  avatar_initials: string
  order_total: number
  selected_items: SelectedItem[]
  checked_out: boolean
  joined_at: string
}

export interface SelectedItem {
  food_item_id: number
  name: string
  price: number
  qty: number
  is_veg?: boolean
  image_url?: string
}

export interface CampusDropDetail extends CampusDrop {
  participants: DropParticipant[]
  menu_items: FoodItem[]
  user_selected_items: SelectedItem[]
}

export interface CheckoutSummary {
  drop_id: number
  restaurant_name: string
  items: SelectedItem[]
  subtotal: number
  individual_delivery_fee: number
  shared_delivery_fee_assumption: number
  delivery_share: number
  platform_fee: number
  proposed_group_incentive: number
  discount_tier: string
  estimated_final_amount: number
  individual_comparison_total: number
  potential_savings: number
  disclaimer: string
}

export interface OrderRecord {
  id: number
  user_id: number
  drop_id?: number | null
  restaurant_id?: number | null
  restaurant_name: string
  items: SelectedItem[]
  subtotal: number
  delivery_fee: number
  platform_fee: number
  discount: number
  total: number
  estimated_savings: number
  is_group_order: boolean
  status: string
  created_at: string
}

export interface AiRecommendation {
  food_item_id: number
  restaurant_id: number
  restaurant_name: string
  dish_name: string
  category: string
  price: number
  rating: number
  prep_time_mins: number
  is_veg: boolean
  is_spicy: boolean
  is_high_protein: boolean
  calories: number
  protein_g: number
  image_url: string
  reason: string
  estimated_value_score: number
  compatible_drop_id?: number | null
  compatible_drop_participants?: number | null
  compatible_drop_target?: number | null
  estimated_group_savings?: number | null
  data_source: string
}

export interface AiChatResponse {
  message_id: number
  reply: string
  mode: string
  mode_label: string
  data_source: string
  extracted_intent: Record<string, any>
  recommendations: AiRecommendation[]
  mcp_trace?: Array<Record<string, any>>
  disclaimer: string
}

export interface ChatMessage {
  id: number
  user_id: number
  role: 'user' | 'assistant'
  content: string
  meta: Record<string, any>
  created_at: string
}

export interface McpStatus {
  status: 'connected' | 'demo' | 'disconnected'
  label: string
  color: 'green' | 'orange' | 'red'
  endpoint: string
  docs_url: string
  github_manifest: string
  transport: string
  auth_protocol: string
  has_token: boolean
  force_demo: boolean
  session_initialized: boolean
  tools_count: number
  tools_source: string
  last_error?: string | null
  last_checked?: string | null
  message: string
  oauth_metadata_discovered: boolean
}

export interface McpTool {
  name: string
  description: string
  category?: string
  mutating?: boolean
  source?: string
  inputSchema?: Record<string, any>
}

export interface DashboardData {
  is_demo_data: boolean
  campus: string
  kpis: {
    active_campus_drops: number
    students_participating: number
    potential_savings: number
    popular_cuisine: string
    total_monthly_savings: number
    monthly_spend: number
    group_orders_count: number
  }
  featured_drops: any[]
  student_deals: any[]
  popular_restaurants: any[]
  ai_recommendations: any[]
  recent_orders: any[]
  mcp_status: McpStatus
}

export interface SavingsDashboard {
  is_illustrative: boolean
  disclaimer: string
  budget: number
  summary: {
    total_potential_savings: number
    all_time_potential_savings?: number
    group_orders_count: number
    solo_orders_count: number
    total_orders_count: number
    all_time_group_orders_count?: number
    all_time_orders_count?: number
    avg_savings_per_group_order: number
    monthly_food_spending: number
    all_time_food_spending?: number
    solo_equivalent_total: number
    savings_rate_pct: number
  }
  monthly_savings_series: Array<{
    month_key?: string
    month: string
    solo_spend: number
    campus_drop_spend: number
    savings: number
    group_orders: number
    total_orders?: number
    is_partial?: boolean
    note?: string
  }>
  spending_breakdown: Array<{ name: string; value: number; orders?: number }>
  period_label?: string
  budget_used_pct?: number
  data_notes?: {
    monthly_series_note?: string
    budget_note?: string
    assumptions?: Record<string, number>
  }
  comparison_chart: Array<{
    label: string
    food_subtotal: number
    delivery_and_fees: number
    total: number
  }>
  recent_orders: any[]
}

export interface SavingsCalculatorResult {
  individual_delivery_cost: number
  shared_delivery_cost: number
  participants: number
  delivery_savings_per_order: number
  group_incentive_per_order: number
  total_savings_per_order: number
  monthly_savings_estimate: number
  semester_savings_estimate: number
  formula_text: string
  disclaimer: string
}

export interface PulseAnalytics {
  is_simulated: boolean
  data_label: string
  forecast_label: string
  data_quality?: {
    date_range: string
    complete_days: number
    partial_days_excluded_from_fit: string[]
    missing_dates_count: number
    live_checkout_orders_today: number
  }
  model_info: {
    name: string
    features: string
    training_samples: number
    r2_score: number
    rmse_orders: number
    interval_method: string
    interval_note?: string
  }
  summary: {
    total_orders: number
    total_group_orders: number
    group_participation_pct: number
    avg_order_value: number
    peak_period: string
    peak_window: string
    top_cuisine: string
    top_restaurant: string
  }
  meal_period_forecast: Array<{
    meal_period: string
    time_window: string
    predicted_orders: number
    historical_avg: number
    lower_bound: number
    upper_bound: number
    interval_label?: string
    relative_spread_pct: number
    uplift_vs_avg_pct: number
    demand_level: string
  }>
  cuisine_breakdown: Array<{ cuisine: string; orders: number; share_pct: number }>
  restaurant_demand: Array<{
    restaurant_name: string
    orders: number
    group_orders: number
    group_share_pct: number
    avg_order_value: number
  }>
  daily_trend: Array<{
    date: string
    full_date: string
    total_orders: number
    group_orders: number
    individual_orders: number
    avg_order_value: number
  }>
  restaurant_insights: Array<{
    type: string
    title: string
    message: string
    metric: string
    explanation?: string
  }>
}
