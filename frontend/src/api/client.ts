import {
  AiChatResponse,
  CampusDrop,
  CampusDropDetail,
  ChatMessage,
  CheckoutSummary,
  DashboardData,
  McpStatus,
  McpTool,
  OrderRecord,
  PulseAnalytics,
  Restaurant,
  RestaurantDetail,
  SavingsCalculatorResult,
  SavingsDashboard,
  SelectedItem,
  User,
} from '../types'

const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
    } catch {
      // ignore
    }
    throw new Error(detail)
  }
  return res.json()
}

export const api = {
  // Auth & Profile
  listDemoUsers: () => request<User[]>('/api/auth/demo-users'),
  demoLogin: (payload: Partial<User> & { email: string }) =>
    request<User>('/api/auth/demo-login', { method: 'POST', body: JSON.stringify(payload) }),
  getProfile: (userId: number) => request<User>(`/api/auth/profile/${userId}`),
  updateProfile: (userId: number, payload: Partial<User>) =>
    request<User>(`/api/auth/profile/${userId}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Dashboard
  getDashboard: (userId: number) => request<DashboardData>(`/api/dashboard?user_id=${userId}`),

  // Restaurants
  listRestaurants: (params?: { q?: string; cuisine?: string; vegOnly?: boolean }) => {
    const sp = new URLSearchParams()
    if (params?.q) sp.set('q', params.q)
    if (params?.cuisine) sp.set('cuisine', params.cuisine)
    if (params?.vegOnly) sp.set('veg_only', 'true')
    const qs = sp.toString()
    return request<Restaurant[]>(`/api/restaurants${qs ? `?${qs}` : ''}`)
  },
  getRestaurant: (id: number) => request<RestaurantDetail>(`/api/restaurants/${id}`),

  // Campus Drops
  listDrops: (userId: number, cuisine?: string, sort?: string) => {
    const sp = new URLSearchParams({ user_id: String(userId) })
    if (cuisine && cuisine !== 'All') sp.set('cuisine', cuisine)
    if (sort) sp.set('sort', sort)
    return request<CampusDrop[]>(`/api/drops?${sp.toString()}`)
  },
  getDropDetail: (dropId: number, userId: number) =>
    request<CampusDropDetail>(`/api/drops/${dropId}?user_id=${userId}`),
  createDrop: (payload: {
    restaurant_id: number
    pickup_location: string
    ordering_window: string
    duration_minutes: number
    target_participants: number
    group_name?: string
    creator_id: number
  }) => request<CampusDropDetail>('/api/drops', { method: 'POST', body: JSON.stringify(payload) }),
  joinDrop: (dropId: number, userId: number, selected_items: SelectedItem[]) =>
    request<CampusDropDetail>(`/api/drops/${dropId}/join`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, selected_items }),
    }),
  previewCheckout: (dropId: number, userId: number) =>
    request<CheckoutSummary>(`/api/drops/${dropId}/checkout-preview?user_id=${userId}`),
  checkoutDrop: (dropId: number, userId: number, confirmed: boolean) =>
    request<OrderRecord>(`/api/drops/${dropId}/checkout`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, confirmed }),
    }),
  quickOrder: (userId: number, restaurantId: number, items: SelectedItem[]) =>
    request<OrderRecord>('/api/drops/quick-order', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, restaurant_id: restaurantId, items, confirmed: true }),
    }),

  // Crave AI
  getCraveAiMeta: () =>
    request<{
      active_provider: string
      provider_label: string
      is_llm_live: boolean
      quick_prompts: string[]
    }>('/api/crave-ai/meta'),
  getChatHistory: (userId: number) => request<ChatMessage[]>(`/api/crave-ai/history?user_id=${userId}`),
  clearChatHistory: (userId: number) =>
    request<{ ok: boolean }>(`/api/crave-ai/history?user_id=${userId}`, { method: 'DELETE' }),
  sendCraveAiMessage: (userId: number, message: string) =>
    request<AiChatResponse>('/api/crave-ai/chat', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, message }),
    }),

  // Smart Savings
  getSavings: (userId: number) => request<SavingsDashboard>(`/api/savings?user_id=${userId}`),
  calculateSavings: (payload: {
    individual_delivery_cost: number
    shared_delivery_cost: number
    participants: number
    orders_per_week: number
    avg_order_value: number
    illustrative_group_discount_pct: number
  }) =>
    request<SavingsCalculatorResult>('/api/savings/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Campus Pulse
  getPulse: (horizon: 'next_day' | 'weekend' = 'next_day') =>
    request<PulseAnalytics>(`/api/pulse?horizon=${horizon}`),

  // AI / ML Intelligence Layer & Decision Engine
  getIntelligence: (userId: number) =>
    request<any>(`/api/intelligence?user_id=${userId}`),
  launchRecommendedPool: (payload: {
    restaurant_id: number
    pickup_location: string
    ordering_window: string
    target_participants: number
    creator_id: number
    group_name?: string
  }) =>
    request<{ ok: boolean; drop_id: number; group_name: string; restaurant_name: string; pickup_location: string }>(
      '/api/intelligence/launch-recommended-pool',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Swiggy Food MCP
  getMcpStatus: () => request<McpStatus>('/api/mcp/status'),
  getMcpTools: () =>
    request<{ source: string; endpoint: string; note?: string; tools: McpTool[] }>('/api/mcp/tools'),
  probeMcp: () => request<{ probe: any; metadata: any; status: McpStatus }>('/api/mcp/probe', { method: 'POST' }),
  toggleMcpDemo: (enabled: boolean) =>
    request<McpStatus>(`/api/mcp/demo-mode?enabled=${enabled}`, { method: 'POST' }),
  initMcpOAuth: () => request<any>('/api/mcp/oauth/init', { method: 'POST' }),
  disconnectMcp: () => request<McpStatus>('/api/mcp/disconnect', { method: 'POST' }),
  invokeMcpTool: (tool_name: string, arguments_: Record<string, any>, confirm_mutating = false) =>
    request<any>('/api/mcp/invoke', {
      method: 'POST',
      body: JSON.stringify({ tool_name, arguments: arguments_, confirm_mutating }),
    }),
}
