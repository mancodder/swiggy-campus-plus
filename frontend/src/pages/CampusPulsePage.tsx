import React, { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  BarChart,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Activity, BrainCircuit, TrendingUp, Users, ShoppingBag, Store, Sparkles } from 'lucide-react'
import { api } from '../api/client'
import { PulseAnalytics } from '../types'
import { useApp } from '../context/McpContext'
import { DemoNotice } from '../components/DemoNotice'

export const CampusPulsePage: React.FC = () => {
  const { dataVersion } = useApp()
  const [horizon, setHorizon] = useState<'next_day' | 'weekend'>('next_day')
  const [data, setData] = useState<PulseAnalytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.getPulse(horizon)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [horizon, dataVersion])

  const s = data?.summary

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="pill bg-charcoal text-white">
              <BrainCircuit className="h-3 w-3 text-swiggy-400" />
              Scikit-learn Demand Forecast
            </span>
            <span className="pill bg-swiggy-50 text-swiggy-700 border border-swiggy-200">
              Simulated Demonstration Data
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-ink tracking-tight">
            Campus Pulse — Demand Intelligence
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">
            How Swiggy could aggregate campus demand signals, forecast peak ordering windows, and surface actionable prep insights for partner restaurants.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-borderSoft bg-white p-1 shrink-0">
          <button
            onClick={() => setHorizon('next_day')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              horizon === 'next_day' ? 'bg-swiggy-500 text-white' : 'text-muted hover:text-charcoal'
            }`}
          >
            Next Day
          </button>
          <button
            onClick={() => setHorizon('weekend')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              horizon === 'weekend' ? 'bg-swiggy-500 text-white' : 'text-muted hover:text-charcoal'
            }`}
          >
            Weekend Peak
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Cohort Orders (28d)',
            value: String(s?.total_orders ?? '—'),
            sub: 'Simulated historical dataset',
            icon: ShoppingBag,
            tone: 'bg-swiggy-50 text-swiggy-600',
          },
          {
            label: 'Group Participation',
            value: `${s?.group_participation_pct ?? 0}%`,
            sub: `${s?.total_group_orders ?? 0} pooled demo orders`,
            icon: Users,
            tone: 'bg-savings-50 text-savings-600',
          },
          {
            label: 'Average Order Value',
            value: `₹${Math.round(s?.avg_order_value ?? 0)}`,
            sub: `Top cuisine: ${s?.top_cuisine || 'North Indian'}`,
            icon: TrendingUp,
            tone: 'bg-amber-50 text-amber-700',
          },
          {
            label: 'Predicted Peak Window',
            value: s?.peak_period || 'Dinner',
            sub: s?.peak_window || '8:00 PM – 10:00 PM',
            icon: Activity,
            tone: 'bg-stone-100 text-charcoal',
          },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">{card.label}</span>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink tabular-nums">{card.value}</p>
                <p className="text-[11px] text-muted mt-0.5">{card.sub}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Restaurant-Facing Dynamic Insights */}
      <section className="grid md:grid-cols-3 gap-4">
        {(data?.restaurant_insights || []).map((ins) => (
          <div
            key={ins.type}
            className="card p-4 bg-gradient-to-br from-white to-swiggy-50/40 border-swiggy-200/60 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-swiggy-700 uppercase tracking-wider">
                <Store className="h-3.5 w-3.5" />
                Restaurant Insight
              </span>
              <span className="pill bg-white border border-borderSoft text-charcoal text-[10px]">
                {ins.metric}
              </span>
            </div>
            <h3 className="font-bold text-sm text-ink">{ins.title}</h3>
            <p className="text-xs text-muted leading-relaxed">“{ins.message}”</p>
            {ins.explanation && (
              <p className="text-[10px] text-stone-500 pt-1 border-t border-borderSoft leading-snug">
                Why: {ins.explanation}
              </p>
            )}
          </div>
        ))}
      </section>

      {/* Main Forecast Chart + Uncertainty Table */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-swiggy-500" />
              {data?.forecast_label || 'Meal Period Demand Forecast'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {data?.model_info?.name} · R² = {data?.model_info?.r2_score} · RMSE = {data?.model_info?.rmse_orders} orders · {data?.model_info?.interval_method}
            </p>
            {data?.model_info?.interval_note && (
              <p className="text-[11px] text-swiggy-700 mt-1 font-medium">
                Note: {data.model_info.interval_note}
              </p>
            )}
            {data?.data_quality && (
              <p className="text-[10px] text-muted mt-1">
                Training span: {data.data_quality.date_range} ({data.data_quality.complete_days} complete days, {data.data_quality.missing_dates_count} missing gaps
                {data.data_quality.partial_days_excluded_from_fit.length > 0
                  ? `, excluded partial day: ${data.data_quality.partial_days_excluded_from_fit.join(', ')}`
                  : ''}).
              </p>
            )}
          </div>
          <span className="pill bg-stone-100 text-charcoal shrink-0">
            n = {data?.model_info?.training_samples || 0} samples
          </span>
        </div>

        <div className="h-72">
          {loading ? (
            <div className="h-full rounded-xl bg-stone-100 animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data?.meal_period_forecast || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis dataKey="meal_period" tick={{ fontSize: 12, fill: '#686B78' }} />
                <YAxis tick={{ fontSize: 12, fill: '#686B78' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="historical_avg" name="Historical Avg" fill="#D6D3CD" radius={[6, 6, 0, 0]} />
                <Bar dataKey="predicted_orders" name="Predicted Orders" fill="#FC8019" radius={[6, 6, 0, 0]} />
                <Line type="monotone" dataKey="upper_bound" name="Upper 80% Bound" stroke="#1BA672" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="lower_bound" name="Lower 80% Bound" stroke="#686B78" strokeDasharray="4 4" strokeWidth={1.5} dot={{ r: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-borderSoft text-muted">
                <th className="py-2.5 pr-4 font-semibold">Meal Period</th>
                <th className="py-2.5 px-3 font-semibold">Window</th>
                <th className="py-2.5 px-3 font-semibold">Predicted</th>
                <th className="py-2.5 px-3 font-semibold">80% Pred. Interval</th>
                <th className="py-2.5 px-3 font-semibold">Rel. Spread</th>
                <th className="py-2.5 pl-3 font-semibold">Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSoft">
              {(data?.meal_period_forecast || []).map((row) => (
                <tr key={row.meal_period}>
                  <td className="py-2.5 pr-4 font-bold text-ink">{row.meal_period}</td>
                  <td className="py-2.5 px-3 text-muted">{row.time_window}</td>
                  <td className="py-2.5 px-3 font-extrabold text-swiggy-600 tabular-nums">{row.predicted_orders}</td>
                  <td className="py-2.5 px-3 tabular-nums text-charcoal">
                    {row.lower_bound} – {row.upper_bound}
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-muted">±{row.relative_spread_pct}%</td>
                  <td className="py-2.5 pl-3">
                    <span
                      className={`pill ${
                        row.demand_level === 'Peak'
                          ? 'bg-swiggy-100 text-swiggy-700'
                          : row.demand_level === 'High'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-stone-100 text-muted'
                      }`}
                    >
                      {row.demand_level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Secondary Analytics Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Daily Demand Trend */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">14-Day Campus Demand Trend</h3>
            <p className="text-xs text-muted">Individual orders vs pooled Campus Drop orders (simulated)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.daily_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#686B78' }} />
                <YAxis tick={{ fontSize: 11, fill: '#686B78' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="individual_orders" name="Solo Orders" stackId="1" stroke="#282C3F" fill="#282C3F" fillOpacity={0.18} />
                <Area type="monotone" dataKey="group_orders" name="Group Orders" stackId="1" stroke="#FC8019" fill="#FC8019" fillOpacity={0.45} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Popular Cuisines */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-bold text-base text-ink">Most Popular Cuisines</h3>
            <p className="text-xs text-muted">Order volume across Bennett University demonstration cohort</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.cuisine_breakdown || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE4" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#686B78' }} />
                <YAxis type="category" dataKey="cuisine" tick={{ fontSize: 11, fill: '#282C3F' }} width={86} />
                <Tooltip />
                <Bar dataKey="orders" name="Orders" fill="#1BA672" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Restaurant Demand Table */}
      <section className="card p-5 space-y-3">
        <div>
          <h3 className="font-bold text-base text-ink">Most Requested Restaurants (Simulated)</h3>
          <p className="text-xs text-muted">Volume, average order value, and group-order participation rate</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-borderSoft text-muted">
                <th className="py-2.5 pr-4 font-semibold">Restaurant</th>
                <th className="py-2.5 px-3 font-semibold">Total Orders</th>
                <th className="py-2.5 px-3 font-semibold">Group Orders</th>
                <th className="py-2.5 px-3 font-semibold">Group Share</th>
                <th className="py-2.5 pl-3 font-semibold">Avg Order Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSoft">
              {(data?.restaurant_demand || []).map((r) => (
                <tr key={r.restaurant_name}>
                  <td className="py-2.5 pr-4 font-bold text-ink">{r.restaurant_name}</td>
                  <td className="py-2.5 px-3 tabular-nums">{r.orders}</td>
                  <td className="py-2.5 px-3 tabular-nums">{r.group_orders}</td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 rounded-full bg-stone-100 overflow-hidden">
                        <div className="h-full bg-swiggy-500 rounded-full" style={{ width: `${Math.min(100, r.group_share_pct)}%` }} />
                      </div>
                      <span className="tabular-nums font-semibold text-charcoal">{r.group_share_pct}%</span>
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 font-semibold tabular-nums">₹{Math.round(r.avg_order_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DemoNotice label="All Campus Pulse metrics, historical order counts, and Scikit-learn Ridge Regression forecasts are derived from synthetic demonstration data generated for the Swiggy Food for Thought 2.0 prototype." />
    </div>
  )
}
