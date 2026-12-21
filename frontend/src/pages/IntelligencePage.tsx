import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts'
import {
  BrainCircuit,
  Database,
  Plug,
  MapPin,
  ArrowDown,
  Sparkles,
  Users,
  Truck,
  Percent,
  Target,
  TrendingUp,
  Store,
  BarChart3,
  Rocket,
  CheckCircle2,
  Layers,
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { useToast } from '../context/ToastContext'
import { DemoNotice } from '../components/DemoNotice'

type ModuleKey =
  | 'demand_forecasting'
  | 'order_clustering'
  | 'recommendations'
  | 'delivery_optimization'
  | 'incentive_optimization'
  | 'student_segmentation'

const MODULE_ORDER: Array<{ key: ModuleKey; icon: any; warm?: boolean }> = [
  { key: 'demand_forecasting', icon: TrendingUp, warm: true },
  { key: 'order_clustering', icon: Layers, warm: true },
  { key: 'recommendations', icon: Sparkles, warm: false },
  { key: 'delivery_optimization', icon: Truck, warm: true },
  { key: 'incentive_optimization', icon: Percent, warm: false },
  { key: 'student_segmentation', icon: Target, warm: false },
]

export const IntelligencePage: React.FC = () => {
  const { user } = useAuth()
  const { dataVersion, bumpDataVersion, openDropDrawer, setPanelOpen } = useApp()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<ModuleKey>('order_clustering')
  const [launchingId, setLaunchingId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    setLoading(true)
    api.getIntelligence(user.id)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user, dataVersion])

  const handleLaunchPool = async (pool: any) => {
    if (!user) return
    setLaunchingId(pool.id)
    try {
      const res = await api.launchRecommendedPool({
        restaurant_id: pool.restaurant_id,
        pickup_location: pool.pickup_location,
        ordering_window: pool.ordering_window,
        target_participants: pool.target_participants,
        creator_id: user.id,
        group_name: `AI Drop · ${pool.restaurant_name}`,
      })
      bumpDataVersion()
      notify('AI-recommended pool launched!', `${res.group_name} created at ${res.pickup_location}.`)
      openDropDrawer(res.drop_id)
    } catch (err: any) {
      notify('Could not launch pool', err?.message || 'Please try again.', 'error')
    } finally {
      setLaunchingId(null)
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-24 rounded-2xl bg-stone-200/70" />
        <div className="h-96 rounded-3xl bg-stone-200/70" />
      </div>
    )
  }

  const prep = data?.preprocessing
  const modules = data?.modules || {}
  const decision = data?.decision_engine
  const outputs = data?.outputs
  const activeMod = modules[selected]

  return (
    <div className="space-y-7 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="pill bg-charcoal text-white">
              <BrainCircuit className="h-3 w-3 text-swiggy-400" />
              Live Architecture Pipeline
            </span>
            <span className="pill bg-swiggy-50 text-swiggy-700 border border-swiggy-200">
              Simulated Demonstration Data
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-ink tracking-tight">
            AI / ML Intelligence Layer
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">
            Interactive end-to-end view of how Swiggy Campus+ transforms student, Swiggy MCP, and campus signals into pool creation, matching, and viable pricing decisions.
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Records Processed</p>
          <p className="text-2xl font-extrabold text-ink tabular-nums">
            {prep?.total_records_ingested?.toLocaleString() || '—'}
            <span className="text-xs font-semibold text-savings-600 ml-1.5">
              {prep?.validation_pass_rate_pct || 100}% valid
            </span>
          </p>
        </div>
      </div>

      {/* INTERACTIVE ARCHITECTURE DIAGRAM (mirrors reference schematic) */}
      <section className="card p-5 md:p-8 space-y-0">
        {/* ROW 1: 3 INPUTS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 max-w-4xl mx-auto">
          <div className="rounded-2xl border-2 border-swiggy-200 bg-swiggy-50/40 px-4 py-3.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-swiggy-700 font-bold text-sm">
              <Users className="h-4 w-4" />
              {prep?.inputs?.student_data?.label || 'Student data'}
            </div>
            <p className="text-xs text-muted mt-0.5">{prep?.inputs?.student_data?.subtitle}</p>
            <span className="inline-block mt-1.5 text-[10px] font-semibold text-charcoal bg-white border border-borderSoft rounded-full px-2 py-0.5 tabular-nums">
              {prep?.inputs?.student_data?.records || 0} student profiles
            </span>
          </div>

          <button
            onClick={() => setPanelOpen(true)}
            className="rounded-2xl border-2 border-swiggy-200 bg-swiggy-50/40 hover:bg-swiggy-50 px-4 py-3.5 text-center transition-colors"
            title="Inspect Swiggy Food MCP status"
          >
            <div className="flex items-center justify-center gap-1.5 text-swiggy-700 font-bold text-sm">
              <Plug className="h-4 w-4" />
              {prep?.inputs?.swiggy_mcp?.label || 'Swiggy MCP'}
            </div>
            <p className="text-xs text-muted mt-0.5">{prep?.inputs?.swiggy_mcp?.subtitle}</p>
            <span className="inline-block mt-1.5 text-[10px] font-semibold text-charcoal bg-white border border-borderSoft rounded-full px-2 py-0.5">
              {prep?.inputs?.swiggy_mcp?.source} · {prep?.inputs?.swiggy_mcp?.records} items
            </span>
          </button>

          <div className="rounded-2xl border-2 border-swiggy-200 bg-swiggy-50/40 px-4 py-3.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-swiggy-700 font-bold text-sm">
              <MapPin className="h-4 w-4" />
              {prep?.inputs?.campus_data?.label || 'Campus data'}
            </div>
            <p className="text-xs text-muted mt-0.5">{prep?.inputs?.campus_data?.subtitle}</p>
            <span className="inline-block mt-1.5 text-[10px] font-semibold text-charcoal bg-white border border-borderSoft rounded-full px-2 py-0.5 tabular-nums">
              {prep?.inputs?.campus_data?.zones_mapped} zones · {prep?.inputs?.campus_data?.records} rows
            </span>
          </div>
        </div>

        {/* Connector */}
        <div className="flex justify-center py-2.5 text-stone-400">
          <ArrowDown className="h-5 w-5" />
        </div>

        {/* ROW 2: DATA PREPROCESSING */}
        <div className="max-w-2xl mx-auto rounded-2xl bg-[#3D4B5C] text-white px-6 py-4 text-center shadow-sm">
          <div className="flex items-center justify-center gap-2 font-extrabold text-base">
            <Database className="h-4 w-4 text-swiggy-300" />
            Data preprocessing
          </div>
          <p className="text-xs text-white/80 mt-0.5">Feature engineering and validation</p>
          <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
            {(prep?.features_engineered || []).slice(0, 3).map((f: string) => (
              <span key={f} className="text-[10px] bg-white/15 border border-white/20 rounded-full px-2 py-0.5">
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Connector */}
        <div className="flex justify-center py-2.5 text-stone-400">
          <ArrowDown className="h-5 w-5" />
        </div>

        {/* ROW 3: AI / ML INTELLIGENCE LAYER (6 CLICKABLE MODULES) */}
        <div className="rounded-3xl border-2 border-swiggy-200 bg-swiggy-50/45 p-5 md:p-6">
          <p className="text-center text-xs md:text-sm font-extrabold uppercase tracking-[0.14em] text-swiggy-700 mb-4">
            AI / ML Intelligence Layer <span className="font-semibold normal-case tracking-normal text-muted ml-1">(click any module to inspect live output)</span>
          </p>

          <div className="grid sm:grid-cols-2 gap-3.5 max-w-4xl mx-auto">
            {MODULE_ORDER.map(({ key, icon: Icon, warm }) => {
              const mod = modules[key]
              if (!mod) return null
              const isSelected = selected === key
              return (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  className={`text-left rounded-2xl border-2 px-4 py-4 transition-all ${
                    isSelected
                      ? 'border-swiggy-500 ring-4 ring-swiggy-100 bg-white shadow-cardHover'
                      : warm
                      ? 'border-swiggy-200/80 bg-[#FFEEDB]/80 hover:border-swiggy-400'
                      : 'border-swiggy-200/80 bg-white hover:border-swiggy-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-swiggy-500 text-white' : 'bg-swiggy-100 text-swiggy-700'
                      }`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-bold text-sm text-swiggy-700 leading-tight">{mod.title}</h3>
                        <p className="text-xs text-stone-600">{mod.question}</p>
                      </div>
                    </div>
                    <span className="pill bg-white border border-borderSoft text-charcoal text-[10px] shrink-0 tabular-nums">
                      {mod.metric}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-charcoal mt-2.5 pl-10 truncate">
                    {mod.headline}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Connector */}
        <div className="flex justify-center py-2.5 text-stone-400">
          <ArrowDown className="h-5 w-5" />
        </div>

        {/* ROW 4: INTELLIGENT DECISION ENGINE */}
        <div className="max-w-2xl mx-auto rounded-2xl bg-swiggy-500 text-white px-6 py-4 text-center shadow-orangeGlow">
          <h2 className="font-extrabold text-base md:text-lg">Intelligent decision engine</h2>
          <p className="text-xs text-white/90 font-medium mt-0.5">
            Pool creation · Matching · Pricing
          </p>
        </div>

        {/* Connector */}
        <div className="flex justify-center py-2.5 text-stone-400">
          <ArrowDown className="h-5 w-5" />
        </div>

        {/* ROW 5: 3 OUTPUTS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 max-w-4xl mx-auto">
          {[
            { key: 'student_app', icon: Users, data: outputs?.student_app },
            { key: 'restaurant', icon: Store, data: outputs?.restaurant },
            { key: 'analytics', icon: BarChart3, data: outputs?.analytics },
          ].map(({ key, icon: Icon, data: out }) => (
            <Link
              key={key}
              to={out?.route || '/'}
              className="rounded-2xl border border-slate-200 bg-slate-100/80 hover:bg-white hover:border-swiggy-300 px-4 py-3.5 text-center transition-all group"
            >
              <div className="flex items-center justify-center gap-1.5 font-bold text-sm text-[#283546] group-hover:text-swiggy-600">
                <Icon className="h-4 w-4" />
                {out?.title}
              </div>
              <p className="text-[11px] text-muted mt-1 line-clamp-2">{out?.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* SELECTED MODULE DEEP-DIVE */}
      {activeMod && (
        <motion.section
          key={selected}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-5 md:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-borderSoft">
            <div>
              <span className="pill bg-swiggy-50 text-swiggy-700 text-[10px] mb-1">
                {activeMod.model}
              </span>
              <h2 className="text-xl font-extrabold text-ink">{activeMod.title} — {activeMod.question}</h2>
            </div>
            <span className="pill bg-charcoal text-white shrink-0">{activeMod.metric}</span>
          </div>

          {/* 1. ORDER CLUSTERING */}
          {selected === 'order_clustering' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {(activeMod.detail?.clusters || []).map((cl: any) => (
                <div key={cl.cluster_id} className="rounded-2xl border border-borderSoft bg-stone-50/70 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-swiggy-700">
                      Cluster #{cl.cluster_id}
                    </span>
                    <span className={`pill !py-0.5 !px-2 text-[10px] ${
                      cl.batch_readiness === 'High'
                        ? 'bg-savings-50 text-savings-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {cl.batch_readiness}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-ink">{cl.label}</h3>
                  <p className="text-xs text-muted">{cl.recommended_drop_point}</p>
                  <div className="pt-2 border-t border-borderSoft text-[11px] space-y-1 text-charcoal">
                    <div className="flex justify-between"><span>Orders pooled</span><strong className="tabular-nums">{cl.orders_count}</strong></div>
                    <div className="flex justify-between"><span>Avg value</span><strong className="tabular-nums">₹{cl.avg_order_value}</strong></div>
                    <p className="text-muted pt-1 truncate">{cl.top_restaurants.join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 2. DEMAND FORECASTING */}
          {selected === 'demand_forecasting' && (
            <div className="space-y-4">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={activeMod.detail?.meal_period_forecast || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                    <XAxis dataKey="meal_period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="predicted_orders" name="Predicted Orders" fill="#FC8019" radius={[6, 6, 0, 0]} />
                    <Line type="monotone" dataKey="upper_bound" name="Upper 80% Bound" stroke="#1BA672" strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <button onClick={() => navigate('/campus-pulse')} className="btn-secondary !text-xs">
                Open Full Campus Pulse Analytics
              </button>
            </div>
          )}

          {/* 3. RECOMMENDATIONS */}
          {selected === 'recommendations' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-stone-50 rounded-2xl p-4 border border-borderSoft">
              <div className="space-y-1">
                <p className="text-sm font-bold text-ink">Engine: {activeMod.detail?.label}</p>
                <p className="text-xs text-muted">{activeMod.detail?.avg_match_note}</p>
                <p className="text-xs text-charcoal font-semibold pt-1">
                  {activeMod.detail?.catalog_items_indexed} dishes indexed · {activeMod.detail?.active_drops_linked} active Campus Drops linked
                </p>
              </div>
              <button onClick={() => navigate('/crave-ai')} className="btn-primary shrink-0">
                <Sparkles className="h-4 w-4" /> Open Crave AI
              </button>
            </div>
          )}

          {/* 4. DELIVERY OPTIMIZATION */}
          {selected === 'delivery_optimization' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { label: 'Solo Trips (Baseline)', value: activeMod.detail?.solo_trips_est, sub: `${activeMod.detail?.solo_km_est} km est.` },
                  { label: 'Batched Drop Trips', value: activeMod.detail?.batched_trips_est, sub: `cap ${activeMod.detail?.rider_capacity_assumption}/rider` },
                  { label: 'Trips Avoided (Est.)', value: activeMod.detail?.trips_saved_est, sub: `−${activeMod.detail?.trip_reduction_pct}% reduction` },
                  { label: 'Est. CO₂ Avoided', value: `${activeMod.detail?.est_co2_avoided_kg} kg`, sub: `${activeMod.detail?.km_saved_est} km saved*` },
                ].map((m) => (
                  <div key={m.label} className="rounded-2xl border border-borderSoft bg-stone-50 p-3.5">
                    <p className="text-[11px] font-semibold text-muted">{m.label}</p>
                    <p className="text-2xl font-extrabold text-ink tabular-nums mt-1">{m.value}</p>
                    <p className="text-[11px] text-savings-700 font-semibold">{m.sub}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-borderSoft bg-white p-4">
                <p className="text-xs font-bold text-charcoal mb-2">Suggested Campus Consolidation Sequence (Simulated)</p>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {(activeMod.detail?.suggested_route_sequence || []).map((stop: string, idx: number) => (
                    <React.Fragment key={stop}>
                      <span className="rounded-full bg-swiggy-50 border border-swiggy-200 px-3 py-1 text-swiggy-700">
                        {idx + 1}. {stop}
                      </span>
                      {idx < activeMod.detail.suggested_route_sequence.length - 1 && (
                        <span className="text-stone-400">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. INCENTIVE OPTIMIZATION */}
          {selected === 'incentive_optimization' && (
            <div className="space-y-4">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={activeMod.detail?.viability_curve || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                    <XAxis dataKey="participants" tick={{ fontSize: 12 }} label={{ value: 'Pool size (N)', position: 'insideBottomRight', offset: -4, fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val: number) => `₹${val}`} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <ReferenceLine y={0} stroke="#1C1917" strokeDasharray="4 4" />
                    <Bar dataKey="student_savings" name="Student Est. Savings" fill="#1BA672" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="delivery_efficiency_gain" name="Delivery Split Gain" fill="#FC8019" radius={[5, 5, 0, 0]} />
                    <Line type="monotone" dataKey="net_margin_index" name="Net Margin Index (₹)" stroke="#282C3F" strokeWidth={2.5} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                {(activeMod.detail?.recommended_tiers || []).map((t: any) => (
                  <div key={t.tier} className="rounded-xl border border-borderSoft bg-stone-50 p-3.5 text-xs">
                    <div className="flex justify-between font-bold text-ink">
                      <span>{t.tier} (N ≥ {t.min_n})</span>
                      <span className="text-savings-700">{t.max_disc_pct}% cap</span>
                    </div>
                    <p className="text-muted mt-1">{t.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. STUDENT SEGMENTATION */}
          {selected === 'student_segmentation' && (
            <div className="space-y-4">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeMod.detail?.segments || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#FC8019" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(activeMod.detail?.segments || []).map((seg: any) => (
                  <div key={seg.segment_id} className="rounded-2xl border border-borderSoft bg-stone-50 p-3.5 space-y-1.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-ink">{seg.name}</span>
                      <span className="pill bg-white border border-borderSoft text-[10px]">{seg.count} ({seg.share_pct}%)</span>
                    </div>
                    <p className="text-muted">Avg ₹{seg.avg_monthly_budget}/mo · {seg.veg_pct}% veg</p>
                    <p className="text-swiggy-700 font-semibold">Top: {seg.top_preference}</p>
                    <p className="text-charcoal leading-snug pt-1">{seg.strategy}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* DECISION ENGINE ACTIONABLE OUTPUTS */}
      <section className="grid lg:grid-cols-3 gap-4">
        {/* Pool Creation */}
        <div className="lg:col-span-2 card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-ink flex items-center gap-2">
              <Rocket className="h-4 w-4 text-swiggy-500" />
              Decision Engine: Recommended Pool Creation
            </h3>
            <span className="pill bg-swiggy-50 text-swiggy-700 text-[10px]">Actionable</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {(decision?.pool_creation || []).map((pool: any) => (
              <div key={pool.id} className="rounded-2xl border border-borderSoft bg-stone-50/70 p-4 flex flex-col gap-2.5">
                <div>
                  <h4 className="font-bold text-sm text-ink">{pool.restaurant_name}</h4>
                  <p className="text-xs text-muted">{pool.pickup_location} · {pool.ordering_window}</p>
                </div>
                <p className="text-[11px] text-charcoal leading-relaxed flex-1">{pool.reason}</p>
                <button
                  onClick={() => handleLaunchPool(pool)}
                  disabled={launchingId === pool.id}
                  className="btn-primary !py-2 !text-xs w-full"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {launchingId === pool.id ? 'Launching…' : `Launch Drop (Target ${pool.target_participants})`}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Matching + Pricing */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-sm text-ink">Matching Decision</h3>
            {decision?.matching ? (
              <div className="mt-2 rounded-xl bg-savings-50 border border-savings-100 p-3 space-y-1">
                <p className="text-xs font-extrabold text-savings-700">
                  {decision.matching.score}/100 ({decision.matching.label})
                </p>
                <p className="text-xs font-bold text-ink">{decision.matching.restaurant_name}</p>
                <p className="text-[11px] text-muted leading-snug">{decision.matching.reason}</p>
                <button
                  onClick={() => openDropDrawer(decision.matching.drop_id)}
                  className="text-xs font-bold text-swiggy-600 hover:underline pt-1"
                >
                  Open matched drop →
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted mt-1">No active match found.</p>
            )}
          </div>

          <div className="pt-3 border-t border-borderSoft space-y-1.5">
            <h3 className="font-bold text-sm text-ink">Pricing Guardrail</h3>
            <p className="text-xs font-semibold text-swiggy-700">
              {decision?.pricing?.recommended_entry_tier}
            </p>
            <p className="text-[11px] text-muted leading-relaxed">
              {decision?.pricing?.guardrail}
            </p>
          </div>
        </div>
      </section>

      <DemoNotice label={data?.disclaimer || 'Illustrative AI/ML intelligence pipeline powered by simulated campus demonstration data.'} />
    </div>
  )
}
