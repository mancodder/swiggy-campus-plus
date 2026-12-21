import React, { useEffect, useState, useMemo } from 'react'
import { Plus, SlidersHorizontal, Sparkles, Users } from 'lucide-react'
import { api } from '../api/client'
import { CampusDrop, Restaurant } from '../types'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { DropCard } from '../components/DropCard'
import { CreateDropModal } from '../components/CreateDropModal'
import { DemoNotice } from '../components/DemoNotice'

const CUISINES = ['All', 'Pizza', 'Biryani', 'Burgers', 'North Indian', 'Chinese', 'South Indian', 'Rolls', 'High Protein']

export const CampusDropsPage: React.FC = () => {
  const { user } = useAuth()
  const { openDropDrawer, globalSearch, dataVersion, bumpDataVersion } = useApp()

  const [drops, setDrops] = useState<CampusDrop[]>([])
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [cuisine, setCuisine] = useState('All')
  const [sort, setSort] = useState<'match' | 'progress' | 'ending'>('match')
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    api.listRestaurants().then(setRestaurants).catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) return
    let mounted = true
    setLoading(true)
    api.listDrops(user.id, cuisine, sort)
      .then((res) => {
        if (mounted) setDrops(res)
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [user, cuisine, sort, dataVersion])

  const filteredDrops = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    if (!q) return drops
    return drops.filter(
      (d) =>
        d.restaurant_name.toLowerCase().includes(q) ||
        d.group_name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.pickup_location.toLowerCase().includes(q)
    )
  }, [drops, globalSearch])

  const topMatch = filteredDrops[0]

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="pill bg-swiggy-50 text-swiggy-700 border border-swiggy-200/60">
              Proposed Swiggy Feature
            </span>
            <span className="pill bg-stone-100 text-muted">Illustrative Discounts</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-ink tracking-tight">
            Campus Drops
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">
            Pool orders with Bennett University students heading to the same pickup point. Each student’s cart stays individual, and orders are strictly single-restaurant per drop.
          </p>
        </div>

        <button onClick={() => setCreateOpen(true)} className="btn-primary shadow-orangeGlow shrink-0">
          <Plus className="h-4 w-4" />
          Create Campus Drop
        </button>
      </div>

      {/* AI Group Matching Banner */}
      {topMatch?.compatibility && (
        <div className="card p-4 md:p-5 bg-gradient-to-r from-swiggy-50/90 via-white to-savings-50/60 border-swiggy-200/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-swiggy-600" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-swiggy-700">
                AI Group Matching · {topMatch.compatibility.score}/100 ({topMatch.compatibility.label})
              </span>
            </div>
            <h3 className="text-base font-bold text-ink">
              Top match for you: {topMatch.restaurant_name} — {topMatch.group_name}
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {topMatch.compatibility.reasons[0]}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
              <span className="rounded-lg bg-white border border-borderSoft px-2 py-0.5 text-charcoal">
                Cuisine: {topMatch.compatibility.breakdown.cuisine}/{topMatch.compatibility.breakdown.cuisine_max}
              </span>
              <span className="rounded-lg bg-white border border-borderSoft px-2 py-0.5 text-charcoal">
                Budget: {topMatch.compatibility.breakdown.budget}/{topMatch.compatibility.breakdown.budget_max}
              </span>
              <span className="rounded-lg bg-white border border-borderSoft px-2 py-0.5 text-charcoal">
                Window: {topMatch.compatibility.breakdown.time}/{topMatch.compatibility.breakdown.time_max}
              </span>
              <span className="rounded-lg bg-white border border-borderSoft px-2 py-0.5 text-charcoal">
                Location: {topMatch.compatibility.breakdown.location}/{topMatch.compatibility.breakdown.location_max}
              </span>
            </div>
          </div>
          <button
            onClick={() => openDropDrawer(topMatch.id)}
            className="btn-primary shrink-0"
          >
            Join Top Match
          </button>
        </div>
      )}

      {/* Filters & Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CUISINES.map((c) => {
            const active = cuisine === c
            return (
              <button
                key={c}
                onClick={() => setCuisine(c)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-charcoal text-white border-charcoal'
                    : 'bg-white text-muted border-borderSoft hover:border-swiggy-300 hover:text-charcoal'
                }`}
              >
                {c}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            className="rounded-xl border border-borderSoft bg-white px-3 py-1.5 text-xs font-semibold text-charcoal focus:outline-none focus:border-swiggy-400"
          >
            <option value="match">Sort: Best AI Match</option>
            <option value="progress">Sort: Most Joined</option>
            <option value="ending">Sort: Ending Soon</option>
          </select>
        </div>
      </div>

      {/* Drops Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : filteredDrops.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <Users className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="text-base font-bold text-ink">No Campus Drops match this filter</h3>
          <p className="text-xs text-muted">
            Try switching cuisine filters or launch a brand new Campus Drop for your hostel!
          </p>
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Create Drop
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredDrops.map((drop) => (
            <DropCard key={drop.id} drop={drop} onJoin={openDropDrawer} />
          ))}
        </div>
      )}

      <DemoNotice label="Campus Drops is a proposed Swiggy concept requiring operational validation. Discount tiers (Starter, Hostel Huddle, Squad Saver, Mega Drop) and delivery splits are illustrative demonstration incentives, not guaranteed Swiggy offers." />

      <CreateDropModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        restaurants={restaurants}
        onCreated={(dropId) => {
          bumpDataVersion()
          openDropDrawer(dropId)
        }}
      />
    </div>
  )
}
