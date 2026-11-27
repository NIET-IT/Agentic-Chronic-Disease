'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  Activity,
  BookOpen,
  FileText,
  Settings,
  X,
  LogOut,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChronicCareLogo } from '@/components/ui-elements'
import { useClinical } from '@/lib/clinical-context'
import { killClinicianSession } from '@/lib/session'

interface ClinicalSidebarProps {
  onClose?: () => void
  collapsed?: boolean
}

export function ClinicalSidebar({ onClose, collapsed = false }: ClinicalSidebarProps) {
  const pathname = usePathname()
  const { backendOnline, apiVersion, signOut } = useClinical()

  const navItems = [
    {
      label: 'Clinical Overview',
      href: '/dashboard',
      icon: LayoutDashboard,
      active: pathname === '/dashboard',
    },
    {
      label: 'Patient Registry',
      href: '/dashboard/patients',
      icon: Users,
      badge: 'EHR',
      active: pathname.startsWith('/dashboard/patients'),
    },
    {
      label: 'Risk Predictions',
      href: '/dashboard/predictions',
      icon: Activity,
      badge: 'AI',
      active: pathname.startsWith('/dashboard/predictions'),
    },
    {
      label: 'Clinical Guidelines',
      href: '/dashboard/guidelines',
      icon: BookOpen,
      badge: 'SHAP',
      active: pathname.startsWith('/dashboard/guidelines'),
    },
    {
      label: 'Diagnostic Reports',
      href: '/dashboard/reports',
      icon: FileText,
      badge: 'PDF',
      active: pathname.startsWith('/dashboard/reports'),
    },
    {
      label: 'Physician Profile',
      href: '/dashboard/profile',
      icon: Settings,
      active: pathname.startsWith('/dashboard/profile'),
    },
  ]

  return (
    <aside
      className={cn(
        'flex h-full flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 transition-all duration-200',
        collapsed ? 'w-[4.5rem] px-2.5' : 'w-72 px-4'
      )}
    >
      <div>
        {/* Brand Header */}
        <div
          className={cn(
            'flex items-center pb-4 border-b border-slate-100 dark:border-slate-800',
            collapsed ? 'justify-center px-0' : 'justify-between px-2'
          )}
        >
          <Link
            href="/"
            onClick={() => {
              killClinicianSession()
              onClose?.()
            }}
            title="ChronicCare AI Home (ends session)"
            className="hover:opacity-90 transition"
          >
            <ChronicCareLogo size="md" iconOnly={collapsed} />
          </Link>

          {onClose && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Section Header */}
        {!collapsed ? (
          <p className="mt-6 mb-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
        ) : (
          <div className="mt-5 mb-2.5" />
        )}

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1.5">
          {navItems.map(({ label, href, icon: Icon, badge, active }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              title={label}
              className={cn(
                'group relative flex items-center rounded-xl text-[15px] font-medium transition-colors',
                collapsed
                  ? 'justify-center px-0 py-3'
                  : 'justify-between px-3.5 py-3 w-full',
                active
                  ? 'bg-teal-50 text-teal-950 dark:bg-teal-950/60 dark:text-teal-100 font-semibold border border-teal-200/80 dark:border-teal-800'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
              )}
            >
              <div className={cn('flex items-center min-w-0', !collapsed && 'gap-3')}>
                <Icon
                  className={cn(
                    'shrink-0',
                    collapsed ? 'size-[22px]' : 'size-5',
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                  )}
                />
                {!collapsed && <span className="truncate">{label}</span>}
              </div>

              {!collapsed && badge && (
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide border shrink-0',
                    active
                      ? 'bg-white dark:bg-teal-900/60 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  )}
                >
                  {badge}
                </span>
              )}

              {/* Hover Label Tooltip in Icon-Only Collapsed Mode */}
              {collapsed && (
                <span className="pointer-events-none hidden group-hover:flex items-center gap-1.5 absolute left-16 z-50 whitespace-nowrap rounded-md bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-white shadow-lg border border-slate-800 dark:border-slate-700">
                  <span>{label}</span>
                  {badge && (
                    <span className="rounded bg-slate-800 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {badge}
                    </span>
                  )}
                </span>
              )}
            </Link>
          ))}
        </nav>
      </div>

      {/* Footer Status & Sign Out */}
      <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
        <div
          title={backendOnline ? `API Connected${apiVersion ? ` (v${apiVersion})` : ''}` : 'API Offline'}
          className={cn(
            'flex items-center rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800',
            collapsed ? 'justify-center py-2.5 px-0' : 'justify-between px-3.5 py-2.5'
          )}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'size-2.5 rounded-full shrink-0',
                backendOnline ? 'bg-emerald-500' : 'bg-amber-500'
              )}
            />
            {!collapsed && (
              <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                {backendOnline ? 'API Connected' : 'API Offline'}
              </span>
            )}
          </div>
          {!collapsed && apiVersion && (
            <span className="text-xs font-mono text-slate-400">v{apiVersion}</span>
          )}
        </div>

        <button
          type="button"
          onClick={signOut}
          title="Sign Out"
          className={cn(
            'flex w-full items-center rounded-xl py-2.5 text-[13px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer',
            collapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
          )}
        >
          <LogOut className="size-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  )
}
