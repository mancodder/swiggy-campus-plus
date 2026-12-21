import React, { useEffect, useState, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  X,
  Plus,
  Minus,
  Users,
  Clock,
  ShieldCheck,
  Flame,
  Dumbbell,
  Star,
  CheckCircle2,
  MapPin,
  Sparkles,
  ShoppingBag,
  Receipt,
} from 'lucide-react'
import { api } from '../api/client'
import { CampusDropDetail, CheckoutSummary, SelectedItem } from '../types'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { useToast } from '../context/ToastContext'
import { FoodImage } from './FoodImage'
import { DemoNotice } from './DemoNotice'

function formatTimer(sec: number) {
  const s = Math.max(0, sec)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export const JoinDropDrawer: React.FC = () => {
  const { activeDropId, closeDropDrawer, bumpDataVersion } = useApp()
  const { user } = useAuth()
  const { notify } = useToast()

  const [detail, setDetail] = useState<CampusDropDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'menu' | 'participants' | 'checkout'>('menu')
  const [cart, setCart] = useState<Record<number, SelectedItem>>({})
  const [savingCart, setSavingCart] = useState(false)
  const [checkoutSummary, setCheckoutSummary] = useState<CheckoutSummary | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)
  const [confirmedOrderId, setConfirmedOrderId] = useState<number | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  const loadDetail = useCallback(async () => {
    if (!activeDropId || !user) return
    setLoading(true)
    setConfirmedOrderId(null)
    setCheckoutSummary(null)
    try {
      const d = await api.getDropDetail(activeDropId, user.id)
      setDetail(d)
      setSecondsLeft(d.seconds_remaining)
      const map: Record<number, SelectedItem> = {}
      for (const si of d.user_selected_items || []) {
        map[si.food_item_id] = { ...si }
      }
      setCart(map)
    } catch (err: any) {
      notify('Failed to load Campus Drop', err?.message || 'Please try again.', 'error')
      closeDropDrawer()
    } finally {
      setLoading(false)
    }
  }, [activeDropId, user, notify, closeDropDrawer])

  useEffect(() => {
    if (activeDropId) {
      setTab('menu')
      loadDetail()
    } else {
      setDetail(null)
    }
  }, [activeDropId, loadDetail])

  useEffect(() => {
    if (!activeDropId) return
    const id = setInterval(() => setSecondsLeft((p) => (p > 0 ? p - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [activeDropId])

  const updateQty = (item: {
    id: number
    name: string
    price: number
    is_veg: boolean
    image_url: string
  }, delta: number) => {
    setCart((prev) => {
      const next = { ...prev }
      const existing = next[item.id]
      const newQty = (existing?.qty || 0) + delta
      if (newQty <= 0) {
        delete next[item.id]
      } else {
        next[item.id] = {
          food_item_id: item.id,
          name: item.name,
          price: item.price,
          qty: newQty,
          is_veg: item.is_veg,
          image_url: item.image_url,
        }
      }
      return next
    })
  }

  const cartItems = Object.values(cart)
  const cartTotal = cartItems.reduce((sum, i) => sum + i.price * i.qty, 0)
  const cartQty = cartItems.reduce((sum, i) => sum + i.qty, 0)

  const handleSaveCartAndProceed = async (openCheckout = false) => {
    if (!detail || !user) return
    if (cartItems.length === 0) {
      notify('Add at least one item', `Select dishes from ${detail.restaurant_name} to join.`, 'warning')
      return
    }
    setSavingCart(true)
    try {
      const updated = await api.joinDrop(detail.id, user.id, cartItems)
      setDetail(updated)
      setSecondsLeft(updated.seconds_remaining)
      bumpDataVersion()
      notify(
        detail.user_joined ? 'Group cart updated' : 'Joined Campus Drop!',
        `${updated.current_participants}/${updated.target_participants} students in ${updated.restaurant_name} drop.`
      )
      if (openCheckout) {
        const preview = await api.previewCheckout(detail.id, user.id)
        setCheckoutSummary(preview)
        setTab('checkout')
      }
    } catch (err: any) {
      notify('Could not update drop cart', err?.message || 'Error saving cart.', 'error')
    } finally {
      setSavingCart(false)
    }
  }

  const handleConfirmCheckout = async () => {
    if (!detail || !user) return
    setCheckingOut(true)
    try {
      const order = await api.checkoutDrop(detail.id, user.id, true)
      setConfirmedOrderId(order.id)
      bumpDataVersion()
      const refreshed = await api.getDropDetail(detail.id, user.id)
      setDetail(refreshed)
      notify(
        'Demo order simulated!',
        `Saved est. ₹${Math.round(order.estimated_savings)} — Smart Savings & Campus Pulse updated.`
      )
    } catch (err: any) {
      notify('Checkout failed', err?.message || 'Please try again.', 'error')
    } finally {
      setCheckingOut(false)
    }
  }

  const progress = detail
    ? Math.min(100, Math.round((detail.current_participants / Math.max(1, detail.target_participants)) * 100))
    : 0
  const isExpired = detail ? (detail.status === 'expired' || secondsLeft <= 0) : false

  return (
    <AnimatePresence>
      {activeDropId !== null && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDropDrawer}
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative z-10 w-full max-w-xl bg-canvas h-full shadow-2xl flex flex-col border-l border-borderSoft"
          >
            {loading || !detail ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3 text-muted">
                <div className="h-8 w-8 rounded-full border-2 border-swiggy-500 border-t-transparent animate-spin" />
                <p className="text-sm font-medium">Loading Campus Drop & menu…</p>
              </div>
            ) : (
              <>
                {/* Top Hero Header */}
                <div className="relative h-40 shrink-0 overflow-hidden">
                  <FoodImage
                    src={detail.restaurant_image}
                    alt={detail.restaurant_name}
                    category={detail.restaurant_cuisine}
                    className="h-full w-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20" />
                  <button
                    onClick={closeDropDrawer}
                    className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full bg-white/90 hover:bg-white text-ink flex items-center justify-center shadow"
                    aria-label="Close drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <div className="absolute top-3.5 left-4 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-ink tabular-nums">
                      <Clock className="h-3 w-3 text-swiggy-500" />
                      {formatTimer(secondsLeft)}
                    </span>
                    {detail.compatibility && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-charcoal/90 px-2.5 py-1 text-[11px] font-semibold text-white">
                        <Sparkles className="h-3 w-3 text-swiggy-400" />
                        {detail.compatibility.score}% Match
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4 text-white">
                    <h2 className="text-xl font-bold leading-tight">{detail.restaurant_name}</h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/90 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-swiggy-400" />
                        {detail.pickup_location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {detail.restaurant_rating.toFixed(1)}
                      </span>
                      <span className="text-swiggy-200 font-semibold">{detail.group_name}</span>
                    </div>
                  </div>
                </div>

                {/* Group Progress Bar Strip */}
                <div className="bg-white border-b border-borderSoft px-5 py-3.5 shrink-0">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-charcoal flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-swiggy-500" />
                      <span className="tabular-nums">{detail.current_participants}</span> / {detail.target_participants} students joined
                      <span className="text-savings-600 font-semibold">· {detail.savings_info.current_tier}</span>
                    </span>
                    <span className="text-savings-700 font-bold tabular-nums">
                      Est. save ₹{Math.round(detail.savings_info.estimated_per_student_savings)}*
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-swiggy-400 to-swiggy-500"
                    />
                  </div>
                  {detail.savings_info.next_tier_name && detail.savings_info.participants_needed > 0 && (
                    <p className="text-[11px] text-muted mt-1.5">
                      {detail.savings_info.participants_needed} more student{detail.savings_info.participants_needed === 1 ? '' : 's'} to unlock{' '}
                      <strong className="text-charcoal">{detail.savings_info.next_tier_name}</strong>{' '}
                      (est. ~₹{Math.round(detail.savings_info.next_tier_savings || 0)} illustrative savings).
                    </p>
                  )}
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1 px-5 pt-3 bg-canvas border-b border-borderSoft shrink-0">
                  {[
                    { id: 'menu', label: `Menu (${detail.menu_items.length})`, icon: ShoppingBag },
                    { id: 'participants', label: `Squad (${detail.participants.length})`, icon: Users },
                    { id: 'checkout', label: 'Checkout Sim', icon: Receipt },
                  ].map((t) => {
                    const Icon = t.icon
                    const active = tab === t.id
                    return (
                      <button
                        key={t.id}
                        onClick={async () => {
                          if (t.id === 'checkout') {
                            if (cartItems.length === 0) {
                              notify('Cart empty', 'Add an item from the menu first.', 'warning')
                              return
                            }
                            await handleSaveCartAndProceed(true)
                            return
                          }
                          setTab(t.id as any)
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                          active
                            ? 'border-swiggy-500 text-swiggy-600'
                            : 'border-transparent text-muted hover:text-charcoal'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {t.label}
                      </button>
                    )
                  })}
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                  {tab === 'menu' && (
                    <>
                      <DemoNotice
                        label={`Individual orders remain separate inside this drop. Single-restaurant rule: only items from ${detail.restaurant_name} are allowed.`}
                      />
                      {detail.menu_items.map((item) => {
                        const qty = cart[item.id]?.qty || 0
                        return (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl border border-borderSoft p-3.5 flex gap-3.5 hover:border-swiggy-200 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-1">
                                <span
                                  className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${
                                    item.is_veg ? 'border-savings-600' : 'border-red-600'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      item.is_veg ? 'bg-savings-600' : 'bg-red-600'
                                    }`}
                                  />
                                </span>
                                {item.is_spicy && (
                                  <span className="pill !px-1.5 !py-0.5 bg-red-50 text-red-600 text-[10px]">
                                    <Flame className="h-2.5 w-2.5" /> Spicy
                                  </span>
                                )}
                                {item.is_high_protein && (
                                  <span className="pill !px-1.5 !py-0.5 bg-savings-50 text-savings-700 text-[10px]">
                                    <Dumbbell className="h-2.5 w-2.5" /> {item.protein_g}g P
                                  </span>
                                )}
                              </div>
                              <h4 className="font-bold text-sm text-ink">{item.name}</h4>
                              <p className="text-xs text-muted mt-0.5 line-clamp-2 leading-relaxed">
                                {item.description}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="font-bold text-sm text-ink tabular-nums">₹{Math.round(item.price)}</span>
                                {item.original_price && (
                                  <span className="text-xs text-stone-400 line-through tabular-nums">
                                    ₹{Math.round(item.original_price)}
                                  </span>
                                )}
                                <span className="text-[11px] text-muted">· {item.calories} kcal</span>
                              </div>
                            </div>

                            <div className="relative w-24 shrink-0 flex flex-col items-center">
                              <FoodImage
                                src={item.image_url}
                                alt={item.name}
                                category={item.category}
                                className="h-20 w-24 rounded-xl"
                              />
                              <div className="-mt-3.5 relative z-10">
                                {qty === 0 ? (
                                  <button
                                    onClick={() => updateQty(item, 1)}
                                    className="rounded-lg bg-white border border-savings-500 text-savings-600 hover:bg-savings-50 px-4 py-1 text-xs font-extrabold shadow-sm"
                                  >
                                    ADD
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center rounded-lg bg-savings-500 text-white shadow-sm overflow-hidden">
                                    <button
                                      onClick={() => updateQty(item, -1)}
                                      className="px-2 py-1 hover:bg-savings-600"
                                      aria-label="Decrease quantity"
                                    >
                                      <Minus className="h-3 w-3" />
                                    </button>
                                    <span className="px-2 text-xs font-bold tabular-nums">{qty}</span>
                                    <button
                                      onClick={() => updateQty(item, 1)}
                                      className="px-2 py-1 hover:bg-savings-600"
                                      aria-label="Increase quantity"
                                    >
                                      <Plus className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </>
                  )}

                  {tab === 'participants' && (
                    <div className="space-y-2.5">
                      <p className="text-xs text-muted px-0.5">
                        Each student’s individual order is preserved separately inside this Campus Drop.
                      </p>
                      {detail.participants.map((p) => (
                        <div
                          key={p.id}
                          className="bg-white rounded-2xl border border-borderSoft p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="h-9 w-9 rounded-full bg-swiggy-50 border border-swiggy-100 text-swiggy-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {p.avatar_initials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-sm font-bold text-ink truncate">
                                  {p.user_name} {p.user_id === user?.id && <span className="text-swiggy-600">(You)</span>}
                                </p>
                                {p.checked_out && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-savings-500 shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-muted truncate">
                                {p.user_location} · {(p.selected_items || []).map((i) => `${i.qty}× ${i.name}`).join(', ') || 'Selecting items…'}
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-bold text-charcoal tabular-nums shrink-0">
                            ₹{Math.round(p.order_total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {tab === 'checkout' && (
                    <div className="space-y-4">
                      {confirmedOrderId ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="bg-white rounded-2xl border border-savings-200 p-6 text-center space-y-3"
                        >
                          <div className="mx-auto h-14 w-14 rounded-full bg-savings-50 flex items-center justify-center">
                            <CheckCircle2 className="h-8 w-8 text-savings-500" />
                          </div>
                          <h3 className="text-lg font-bold text-ink">Demo Checkout Complete!</h3>
                          <p className="text-xs text-muted leading-relaxed">
                            Simulated Order <strong className="text-charcoal">#{confirmedOrderId}</strong> has been persisted.
                            No real payment was processed. Your Smart Savings dashboard and Campus Pulse analytics now reflect this activity.
                          </p>
                          <div className="flex items-center justify-center gap-2 pt-2">
                            <button onClick={closeDropDrawer} className="btn-primary">
                              Done
                            </button>
                          </div>
                        </motion.div>
                      ) : checkoutSummary ? (
                        <>
                          <div className="bg-white rounded-2xl border border-borderSoft p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="font-bold text-sm text-ink">Your Individual Order</h3>
                              <span className="pill bg-swiggy-50 text-swiggy-700">{checkoutSummary.discount_tier}</span>
                            </div>
                            <div className="divide-y divide-borderSoft">
                              {checkoutSummary.items.map((item) => (
                                <div key={item.food_item_id} className="py-2 flex items-center justify-between text-xs">
                                  <span className="text-charcoal font-medium">
                                    {item.qty} × {item.name}
                                  </span>
                                  <span className="font-semibold tabular-nums">
                                    ₹{(item.price * item.qty).toFixed(0)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="bg-white rounded-2xl border border-borderSoft p-4 space-y-2.5 text-sm">
                            <h3 className="font-bold text-sm text-ink mb-2">Bill Simulation</h3>
                            <div className="flex justify-between text-muted text-xs">
                              <span>Individual food subtotal</span>
                              <span className="tabular-nums text-charcoal font-medium">₹{checkoutSummary.subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-muted text-xs">
                              <span>Shared delivery assumption (split)</span>
                              <span className="tabular-nums text-charcoal font-medium">
                                <span className="line-through text-stone-400 mr-1.5">₹{checkoutSummary.individual_delivery_fee.toFixed(0)}</span>
                                ₹{checkoutSummary.delivery_share.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-muted text-xs">
                              <span>Platform fee (demo assumption)</span>
                              <span className="tabular-nums text-charcoal font-medium">₹{checkoutSummary.platform_fee.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-savings-700 text-xs font-semibold">
                              <span>Proposed group incentive (illustrative)</span>
                              <span className="tabular-nums">−₹{checkoutSummary.proposed_group_incentive.toFixed(2)}</span>
                            </div>
                            <div className="pt-2.5 border-t border-borderSoft flex justify-between font-bold text-base text-ink">
                              <span>Estimated Final Amount</span>
                              <span className="tabular-nums">₹{checkoutSummary.estimated_final_amount.toFixed(2)}</span>
                            </div>
                            <div className="rounded-xl bg-savings-50 border border-savings-100 px-3 py-2 flex items-center justify-between text-xs text-savings-700 font-semibold">
                              <span>Est. savings vs solo order (₹{checkoutSummary.individual_comparison_total.toFixed(0)})</span>
                              <span className="tabular-nums">₹{checkoutSummary.potential_savings.toFixed(2)}</span>
                            </div>
                          </div>

                          <DemoNotice label={checkoutSummary.disclaimer} />

                          <div className="flex items-start gap-2 rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs text-charcoal">
                            <ShieldCheck className="h-4 w-4 text-savings-600 shrink-0 mt-0.5" />
                            <span>
                              No real payment or Swiggy order will be placed. Clicking confirm simulates your demo checkout inside Swiggy Campus+.
                            </span>
                          </div>

                          <button
                            onClick={handleConfirmCheckout}
                            disabled={checkingOut}
                            className="btn-savings w-full !py-3"
                          >
                            {checkingOut ? 'Simulating Checkout…' : `Confirm Demo Checkout · ₹${checkoutSummary.estimated_final_amount.toFixed(0)}`}
                          </button>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Sticky Bottom Bar */}
                {tab !== 'checkout' && (
                  <div className="bg-white border-t border-borderSoft px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
                    <div>
                      <p className="text-[11px] text-muted font-medium">
                        {cartQty} item{cartQty === 1 ? '' : 's'} in your group cart
                      </p>
                      <p className="text-base font-extrabold text-ink tabular-nums">
                        ₹{Math.round(cartTotal)}
                        <span className="text-[11px] font-medium text-savings-600 ml-1.5">
                          (est. −₹{Math.round(detail.savings_info.estimated_per_student_savings)}*)
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSaveCartAndProceed(false)}
                        disabled={savingCart || cartItems.length === 0 || isExpired}
                        className="btn-secondary !py-2.5 !px-3.5 !text-xs"
                      >
                        {savingCart ? 'Saving…' : 'Save Cart'}
                      </button>
                      <button
                        onClick={() => handleSaveCartAndProceed(true)}
                        disabled={savingCart || cartItems.length === 0 || isExpired}
                        className="btn-primary !py-2.5 !px-4 !text-xs"
                      >
                        {isExpired ? 'Drop Expired' : 'Review & Checkout'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
