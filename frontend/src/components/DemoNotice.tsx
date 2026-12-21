import React from 'react'
import { Info } from 'lucide-react'

interface DemoNoticeProps {
  label?: string
  compact?: boolean
  className?: string
}

export const DemoNotice: React.FC<DemoNoticeProps> = ({
  label = 'Illustrative prototype demo data — not an existing Swiggy offer',
  compact = false,
  className = '',
}) => {
  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-swiggy-50 border border-swiggy-200/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-swiggy-700 ${className}`}
      >
        <Info className="h-3 w-3" />
        {label}
      </span>
    )
  }

  return (
    <div
      className={`flex items-start gap-2 rounded-xl border border-swiggy-200/70 bg-swiggy-50/70 px-3.5 py-2.5 text-xs text-stone-700 ${className}`}
    >
      <Info className="h-4 w-4 text-swiggy-600 shrink-0 mt-0.5" />
      <p className="leading-relaxed">{label}</p>
    </div>
  )
}
