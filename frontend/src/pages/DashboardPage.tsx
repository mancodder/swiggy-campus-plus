import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Users,
  PiggyBank,
  Flame,
  Sparkles,
  ArrowRight,
  Star,
  Clock,
  TrendingUp,
  Plus,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react'
import { api } from '../api/client'
import { DashboardData } from '../types'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { useToast } from '../context/ToastContext'
import { DropCard } from '../components/DropCard'
import { FoodImage } from '../components/FoodImage'
import { DemoNotice } from '../components/DemoNotice'

export const DashboardPage: React.FC = () => {
  const { user } = useAuth()
  const { openDropDrawer, dataVersion, bumpDataVersion } = useApp()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let mounted = true
    setLoading(true)
    api.getDashboard(user.id)
      .then((res) => {
        if (mounted) setData(res)
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [user, dataVersion])

  const handleAddRecommendation = async (item: any) => {
    if (item.active_drop_id) {
      openDropDrawer(item.active_drop_id)
      notify(`Opening ${item.restaurant_name} Drop`, `Select "${item.name}" inside the group cart for illustrative savings.`, 'info')
      return
    }
    if (!user) return
    try {
      const order = await api.quickOrder(user.id, item.restaurant_id, [
        { food_item_id: item.id, name: item.name, price: item.price, qty: 1, is_veg: item.is_veg },
      ])
      bumpDataVersion()
      notify('Demo solo order added', `Simulated Order #${order.id} for ${item.name} recorded.`)
    } catch (err: any) {
      notify('Could not add item', err?.message, 'error')
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-3xl bg-stone-200/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-stone-200/70" />
          ))}
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      </div>
    )
  }

  const kpis = data?.kpis

  return (
    <div className="space-y-7">
      {/* Hero Greeting Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-charcoal text-white p-6 md:p-8 shadow-cardHover"
      >
        <div className="absolute -right-12 -top-12 h-60 w-60 rounded-full bg-swiggy-500/25 blur-3xl pointer-events-none" />
        <div className="absolute right-24 bottom-0 h-32 w-32 rounded-full bg-savings-500/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill bg-swiggy-500 text-white">Proposed Concept · Demo Data</span>
              <span className="pill bg-white/10 text-white/90 border border-white/15">
                {data?.campus || 'Bennett University, Greater Noida'}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">
              Hey {user?.name?.split(' ')[0] || 'Student'}, hungry at {user?.location || 'campus'}?
            </h1>
            <p className="text-sm md:text-[15px] text-white/80 leading-relaxed max-w-xl">
              Join a nearby Campus Drop to split delivery costs with hostel mates, or ask{' '}
              <strong className="text-swiggy-300">Crave AI</strong> to discover filling meals under your budget.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button onClick={() => navigate('/campus-drops')} className="btn-primary shadow-orangeGlow">
                <Users className="h-4 w-4" />
                Explore Campus Drops
              </button>
              <button
                onClick={() => navigate('/crave-ai')}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-all"
              >
                <Sparkles className="h-4 w-4 text-swiggy-300" />
                Ask Crave AI
              </button>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-4 min-w-[230px] shrink-0">
            <p className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">
              Monthly Demo Savings
            </p>
            <p className="text-3xl font-extrabold text-white mt-1 tabular-nums">
              ₹{kpis?.total_monthly_savings || 0}
            </p>
            <p className="text-xs text-emerald-300 font-semibold mt-1 flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" />
              Across {kpis?.group_orders_count || 0} simulated group orders
            </p>
            <Link
              to="/savings"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-swiggy-300 hover:text-swiggy-200"
            >
              View savings breakdown <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* KPI Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            Live Campus Overview (Simulated Demo Figures)
          </h2>
          <DemoNotice compact label="Demo Data" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Active Campus Drops',
              value: String(kpis?.active_campus_drops ?? 8).padStart(2, '0'),
              sub: 'Open right now (demo)',
              icon: Users,
              tone: 'bg-swiggy-50 text-swiggy-600',
            },
            {
              label: 'Students Participating',
              value: String(kpis?.students_participating ?? 0),
              sub: 'Active drop slots (DB count)',
              icon: Flame,
              tone: 'bg-orange-50 text-orange-600',
            },
            {
              label: 'Potential Savings',
              value: `₹${Math.round(kpis?.potential_savings ?? 0)}`,
              sub: 'Illustrative est. / group order*',
              icon: PiggyBank,
              tone: 'bg-savings-50 text-savings-600',
            },
            {
              label: 'Popular Cuisine',
              value: kpis?.popular_cuisine || 'North Indian',
              sub: 'Top campus request today',
              icon: UtensilsCrossed,
              tone: 'bg-stone-100 text-charcoal',
            },
          ].map((card) => {
            const Icon = card.icon
            return (
              <div key={card.label} className="card p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted">{card.label}</span>
                  <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${card.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-ink tracking-tight tabular-nums">
                    {card.value}
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">{card.sub}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Active Campus Drops */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink tracking-tight">Current Campus Drops</h2>
            <p className="text-xs text-muted mt-0.5">
              Proposed group-order drops near your hostel block — join before the timer hits zero
            </p>
          </div>
          <Link to="/campus-drops" className="text-sm font-bold text-swiggy-600 hover:text-swiggy-700 inline-flex items-center gap-1">
            See all ({kpis?.active_campus_drops ?? 8}) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(data?.featured_drops || []).map((drop) => (
            <DropCard key={drop.id} drop={drop} onJoin={openDropDrawer} compact />
          ))}
        </div>
      </section>

      {/* Student Deals Strip */}
      <section className="grid md:grid-cols-3 gap-4">
        {(data?.student_deals || []).map((deal) => (
          <Link
            key={deal.id}
            to={deal.action_route}
            className="card-hover p-5 flex items-start justify-between gap-3 group"
          >
            <div className="space-y-1.5">
              <span className="pill bg-swiggy-50 text-swiggy-700 text-[10px]">{deal.tag}</span>
              <h3 className="font-bold text-base text-ink group-hover:text-swiggy-600 transition-colors">
                {deal.title}
              </h3>
              <p className="text-xs text-muted leading-relaxed">{deal.subtitle}</p>
            </div>
            <span className="pill bg-savings-50 text-savings-700 border border-savings-100 shrink-0 whitespace-nowrap">
              {deal.badge}
            </span>
          </Link>
        ))}
      </section>

      {/* AI Food Recommendations */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-swiggy-500" />
              AI Food Recommendations
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Ranked for your ₹{Math.round(user?.max_order_budget || 220)} meal budget & preferences (Demo catalog)
            </p>
          </div>
          <Link to="/crave-ai" className="text-sm font-bold text-swiggy-600 hover:text-swiggy-700 inline-flex items-center gap-1">
            Chat with Crave AI <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.ai_recommendations || []).map((item) => (
            <div key={item.id} className="card-hover overflow-hidden flex flex-col">
              <div className="relative h-40">
                <FoodImage
                  src={item.image_url}
                  alt={item.name}
                  category={item.category}
                  className="h-full w-full"
                />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md bg-white/95 border ${
                      item.is_veg ? 'border-savings-600' : 'border-red-600'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${item.is_veg ? 'bg-savings-600' : 'bg-red-600'}`}
                    />
                  </span>
                  {item.is_spicy && (
                    <span className="pill bg-white/95 text-red-600 !py-0.5 !px-2 text-[10px]">
                      Spicy
                    </span>
                  )}
                </div>
                {item.active_drop_id && (
                  <span className="absolute bottom-2.5 left-2.5 pill bg-savings-500 text-white text-[10px]">
                    Active Drop Available
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col flex-1 gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-swiggy-600 truncate">{item.restaurant_name}</p>
                    <h3 className="font-bold text-sm text-ink leading-snug line-clamp-1">{item.name}</h3>
                  </div>
                  <span className="inline-flex items-center gap-0.5 rounded-lg bg-savings-50 text-savings-700 px-1.5 py-0.5 text-xs font-bold shrink-0">
                    <Star className="h-3 w-3 fill-savings-600" />
                    {item.rating.toFixed(1)}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {item.prep_time_mins} mins
                  </span>
                  <span>·</span>
                  <span>{item.category}</span>
                </div>

                <div className="mt-auto pt-2 flex items-center justify-between border-t border-borderSoft">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base font-extrabold text-ink tabular-nums">₹{Math.round(item.price)}</span>
                    {item.original_price && (
                      <span className="text-xs text-stone-400 line-through tabular-nums">
                        ₹{Math.round(item.original_price)}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleAddRecommendation(item)}
                    className="btn-primary !py-1.5 !px-3 !text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {item.active_drop_id ? 'Add via Drop' : 'Add'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Restaurants + Recent Orders */}
      <section className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-ink tracking-tight">Popular Campus Restaurants</h2>
            <span className="text-[11px] font-semibold text-muted">Simulated demo catalog</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3.5">
            {(data?.popular_restaurants || []).slice(0, 6).map((rest) => (
              <div
                key={rest.id}
                onClick={() => rest.active_drop_id ? openDropDrawer(rest.active_drop_id) : navigate('/campus-drops')}
                className="card-hover p-3 flex items-center gap-3 cursor-pointer"
              >
                <FoodImage
                  src={rest.image_url}
                  alt={rest.name}
                  category={rest.cuisine}
                  className="h-20 w-20 rounded-xl shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-ink truncate">{rest.name}</h3>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-savings-700 shrink-0">
                      <Star className="h-3 w-3 fill-savings-600" />
                      {rest.rating}
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate">
                    {rest.cuisine} · ₹{Math.round(rest.avg_price_for_one)} for one
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted">{rest.delivery_time_mins} mins</span>
                    {rest.active_drop_id && (
                      <span className="pill bg-swiggy-50 text-swiggy-700 !py-0.5 !px-2 text-[10px]">
                        Join Drop
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-ink tracking-tight">Recent Orders</h2>
            <Link to="/savings" className="text-xs font-bold text-swiggy-600 hover:underline">
              History
            </Link>
          </div>
          <div className="card divide-y divide-borderSoft overflow-hidden">
            {(data?.recent_orders || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                No demo orders yet. Join a Campus Drop to test checkout!
              </div>
            ) : (
              (data?.recent_orders || []).map((o) => (
                <div key={o.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-stone-100 text-charcoal flex items-center justify-center shrink-0 mt-0.5">
                      <ShoppingBag className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink truncate">{o.restaurant_name}</p>
                      <p className="text-[11px] text-muted truncate">
                        {(o.items || []).map((i: any) => `${i.qty}× ${i.name}`).join(', ')}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {o.is_group_order ? (
                          <span className="pill bg-savings-50 text-savings-700 !py-0.5 !px-1.5 text-[10px]">
                            Campus Drop · −₹{Math.round(o.estimated_savings)}*
                          </span>
                        ) : (
                          <span className="pill bg-stone-100 text-muted !py-0.5 !px-1.5 text-[10px]">
                            Solo Order
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="font-bold text-sm text-ink tabular-nums shrink-0">
                    ₹{Math.round(o.total)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <DemoNotice label="All metrics, restaurant availability, Campus Drops, and group savings shown above are illustrative prototype demonstration data for Swiggy Food for Thought 2.0." />
    </div>
  )
}
