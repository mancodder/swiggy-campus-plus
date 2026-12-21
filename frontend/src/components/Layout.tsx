import React, { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Home,
  Users,
  Sparkles,
  PiggyBank,
  Activity,
  BrainCircuit,
  User as UserIcon,
  Search,
  Bell,
  MapPin,
  ChevronDown,
  Flame,
  Plug,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/campus-drops', label: 'Campus Drops', icon: Users },
  { to: '/crave-ai', label: 'Crave AI', icon: Sparkles },
  { to: '/savings', label: 'Smart Savings', icon: PiggyBank },
  { to: '/campus-pulse', label: 'Campus Pulse', icon: Activity },
  { to: '/ai-engine', label: 'AI / ML Engine', icon: BrainCircuit },
  { to: '/profile', label: 'Profile', icon: UserIcon },
]

const CAMPUSES = [
  'Bennett University, Greater Noida',
  'Demo Campus · North Block',
]

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, activeCampus, setActiveCampus, setAuthModalOpen } = useAuth()
  const { status, setPanelOpen, globalSearch, setGlobalSearch } = useApp()
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (globalSearch.trim()) {
      navigate(`/campus-drops`)
    }
  }

  const mcpDotColor =
    status?.color === 'green'
      ? 'bg-savings-500'
      : status?.color === 'red'
      ? 'bg-red-500'
      : 'bg-swiggy-500'

  const mcpPillTone =
    status?.color === 'green'
      ? 'bg-savings-50 text-savings-700 border-savings-200'
      : status?.color === 'red'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-swiggy-50 text-swiggy-700 border-swiggy-200'

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-borderSoft sticky top-0 h-screen">
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-borderSoft">
          <div className="h-10 w-10 rounded-xl bg-swiggy-500 text-white flex items-center justify-center shadow-orangeGlow shrink-0">
            <Flame className="h-5 w-5 fill-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-extrabold text-base tracking-tight text-ink">Swiggy</span>
              <span className="font-extrabold text-base tracking-tight text-swiggy-500">Campus+</span>
            </div>
            <p className="text-[10px] text-muted font-medium truncate">More students. One drop. Better deals.</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-swiggy-50 text-swiggy-600 shadow-[inset_3px_0_0_#FC8019]'
                      : 'text-muted hover:bg-stone-50 hover:text-charcoal'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
                {item.label === 'Crave AI' && (
                  <span className="ml-auto rounded-full bg-charcoal px-1.5 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider">
                    AI
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom MCP Status Card in Sidebar */}
        <div className="p-3 border-t border-borderSoft space-y-2.5">
          <button
            onClick={() => setPanelOpen(true)}
            className="w-full text-left rounded-xl border border-borderSoft bg-stone-50/70 hover:bg-swiggy-50/60 hover:border-swiggy-200 p-3 transition-all"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-charcoal flex items-center gap-1.5">
                <Plug className="h-3.5 w-3.5 text-swiggy-500" />
                Swiggy Food MCP
              </span>
              <span className={`h-2 w-2 rounded-full ${mcpDotColor}`} />
            </div>
            <p className="text-[11px] font-semibold text-muted">{status?.label || 'Demo Mode'}</p>
            <p className="text-[10px] text-stone-400 mt-0.5">Click to inspect OAuth & tools</p>
          </button>

          <p className="text-[10px] text-stone-400 leading-snug px-1">
            Prototype for Swiggy Food for Thought 2.0. Proposed features & illustrative data.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-borderSoft px-4 md:px-6 py-3 flex items-center gap-3">
          {/* Mobile Brand */}
          <div className="flex items-center gap-2 lg:hidden shrink-0">
            <div className="h-8 w-8 rounded-lg bg-swiggy-500 text-white flex items-center justify-center">
              <Flame className="h-4 w-4 fill-white" />
            </div>
            <span className="font-extrabold text-sm text-ink hidden sm:inline">
              Campus<span className="text-swiggy-500">+</span>
            </span>
          </div>

          {/* Campus Selector */}
          <div className="hidden sm:flex items-center gap-1.5 rounded-xl bg-stone-50 border border-borderSoft px-3 py-1.5 shrink-0">
            <MapPin className="h-3.5 w-3.5 text-swiggy-500 shrink-0" />
            <select
              value={activeCampus}
              onChange={(e) => setActiveCampus(e.target.value)}
              className="bg-transparent text-xs font-semibold text-charcoal focus:outline-none max-w-[205px] truncate cursor-pointer"
              aria-label="Select campus"
            >
              {CAMPUSES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search Domino's, biryani, spicy bowls…"
              className="w-full rounded-xl border border-borderSoft bg-stone-50 pl-9 pr-3 py-2 text-xs md:text-sm text-ink placeholder:text-stone-400 focus:bg-white focus:border-swiggy-400 focus:outline-none focus:ring-2 focus:ring-swiggy-100 transition-all"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            {/* MCP Status Pill */}
            <button
              onClick={() => setPanelOpen(true)}
              className={`hidden md:inline-flex pill border cursor-pointer hover:opacity-90 transition-opacity ${mcpPillTone}`}
              title="Open Swiggy Food MCP status panel"
            >
              <span className={`h-2 w-2 rounded-full ${mcpDotColor}`} />
              MCP: {status?.label || 'Demo Mode'}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-borderSoft bg-white hover:bg-stone-50 text-charcoal"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-swiggy-500 ring-2 ring-white" />
              </button>
              {notifOpen && (
                <div
                  onMouseLeave={() => setNotifOpen(false)}
                  className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-borderSoft shadow-cardHover p-3 z-50 space-y-2"
                >
                  <p className="text-xs font-bold text-ink px-1">Campus Alerts (Demo)</p>
                  <div className="rounded-xl bg-swiggy-50 p-2.5 text-xs">
                    <p className="font-semibold text-ink">Domino's Drop at 12/20</p>
                    <p className="text-muted text-[11px] mt-0.5">8 more students unlock Mega Drop illustrative tier.</p>
                  </div>
                  <div className="rounded-xl bg-savings-50 p-2.5 text-xs">
                    <p className="font-semibold text-ink">Peak Dinner Forecast</p>
                    <p className="text-muted text-[11px] mt-0.5">Campus Pulse predicts high demand during 8 PM – 10 PM.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Button */}
            <button
              onClick={() => setAuthModalOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-borderSoft bg-white hover:bg-stone-50 pl-1.5 pr-2.5 py-1 transition-all"
            >
              <span className="h-7 w-7 rounded-lg bg-swiggy-500 text-white text-xs font-bold flex items-center justify-center">
                {user?.avatar_initials || 'BU'}
              </span>
              <span className="hidden xl:block text-xs font-semibold text-charcoal max-w-[100px] truncate">
                {user?.name?.split(' ')[0] || 'Student'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted hidden xl:block" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 md:px-6 lg:px-8 py-5 md:py-6 pb-24 lg:pb-10 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-borderSoft px-2 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold ${
                  isActive ? 'text-swiggy-600 bg-swiggy-50' : 'text-muted'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{item.label.replace('Smart ', '').replace('Campus ', '')}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
