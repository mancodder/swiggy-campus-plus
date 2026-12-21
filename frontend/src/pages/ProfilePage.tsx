import React, { useEffect, useState } from 'react'
import { Save, UserCheck, MapPin, Wallet, Utensils, Clock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { DemoNotice } from '../components/DemoNotice'

const PREF_OPTIONS = [
  'North Indian',
  'Biryani',
  'Pizza',
  'Burgers',
  'Chinese',
  'South Indian',
  'Rolls',
  'Sandwiches',
  'Spicy',
  'High Protein',
  'Late Night',
]

const WINDOWS = [
  'Dinner (8 PM - 10 PM)',
  'Late Night (10:30 PM - 1 AM)',
  'Lunch (12 PM - 2:30 PM)',
  'Evening Snacks (4:30 PM - 6:30 PM)',
  'Breakfast (8 AM - 10 AM)',
]

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, setAuthModalOpen } = useAuth()
  const { notify } = useToast()

  const [name, setName] = useState('')
  const [college, setCollege] = useState('')
  const [location, setLocation] = useState('')
  const [budget, setBudget] = useState(4500)
  const [maxMeal, setMaxMeal] = useState(220)
  const [dietary, setDietary] = useState('Any')
  const [windowPref, setWindowPref] = useState(WINDOWS[0])
  const [prefs, setPrefs] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setCollege(user.college)
    setLocation(user.location)
    setBudget(user.budget)
    setMaxMeal(user.max_order_budget)
    setDietary(user.dietary)
    setWindowPref(user.preferred_window)
    setPrefs(user.preferences || [])
  }, [user])

  const togglePref = (p: string) => {
    setPrefs((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateProfile({
        name,
        college,
        location,
        budget,
        max_order_budget: maxMeal,
        dietary,
        preferred_window: windowPref,
        preferences: prefs,
      })
      notify('Profile updated!', 'AI matching and Crave AI recommendations will use your new preferences.')
    } catch (err: any) {
      notify('Update failed', err?.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-swiggy-500 text-white font-extrabold text-xl flex items-center justify-center shadow-orangeGlow">
            {user?.avatar_initials || 'BU'}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-ink">{user?.name || 'Student Profile'}</h1>
            <p className="text-xs text-muted">{user?.email}</p>
            <span className="pill bg-swiggy-50 text-swiggy-700 mt-1.5">Demo Profile · Unverified</span>
          </div>
        </div>

        <button onClick={() => setAuthModalOpen(true)} className="btn-secondary">
          <UserCheck className="h-4 w-4" />
          Switch / Create Demo Account
        </button>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 block">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input-field" required />
          </div>
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 block">College / University</label>
            <input value={college} onChange={(e) => setCollege(e.target.value)} className="input-field" required />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-swiggy-500" />
              Hostel / Campus Location
            </label>
            <select value={location} onChange={(e) => setLocation(e.target.value)} className="input-field">
              <option>Block A Hostel</option>
              <option>Block B Hostel</option>
              <option>Block C Hostel</option>
              <option>Block D Hostel</option>
              <option>Central Library Courtyard</option>
              <option>Sports Complex Lounge</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-swiggy-500" />
              Preferred Ordering Window
            </label>
            <select value={windowPref} onChange={(e) => setWindowPref(e.target.value)} className="input-field">
              {WINDOWS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-swiggy-500" />
              Monthly Budget (₹)
            </label>
            <input
              type="number"
              min={500}
              max={50000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 block">Max Per-Meal Target (₹)</label>
            <input
              type="number"
              min={50}
              max={2000}
              value={maxMeal}
              onChange={(e) => setMaxMeal(Number(e.target.value))}
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
              <Utensils className="h-3.5 w-3.5 text-swiggy-500" />
              Dietary Preference
            </label>
            <select value={dietary} onChange={(e) => setDietary(e.target.value)} className="input-field">
              <option>Any</option>
              <option>Veg</option>
              <option>Non-Veg</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-charcoal mb-2 block">
            Food Preferences (used for AI Group Matching & Crave AI ranking)
          </label>
          <div className="flex flex-wrap gap-2">
            {PREF_OPTIONS.map((p) => {
              const on = prefs.includes(p)
              return (
                <button
                  type="button"
                  key={p}
                  onClick={() => togglePref(p)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                    on
                      ? 'bg-swiggy-500 text-white border-swiggy-500 shadow-sm'
                      : 'bg-white text-muted border-borderSoft hover:border-swiggy-300'
                  }`}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-borderSoft flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving Preferences…' : 'Save Preferences'}
          </button>
        </div>
      </form>

      <DemoNotice label="Profile data is stored locally in SQLite for prototype demonstration. Bennett University and Swiggy have not officially verified these demo accounts." />
    </div>
  )
}
