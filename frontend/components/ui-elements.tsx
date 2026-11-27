'use client'

import React from 'react'
import { Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Clean, understated ChronicCare AI clinical brand mark.
 */
export function ChronicCareLogo({
  size = 'md',
  showSubtitle = true,
  iconOnly = false,
}: {
  size?: 'sm' | 'md' | 'lg'
  showSubtitle?: boolean
  iconOnly?: boolean
}) {
  const boxSizes = {
    sm: 'size-7 rounded-lg',
    md: 'size-8 rounded-lg',
    lg: 'size-10 rounded-xl',
  }
  const iconSizes = {
    sm: 'size-3.5',
    md: 'size-4',
    lg: 'size-5',
  }
  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  }

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={cn(
          'flex items-center justify-center bg-teal-700 dark:bg-teal-600 text-white shrink-0 shadow-xs',
          boxSizes[size]
        )}
      >
        <Activity className={cn(iconSizes[size], 'stroke-[2.2]')} />
      </div>
      {!iconOnly && (
        <div className="flex flex-col leading-none">
          <div
            className={cn(
              'font-semibold tracking-tight text-slate-900 dark:text-white',
              textSizes[size]
            )}
          >
            ChronicCare <span className="text-teal-700 dark:text-teal-400">AI</span>
          </div>
          {showSubtitle && (
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 tracking-wide">
              Clinical Decision Support
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Interactive segmented pill selector replacing plain dropdowns.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  columns,
}: {
  value: T
  onChange: (val: T) => void
  options: Array<{ value: T; label: string; hint?: string }>
  columns?: number
}) {
  return (
    <div
      className={cn(
        'grid gap-1.5',
        columns === 2 && 'grid-cols-2',
        columns === 3 && 'grid-cols-3',
        columns === 4 && 'grid-cols-2 sm:grid-cols-4',
        columns === 5 && 'grid-cols-2 sm:grid-cols-5',
        !columns && 'flex flex-wrap'
      )}
    >
      {options.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'rounded-lg border px-2.5 py-2 text-left text-xs transition-all cursor-pointer select-none',
              active
                ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100 font-semibold shadow-2xs ring-1 ring-teal-700/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
            )}
          >
            <div className="truncate">{opt.label}</div>
            {opt.hint && (
              <div
                className={cn(
                  'text-[10px] truncate mt-0.5',
                  active
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-400 dark:text-slate-500'
                )}
              >
                {opt.hint}
              </div>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Live proportional indicator bar showing where a numeric biomarker falls.
 */
export function VitalRangeBar({
  value,
  min,
  max,
  cautionAt,
  highAt,
}: {
  value: number | string
  min: number
  max: number
  cautionAt: number
  highAt: number
}) {
  const num = Number(value)
  const hasVal = value !== '' && !isNaN(num)
  const clamped = hasVal ? Math.min(max, Math.max(min, num)) : min
  const pct = hasVal ? Math.round(((clamped - min) / (max - min)) * 100) : 0

  const barColor = !hasVal
    ? 'bg-slate-300 dark:bg-slate-700'
    : num >= highAt
      ? 'bg-rose-500'
      : num >= cautionAt
        ? 'bg-amber-500'
        : 'bg-emerald-500'

  return (
    <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
      <div
        className={cn('h-full rounded-full transition-all duration-300', barColor)}
        style={{ width: `${hasVal ? Math.max(4, pct) : 0}%` }}
      />
    </div>
  )
}

/**
 * Crisp circular probability ring gauge with tabular numerals.
 */
export function ProbabilityDial({
  probability,
  riskTier,
  size = 64,
}: {
  probability: number
  riskTier?: string
  size?: number
}) {
  const pct = Math.max(0, Math.min(100, Math.round((probability || 0) * 100)))
  const strokeWidth = size >= 72 ? 6 : 5
  const radius = (size - strokeWidth * 2) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (pct / 100) * circumference

  const tier = (riskTier || '').toLowerCase()
  const isHigh = tier === 'high' || tier === 'critical' || pct >= 60
  const isModerate = !isHigh && (tier === 'moderate' || pct >= 30)

  const strokeColor = isHigh
    ? '#dc2626'
    : isModerate
      ? '#d97706'
      : '#059669'

  const textColor = isHigh
    ? 'text-rose-600 dark:text-rose-400'
    : isModerate
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-emerald-600 dark:text-emerald-400'

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
          fill="none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            'font-semibold tabular-nums leading-none',
            size >= 72 ? 'text-base' : 'text-xs',
            textColor
          )}
        >
          {pct}%
        </span>
      </div>
    </div>
  )
}

/**
 * Clean semantic risk tier badge.
 */
export function RiskTierBadge({ tier }: { tier?: string }) {
  if (!tier?.trim()) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
        <span className="size-1.5 rounded-full bg-slate-400" />
        Unassessed
      </span>
    )
  }

  const t = tier.toLowerCase()
  const isHigh = t === 'high' || t === 'critical'
  const isMod = t === 'moderate'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border',
        isHigh
          ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
          : isMod
            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          isHigh ? 'bg-rose-500' : isMod ? 'bg-amber-500' : 'bg-emerald-500'
        )}
      />
      {tier} Risk
    </span>
  )
}

// -------------------------------------------------------------
// Evidence-Based Clinical Biomarker Range Helpers
// -------------------------------------------------------------

export function getGlucoseBadge(val: number | string) {
  const n = Number(val)
  if (val === '' || isNaN(n)) return null
  if (n < 70)
    return {
      text: 'Low (<70)',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  if (n <= 99)
    return {
      text: 'Normal (<100)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    }
  if (n <= 125)
    return {
      text: 'Prediabetes (100–125)',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  return {
    text: 'Elevated (≥126)',
    cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  }
}

export function getBpBadge(val: number | string) {
  const n = Number(val)
  if (val === '' || isNaN(n)) return null
  if (n < 120)
    return {
      text: 'Normal (<120)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    }
  if (n <= 129)
    return {
      text: 'Elevated (120–129)',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  if (n <= 139)
    return {
      text: 'Stage 1 HTN',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  return {
    text: 'Stage 2 HTN (≥140)',
    cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  }
}

export function getBmiBadge(val: number | string) {
  const n = Number(val)
  if (val === '' || isNaN(n)) return null
  if (n < 18.5)
    return {
      text: 'Underweight',
      cls: 'text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
    }
  if (n < 25)
    return {
      text: 'Normal (18.5–24.9)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    }
  if (n < 30)
    return {
      text: 'Overweight (25–29.9)',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  return {
    text: 'Obese (≥30)',
    cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  }
}

export function getCholesterolBadge(val: number | string) {
  const n = Number(val)
  if (val === '' || isNaN(n)) return null
  if (n < 200)
    return {
      text: 'Desirable (<200)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    }
  if (n <= 239)
    return {
      text: 'Borderline (200–239)',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  return {
    text: 'High (≥240)',
    cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  }
}

export function getOldpeakBadge(val: number | string) {
  const n = Number(val)
  if (val === '' || isNaN(n)) return null
  if (n < 0.5)
    return {
      text: 'Normal (<0.5)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    }
  if (n <= 1.5)
    return {
      text: 'Mild Strain',
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  return {
    text: 'Ischemic (>1.5)',
    cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  }
}
