import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, MapPin, Sparkles, Star, Users, CheckCircle2, ArrowRight } from 'lucide-react'
import { CampusDrop } from '../types'
import { FoodImage } from './FoodImage'

interface DropCardProps {
  drop: CampusDrop
  onJoin: (dropId: number) => void
  compact?: boolean
}

function formatTimer(totalSec: number): string {
  const s = Math.max(0, totalSec)
  const mins = Math.floor(s / 60)
  const secs = s % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export const DropCard: React.FC<DropCardProps> = ({ drop, onJoin, compact = false }) => {
  const [secondsLeft, setSecondsLeft] = useState(drop.seconds_remaining)

  useEffect(() => {
    setSecondsLeft(drop.seconds_remaining)
  }, [drop.seconds_remaining])

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(id)
  }, [])

  const progress = Math.min(100, Math.round((drop.current_participants / Math.max(1, drop.target_participants)) * 100))
  const isExpired = drop.status === 'expired' || secondsLeft <= 0
  const isUrgent = !isExpired && secondsLeft < 600

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-hover overflow-hidden flex flex-col"
    >
      {/* Image Header */}
      <div className="relative h-36 overflow-hidden">
        <FoodImage
          src={drop.restaurant_image}
          alt={drop.restaurant_name}
          category={drop.restaurant_cuisine}
          className="h-full w-full transition-transform duration-500 hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-ink shadow-sm">
            <Clock className={`h-3 w-3 ${isExpired ? 'text-stone-400' : isUrgent ? 'text-red-500' : 'text-swiggy-500'}`} />
            <span className={`tabular-nums ${isExpired ? 'text-stone-500' : isUrgent ? 'text-red-600' : ''}`}>
              {isExpired ? 'Expired' : formatTimer(secondsLeft)}
            </span>
          </span>

          {drop.compatibility && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-charcoal/90 backdrop-blur px-2.5 py-1 text-[11px] font-semibold text-white"
              title={drop.compatibility.reasons?.[0]}
            >
              <Sparkles className="h-3 w-3 text-swiggy-400" />
              {drop.compatibility.score}% Match
            </span>
          )}
        </div>

        {/* Bottom image overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <div className="min-w-0">
            <h3 className="font-bold text-base leading-tight truncate">{drop.restaurant_name}</h3>
            <p className="text-xs text-white/85 truncate">{drop.category} · {drop.group_name}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-savings-500 px-2 py-0.5 text-xs font-bold shrink-0">
            <Star className="h-3 w-3 fill-white" />
            {drop.restaurant_rating.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1 gap-3">
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 text-swiggy-500 shrink-0" />
            {drop.pickup_location}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-savings-700 bg-savings-50 border border-savings-100 rounded-full px-2 py-0.5 shrink-0 tabular-nums">
            Save ~₹{Math.round(drop.savings_info.estimated_per_student_savings)}*
          </span>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-charcoal">
              <Users className="h-3.5 w-3.5 text-swiggy-500" />
              <span className="tabular-nums">{drop.current_participants}</span> / {drop.target_participants} joined
            </span>
            <span className="font-semibold text-swiggy-600 tabular-nums">{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className={`h-full rounded-full ${
                progress >= 100
                  ? 'bg-savings-500'
                  : 'bg-gradient-to-r from-swiggy-400 to-swiggy-500'
              }`}
            />
          </div>
          <div className="flex items-center justify-between mt-1.5 text-[11px] text-muted">
            <span>Tier: <strong className="text-charcoal">{drop.savings_info.current_tier}</strong></span>
            {drop.savings_info.next_tier_name && drop.savings_info.participants_needed > 0 ? (
              <span>
                {drop.savings_info.participants_needed} more for {drop.savings_info.next_tier_name}
              </span>
            ) : (
              <span className="text-savings-600 font-semibold">Max tier unlocked</span>
            )}
          </div>
        </div>

        {!compact && drop.compatibility?.reasons?.[0] && (
          <p className="text-[11px] text-muted bg-stone-50 border border-borderSoft rounded-xl px-2.5 py-2 leading-relaxed line-clamp-2">
            {drop.compatibility.reasons[0]}
          </p>
        )}

        {/* Footer */}
        <div className="mt-auto pt-1 flex items-center justify-between gap-2">
          <div className="flex -space-x-1.5">
            {(drop.participants_preview || []).slice(0, 4).map((init, i) => (
              <span
                key={`${init}-${i}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-swiggy-50 border-2 border-white text-[9px] font-bold text-swiggy-700"
              >
                {init}
              </span>
            ))}
            {drop.current_participants > 4 && (
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-stone-100 border-2 border-white text-[9px] font-bold text-stone-600">
                +{drop.current_participants - 4}
              </span>
            )}
          </div>

          <button
            onClick={() => !isExpired && onJoin(drop.id)}
            disabled={isExpired && !drop.user_joined}
            className={
              isExpired && !drop.user_joined
                ? 'btn-secondary !py-2 !px-3.5 !text-xs opacity-60 cursor-not-allowed'
                : drop.user_joined
                ? 'btn-savings !py-2 !px-3.5 !text-xs'
                : 'btn-primary !py-2 !px-3.5 !text-xs'
            }
          >
            {isExpired && !drop.user_joined ? (
              'Drop Closed'
            ) : drop.user_joined ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {drop.user_checked_out ? 'View Order' : 'Manage Cart'}
              </>
            ) : (
              <>
                Join Drop
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
