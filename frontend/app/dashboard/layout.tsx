'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ClinicalProvider } from '@/lib/clinical-context'
import { ClinicalSidebar } from '@/components/clinical-sidebar'
import { ClinicalHeader } from '@/components/clinical-header'
import { isClinicianSessionActive } from '@/lib/session'
import { cn } from '@/lib/utils'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  useEffect(() => {
    const checkSession = () => {
      if (!isClinicianSessionActive()) {
        setSessionReady(false)
        router.replace('/login')
        return false
      }
      setSessionReady(true)
      return true
    }

    checkSession()

    try {
      const saved = localStorage.getItem('chroniccare_sidebar_collapsed')
      if (saved === 'true') {
        setSidebarCollapsed(true)
      }
    } catch { }

    const onPageShow = () => {
      checkSession()
    }
    const onStorage = () => {
      checkSession()
    }
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('storage', onStorage)
    }
  }, [router])

  if (!sessionReady) {
    return <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950" />
  }

  const toggleCollapseDesktop = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('chroniccare_sidebar_collapsed', String(next))
      } catch { }
      return next
    })
  }

  return (
    <ClinicalProvider>
      <div className="flex min-h-screen bg-[#f4f5f7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        {/* Desktop Sidebar (collapses to compact icon rail keeping all symbols visible) */}
        <div
          className={cn(
            'hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 z-40 transition-all duration-200 overflow-visible',
            sidebarCollapsed ? 'lg:w-[4.5rem]' : 'lg:w-72'
          )}
        >
          <ClinicalSidebar collapsed={sidebarCollapsed} />
        </div>

        {/* Centered Sidebar Edge Toggle Arrow Button */}
        <button
          type="button"
          onClick={toggleCollapseDesktop}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar to icon rail'}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar (Full workspace)'}
          style={{ left: sidebarCollapsed ? '4.5rem' : '18rem' }}
          className="no-print hidden lg:flex items-center justify-center fixed top-1/2 -translate-y-1/2 z-50 h-11 w-5 rounded-r-lg border border-l-0 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-teal-700 hover:bg-teal-50/70 dark:text-slate-400 dark:hover:text-teal-400 shadow-xs transition-all duration-200 cursor-pointer"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="size-3.5" />
          ) : (
            <ChevronLeft className="size-3.5" />
          )}
        </button>

        {/* Mobile Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative flex w-72 flex-col bg-white dark:bg-slate-900 shadow-xl">
              <ClinicalSidebar onClose={() => setMobileSidebarOpen(false)} />
            </div>
          </div>
        )}

        {/* Workspace Column */}
        <div
          className={cn(
            'flex flex-1 flex-col min-h-screen transition-all duration-200',
            sidebarCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-72'
          )}
        >
          <ClinicalHeader onToggleSidebar={() => setMobileSidebarOpen(true)} />
          <div className="flex-1 pb-12">{children}</div>
        </div>
      </div>
    </ClinicalProvider>
  )
}
