import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Check, GraduationCap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const ALL_PREFS = ['North Indian', 'Biryani', 'Pizza', 'Burgers', 'Chinese', 'South Indian', 'Rolls', 'Spicy', 'High Protein', 'Late Night']

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, demoUsers, user, switchUser, loginAs } = useAuth()
  const { notify } = useToast()

  const [mode, setMode] = useState<'switch' | 'new'>('switch')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [location, setLocation] = useState('Block B Hostel')
  const [budget, setBudget] = useState(4500)
  const [dietary, setDietary] = useState('Any')
  const [prefs, setPrefs] = useState<string[]>(['North Indian', 'Biryani', 'Spicy'])
  const [submitting, setSubmitting] = useState(false)

  const togglePref = (p: string) => {
    setPrefs((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !name.trim()) return
    setSubmitting(true)
    try {
      const created = await loginAs({
        name: name.trim(),
        email: email.trim(),
        college: 'Bennett University, Greater Noida',
        location,
        budget,
        max_order_budget: 220,
        dietary,
        preferences: prefs,
      })
      notify('Signed in (Demo Profile)', `Welcome, ${created.name}!`)
      setAuthModalOpen(false)
      setName('')
      setEmail('')
    } catch (err: any) {
      notify('Demo login failed', err?.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {authModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAuthModalOpen(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-borderSoft shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-borderSoft flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-swiggy-50 text-swiggy-600 flex items-center justify-center">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">Demo Student Account</h2>
                  <p className="text-[11px] text-muted">Unverified prototype profiles · Not official SSO</p>
                </div>
              </div>
              <button onClick={() => setAuthModalOpen(false)} className="p-2 rounded-xl hover:bg-stone-100 text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-borderSoft px-5">
              <button
                onClick={() => setMode('switch')}
                className={`py-2.5 px-3 text-xs font-semibold border-b-2 ${mode === 'switch' ? 'border-swiggy-500 text-swiggy-600' : 'border-transparent text-muted'}`}
              >
                Switch Demo Student
              </button>
              <button
                onClick={() => setMode('new')}
                className={`py-2.5 px-3 text-xs font-semibold border-b-2 ${mode === 'new' ? 'border-swiggy-500 text-swiggy-600' : 'border-transparent text-muted'}`}
              >
                Create Custom Profile
              </button>
            </div>

            <div className="p-5 max-h-[68vh] overflow-y-auto">
              {mode === 'switch' ? (
                <div className="space-y-2">
                  {demoUsers.slice(0, 6).map((u) => {
                    const active = user?.id === u.id
                    return (
                      <button
                        key={u.id}
                        onClick={() => {
                          switchUser(u)
                          notify('Profile switched', `Active student: ${u.name}`)
                          setAuthModalOpen(false)
                        }}
                        className={`w-full text-left rounded-xl border p-3 flex items-center justify-between transition-all ${
                          active
                            ? 'border-swiggy-500 bg-swiggy-50/50'
                            : 'border-borderSoft hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="h-9 w-9 rounded-full bg-swiggy-100 text-swiggy-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {u.avatar_initials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{u.name}</p>
                            <p className="text-[11px] text-muted truncate">
                              {u.location} · {u.dietary} · ₹{Math.round(u.max_order_budget)}/meal
                            </p>
                          </div>
                        </div>
                        {active && <Check className="h-4 w-4 text-swiggy-600 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <form onSubmit={handleCreate} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-charcoal mb-1 block">Full Name</label>
                    <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Riya Sharma" className="input-field" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-charcoal mb-1 block">Email (Demo)</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@bennett.demo" className="input-field" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-semibold text-charcoal mb-1 block">Hostel / Location</label>
                      <select value={location} onChange={(e) => setLocation(e.target.value)} className="input-field">
                        <option>Block A Hostel</option>
                        <option>Block B Hostel</option>
                        <option>Block C Hostel</option>
                        <option>Block D Hostel</option>
                        <option>Library Zone</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-charcoal mb-1 block">Dietary</label>
                      <select value={dietary} onChange={(e) => setDietary(e.target.value)} className="input-field">
                        <option>Any</option>
                        <option>Veg</option>
                        <option>Non-Veg</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-charcoal mb-1 block">Monthly Budget (₹)</label>
                    <input type="number" min={1000} max={30000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="input-field tabular-nums" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-charcoal mb-1.5 block">Food Preferences</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_PREFS.map((p) => {
                        const on = prefs.includes(p)
                        return (
                          <button
                            type="button"
                            key={p}
                            onClick={() => togglePref(p)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                              on
                                ? 'bg-swiggy-500 text-white border-swiggy-500'
                                : 'bg-white text-muted border-borderSoft hover:border-swiggy-300'
                            }`}
                          >
                            {p}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <button type="submit" disabled={submitting} className="btn-primary w-full !mt-4">
                    {submitting ? 'Creating Profile…' : 'Continue with Demo Profile'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
