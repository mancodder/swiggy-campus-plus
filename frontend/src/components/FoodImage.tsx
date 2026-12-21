import React, { useState } from 'react'
import { Utensils } from 'lucide-react'

interface FoodImageProps {
  src: string
  alt: string
  className?: string
  category?: string
}

const fallbackPalette: Record<string, string> = {
  Pizza: 'from-orange-100 to-amber-50 text-swiggy-600',
  Biryani: 'from-amber-100 to-orange-50 text-amber-700',
  Burgers: 'from-yellow-100 to-orange-50 text-orange-700',
  'North Indian': 'from-orange-100 to-rose-50 text-orange-700',
  Chinese: 'from-red-50 to-orange-100 text-red-600',
  'South Indian': 'from-emerald-50 to-amber-50 text-emerald-700',
  Rolls: 'from-amber-50 to-stone-100 text-amber-700',
  Sandwiches: 'from-lime-50 to-emerald-50 text-emerald-700',
}

export const FoodImage: React.FC<FoodImageProps> = ({ src, alt, className = '', category }) => {
  const [errored, setErrored] = useState(false)

  if (errored || !src) {
    const tone = (category && fallbackPalette[category]) || 'from-orange-50 to-stone-100 text-swiggy-600'
    return (
      <div className={`bg-gradient-to-br ${tone} flex flex-col items-center justify-center ${className}`}>
        <Utensils className="h-6 w-6 opacity-80" />
        <span className="text-[11px] font-semibold mt-1 opacity-80 px-2 text-center truncate max-w-full">
          {category || alt}
        </span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setErrored(true)}
      className={`object-cover ${className}`}
    />
  )
}
