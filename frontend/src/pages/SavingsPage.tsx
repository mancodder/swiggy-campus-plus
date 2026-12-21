import React, { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { PiggyBank, Users, TrendingDown, Wallet, Calculator } from 'lucide-react'
import { api } from '../api/client'
import { SavingsCalculatorResult, SavingsDashboard } from '../types'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { DemoNotice } from '../components/DemoNotice'

const PIE_COLORS = ['#FC8019', '#1BA672', '#282C3F', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6']

export const SavingsPage: React.FC = () => {
  const { user } = useAuth()
  const { dataVersion } = useApp()

  const [data, setData] = useState<SavingsDashboard | null>(null)
  const [indivFee, setIndivFee] = useState(35)
  const [sharedFee, setSharedFee] = useState(10)
  const [participants, setParticipants] = useState(5)
  const [ordersPerWeek, setOrdersPerWeek] = useState(4)
  const [avgOrderVal, setAvgOrderVal] = useState(190)
  const [discPct, setDiscPct] = useState(8)
  const [calcResult, setCalcResult] = useState<SavingsCalculatorResult | null>(null)

  useEffect(() => {
    if (!user) return
    api.getSavings(user.id).then(setData).catch(() => {})
  }, [user, dataVersion])

  useEffect(() => {
    const t = setTimeout(() => {
      api.calculateSavings({
        individual_delivery_cost: indivFee,
        shared_delivery_cost: sharedFee,
        participants,
        orders_per_week: ordersPerWeek,
        avg_order_value: avgOrderVal,
        illustrative_group_discount_pct: discPct,
      })
        .then(setCalcResult)
        .catch(() => {})
    }, 150)
    return () => clearTimeout(t)
  }, [indivFee, sharedFee, participants, ordersPerWeek, avgOrderVal, discPct])

  const s = data?.summary

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="pill bg-savings-50 text-savings-700 border border-savings-200">
            Smart Savings Engine
          </span>
          <span className="pill bg-swiggy-50 text-swiggy-700">Illustrative Estimates Only</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-ink tracking-tight">
          Student Savings Dashboard
        </h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Compare solo ordering against proposed Campus Drops consolidation. All projections are illustrative assumptions, not guaranteed Swiggy savings.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Potential Savings',
            value: `₹${(s?.total_potential_savings || 0).toFixed(0)}`,
            sub: `${data?.period_label || 'This month'} · ${s?.savings_rate_pct || 0}% est. vs solo`,
            icon: PiggyBank,
            tone: 'bg-savings-50 text-savings-600',
          },
          {
            label: 'Simulated Group Orders',
            value: String(s?.group_orders_count || 0),
            sub: `this month (${s?.all_time_group_orders_count ?? s?.group_orders_count ?? 0} total persisted)`,
            icon: Users,
            tone: 'bg-swiggy-50 text-swiggy-600',
          },
          {
            label: 'Avg Savings / Group Order',
            value: `₹${(s?.avg_savings_per_group_order || 0).toFixed(0)}`,
            sub: 'Illustrative per-student est. (month)',
            icon: TrendingDown,
            tone: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Monthly Food Spend (Demo)',
            value: `₹${(s?.monthly_food_spending || 0).toFixed(0)}`,
            sub: `${data?.budget_used_pct ?? 0}% of ₹${Math.round(data?.budget || 4500)} monthly budget`,
            icon: Wallet,
            tone: 'bg-stone-100 text-charcoal',
          },
        ].map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">{kpi.label}</span>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink tabular-nums">{kpi.value}</p>
                <p className="text-[11px] text-muted mt-0.5">{kpi.sub}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Monthly Savings Chart */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">Persisted Monthly Savings (No Fabricated Prior Months)</h3>
            <p className="text-xs text-muted">
              {data?.data_notes?.monthly_series_note || 'Only persisted demo order months are shown; partial months are labeled.'}
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.monthly_savings_series || []}>
                <defs>
                  <linearGradient id="savGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1BA672" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1BA672" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#686B78' }} />
                <YAxis tick={{ fontSize: 12, fill: '#686B78' }} />
                <Tooltip formatter={(val: number) => `₹${val}`} />
                <Area
                  type="monotone"
                  dataKey="savings"
                  name="Potential Savings"
                  stroke="#1BA672"
                  strokeWidth={2.5}
                  fill="url(#savGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Solo vs Campus Drops Comparison */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">Individual vs Campus Drops Comparison</h3>
            <p className="text-xs text-muted">Current demo orders compared against solo delivery assumption</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.comparison_chart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#686B78' }} />
                <YAxis tick={{ fontSize: 12, fill: '#686B78' }} />
                <Tooltip formatter={(val: number) => `₹${val}`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="food_subtotal" name="Food Subtotal" stackId="a" fill="#282C3F" radius={[0, 0, 6, 6]} />
                <Bar dataKey="delivery_and_fees" name="Delivery & Fees" stackId="a" fill="#FC8019" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Group Participation Chart */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">Group Drop Participation</h3>
            <p className="text-xs text-muted">Monthly count of simulated Campus Drop orders</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthly_savings_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#686B78' }} />
                <YAxis tick={{ fontSize: 12, fill: '#686B78' }} />
                <Tooltip />
                <Bar dataKey="group_orders" name="Group Orders" fill="#FC8019" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Spending Breakdown Pie */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">Cuisine Spending Breakdown</h3>
            <p className="text-xs text-muted">Distribution of your simulated demo food spend</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.spending_breakdown || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {(data?.spending_breakdown || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `₹${val}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] pt-1 border-t border-borderSoft">
            {(data?.spending_breakdown || []).map((c, idx) => (
              <div key={c.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate text-charcoal font-medium">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                  {c.name}
                </span>
                <span className="font-bold tabular-nums shrink-0">₹{Math.round(c.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Savings Calculator */}
      <section className="card p-5 md:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-swiggy-50 text-swiggy-600 flex items-center justify-center">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Interactive Group Savings Calculator</h2>
              <p className="text-xs text-muted">
                Adjust assumptions to model delivery cost splitting: (Individual − Shared) ÷ Participants
              </p>
            </div>
          </div>
          <span className="pill bg-swiggy-50 text-swiggy-700">Configurable Assumptions</span>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
            {[
              { label: 'Individual Delivery Cost (₹)', val: indivFee, set: setIndivFee, min: 15, max: 80, step: 5 },
              { label: 'Shared Delivery Assumption (₹)', val: sharedFee, set: setSharedFee, min: 0, max: 40, step: 2 },
              { label: 'Number of Participants', val: participants, set: setParticipants, min: 2, max: 25, step: 1 },
              { label: 'Orders per Week', val: ordersPerWeek, set: setOrdersPerWeek, min: 1, max: 14, step: 1 },
              { label: 'Avg Order Value (₹)', val: avgOrderVal, set: setAvgOrderVal, min: 80, max: 500, step: 10 },
              { label: 'Illustrative Incentive (%)', val: discPct, set: setDiscPct, min: 0, max: 20, step: 1 },
            ].map((field) => (
              <div key={field.label} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-charcoal">{field.label}</span>
                  <span className="text-swiggy-600 tabular-nums">{field.val}</span>
                </div>
                <input
                  type="range"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={field.val}
                  onChange={(e) => field.set(Number(e.target.value))}
                  className="w-full accent-swiggy-500 cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-charcoal text-white p-5 flex flex-col justify-between space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                Estimated Per Student / Order
              </p>
              <p className="text-3xl font-extrabold text-white mt-1 tabular-nums">
                ₹{calcResult?.total_savings_per_order?.toFixed(2) || '0.00'}
              </p>
              <p className="text-[11px] text-emerald-300 font-medium mt-1.5 leading-relaxed">
                {calcResult?.formula_text}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15">
              <div>
                <p className="text-[10px] text-white/60 uppercase">Monthly Est.</p>
                <p className="text-lg font-bold tabular-nums">
                  ₹{Math.round(calcResult?.monthly_savings_estimate || 0)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-white/60 uppercase">Semester Est.</p>
                <p className="text-lg font-bold tabular-nums">
                  ₹{Math.round(calcResult?.semester_savings_estimate || 0)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DemoNotice label={data?.disclaimer || 'Projected savings are illustrative prototype estimates, not realised Swiggy savings.'} />
    </div>
  )
}
