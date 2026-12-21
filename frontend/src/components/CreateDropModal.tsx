import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Users, MapPin, Clock, Store } from 'lucide-react'
import { Restaurant } from '../types'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

interface CreateDropModalProps {
  open: boolean
  onClose: () => void
  restaurants: Restaurant[]
  onCreated: (dropId: number) => void
}

const PICKUP_LOCATIONS = [
  'Block A Hostel Gate',
  'Block B Hostel Gate',
  'Block C Hostel Gate',
  'Block D Hostel Gate',
  'Central Library Courtyard',
  'Academic Block Food Plaza',
  'Sports Complex Lounge',
]

const WINDOWS = [
  'Dinner (8 PM - 10 PM)',
  'Late Night (10:30 PM - 1 AM)',
  'Lunch (12 PM - 2:30 PM)',
  'Evening Snacks (4:30 PM - 6:30 PM)',
  'Breakfast (8 AM - 10 AM)',
]

export const CreateDropModal: React.FC<CreateDropModalProps> = ({
  open,
  onClose,
  restaurants,
  onCreated,
}) => {
  const { user } = useAuth()
  const { notify } = useToast()
  const [restaurantId, setRestaurantId] = useState<number>(restaurants[0]?.id || 1)
  const [pickupLocation, setPickupLocation] = useState(user?.location ? `${user.location} Gate` : PICKUP_LOCATIONS[1])
  const [orderingWindow, setOrderingWindow] = useState(user?.preferred_window || WINDOWS[0])
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [targetParticipants, setTargetParticipants] = useState(12)
  const [groupName, setGroupName] = useState('')
  const [submitting, setSubmitting] = useState(false)

  React.useEffect(() => {
    if (restaurants.length && !restaurants.some((r) => r.id === restaurantId)) {
      setRestaurantId(restaurants[0].id)
    }
  }, [restaurants, restaurantId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSubmitting(true)
    try {
      const created = await api.createDrop({
        restaurant_id: restaurantId,
        pickup_location: pickupLocation,
        ordering_window: orderingWindow,
        duration_minutes: durationMinutes,
        target_participants: targetParticipants,
        group_name: groupName.trim() || undefined,
        creator_id: user.id,
      })
      notify('Campus Drop created!', `${created.group_name} is now open for students to join.`)
      setGroupName('')
      onClose()
      onCreated(created.id)
    } catch (err: any) {
      notify('Could not create drop', err?.message || 'Please try again.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-borderSoft overflow-hidden z-10"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-borderSoft">
              <div>
                <h2 className="text-lg font-bold text-ink">Create a Campus Drop</h2>
                <p className="text-xs text-muted mt-0.5">
                  Proposed group-order coordinator for Bennett University students
                </p>
              </div>
              <button onClick={onClose} className="p-2 rounded-xl hover:bg-stone-100 text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
                  <Store className="h-3.5 w-3.5 text-swiggy-500" />
                  Select Restaurant (Single restaurant per drop)
                </label>
                <select
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(Number(e.target.value))}
                  className="input-field"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.cuisine} (avg ₹{Math.round(r.avg_price_for_one)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-swiggy-500" />
                    Pickup Location
                  </label>
                  <select
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="input-field"
                  >
                    {PICKUP_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-swiggy-500" />
                    Ordering Window
                  </label>
                  <select
                    value={orderingWindow}
                    onChange={(e) => setOrderingWindow(e.target.value)}
                    className="input-field"
                  >
                    {WINDOWS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-charcoal mb-1.5 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-swiggy-500" />
                    Target Participants
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={targetParticipants}
                    onChange={(e) => setTargetParticipants(Number(e.target.value))}
                    className="input-field tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-charcoal mb-1.5 block">
                    Drop Timer (minutes)
                  </label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="input-field"
                  >
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-charcoal mb-1.5 block">
                  Optional Group Name
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Hostel Wing 4 Midnight Pizza Run"
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-borderSoft">
                <button type="button" onClick={onClose} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Creating...' : 'Launch Campus Drop'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
