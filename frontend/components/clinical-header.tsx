'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Sun, Moon, ChevronRight, UserRound } from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'

interface ClinicalHeaderProps {
  onToggleSidebar: () => void
}

export function ClinicalHeader({ onToggleSidebar }: ClinicalHeaderProps) {
  const pathname = usePathname()
  const { doctor, dark, toggleDark } = useClinical()

  const getPageTitle = () => {
    if (pathname === '/dashboard') return 'Clinical Overview'
    if (pathname.startsWith('/dashboard/patients')) return 'Patient Registry'
    if (pathname.startsWith('/dashboard/predictions')) return 'Risk Predictions'
    if (pathname.startsWith('/dashboard/guidelines')) return 'Clinical Guidelines'
    if (pathname.startsWith('/dashboard/reports')) return 'Diagnostic Reports'
    if (pathname.startsWith('/dashboard/profile')) return 'Physician Profile'
    return 'Clinical Workspace'
  }

  const initials = doctor.name
    ? doctor.name
      .replace(/^(Dr\.|Doctor)\s*/i, '')
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    : ''

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 sm:px-6 backdrop-blur-sm transition-colors">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs">
          <Link
            href="/dashboard"
            className="hidden sm:inline text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            ChronicCare AI
          </Link>
          <ChevronRight className="hidden sm:inline size-3.5 text-slate-300 dark:text-slate-600" />
          <span className="font-semibold text-slate-900 dark:text-white text-sm">
            {getPageTitle()}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          onClick={toggleDark}
          className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label="Toggle color theme"
          title={dark ? 'Light theme' : 'Dark theme'}
        >
          {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
        </button>

        <Link
          href="/dashboard/profile"
          className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-800 pl-3 hover:opacity-85 transition"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-teal-700 dark:bg-teal-600 text-[11px] font-semibold text-white">
            {initials || <UserRound className="size-3.5" />}
          </span>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-medium text-slate-900 dark:text-white">
              {doctor.name || 'Set Profile'}
            </p>
            {doctor.licenseId && (
              <p className="text-[11px] text-slate-400 font-mono">
                {doctor.licenseId}
              </p>
            )}
          </div>
        </Link>
      </div>
    </header>
  )
}
