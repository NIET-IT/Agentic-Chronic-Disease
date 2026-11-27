'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  EyeOff,
  FileClock,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { ChronicCareLogo } from '@/components/ui-elements'
import {
  AdminAuditLogItem,
  AdminClinicianItem,
  AdminOverviewResponse,
  ApiHttpError,
  internalAdminApi,
} from '@/lib/api'
import { cn } from '@/lib/utils'

const ADMIN_TOKEN_STORAGE_KEY = 'chroniccare_admin_token'

function formatTimestamp(iso?: string): string {
  if (!iso) return '—'
  const dt = new Date(iso)
  if (isNaN(dt.getTime())) return iso
  return dt.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function actionBadgeClass(action: string): string {
  if (action.includes('FAILED') || action.includes('DELETED') || action.includes('REJECTED')) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
  }
  if (action.includes('PENDING') || action.includes('BLOCKED')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
  }
  if (action.includes('CREATED') || action.includes('SIGNUP') || action.includes('APPROVED')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
  }
  return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800'
}

function approvalBadgeClass(status: string): string {
  if (status === 'approved') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
  }
  if (status === 'rejected') {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
  }
  return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
}

function approvalStatusLabel(status: string): string {
  if (status === 'approved') return 'Approved'
  if (status === 'rejected') return 'Rejected'
  return 'Pending Approval'
}

export default function InternalAdminPage() {
  const [dark, setDark] = useState(false)
  const [adminToken, setAdminToken] = useState('')
  const [hydrated, setHydrated] = useState(false)

  // Passcode gate state
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [authError, setAuthError] = useState('')

  // Workspace state
  const [activeTab, setActiveTab] = useState<'console' | 'clinicians' | 'audit'>('console')
  const [loadingData, setLoadingData] = useState(false)
  const [dataError, setDataError] = useState('')
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null)
  const [clinicians, setClinicians] = useState<AdminClinicianItem[]>([])
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([])

  // Clinicians controls
  const [clinicianSearch, setClinicianSearch] = useState('')
  const [clinicianStatusFilter, setClinicianStatusFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('all')
  const [reviewingId, setReviewingId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newLicenseId, setNewLicenseId] = useState('')
  const [newSpecialty, setNewSpecialty] = useState('')
  const [newHospital, setNewHospital] = useState('')
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  // Audit controls
  const [auditActionFilter, setAuditActionFilter] = useState('')
  const [auditSearch, setAuditSearch] = useState('')

  const lockConsole = useCallback(() => {
    try {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY)
    } catch {}
    setAdminToken('')
    setPasscode('')
    setOverview(null)
    setClinicians([])
    setAuditLogs([])
    setDataError('')
  }, [])

  const fetchAdminData = useCallback(
    async (token: string) => {
      if (!token) return
      setLoadingData(true)
      setDataError('')
      try {
        const [ovRes, clinRes, auditRes] = await Promise.all([
          internalAdminApi.overview(token),
          internalAdminApi.listClinicians(token),
          internalAdminApi.listAuditLogs(token),
        ])
        setOverview(ovRes)
        setClinicians(Array.isArray(clinRes?.items) ? clinRes.items : [])
        setAuditLogs(Array.isArray(auditRes?.items) ? auditRes.items : [])
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 401) {
          lockConsole()
          setAuthError('Admin session expired or passcode changed. Please sign in again.')
          return
        }
        setDataError(
          err instanceof Error
            ? err.message
            : 'Unable to reach the FastAPI internal admin endpoints.'
        )
      } finally {
        setLoadingData(false)
      }
    },
    [lockConsole]
  )

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('chroniccare_theme')
      if (savedTheme === 'dark') {
        setDark(true)
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      const savedToken = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || ''
      if (savedToken) {
        setAdminToken(savedToken)
      }
    } catch {}
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated && adminToken) {
      fetchAdminData(adminToken)
    }
  }, [hydrated, adminToken, fetchAdminData])

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev
      if (next) {
        document.documentElement.classList.add('dark')
        localStorage.setItem('chroniccare_theme', 'dark')
      } else {
        document.documentElement.classList.remove('dark')
        localStorage.setItem('chroniccare_theme', 'light')
      }
      return next
    })
  }

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    if (!passcode.trim()) {
      setAuthError('Please enter the internal admin passcode.')
      return
    }

    setVerifying(true)
    try {
      const res = await internalAdminApi.verifyPasscode(passcode.trim())
      if (res?.token) {
        try {
          sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.token)
        } catch {}
        setAdminToken(res.token)
        setPasscode('')
      }
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setAuthError(err.message)
      } else {
        setAuthError('Unable to reach FastAPI server. Verify the backend is running.')
      }
    } finally {
      setVerifying(false)
    }
  }

  const handleCreateClinician = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError('')
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 6) {
      setCreateError('Full name, valid email, and password (min 6 chars) are required.')
      return
    }
    setCreating(true)
    try {
      await internalAdminApi.createClinician(adminToken, {
        name: newName.trim(),
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        license_id: newLicenseId.trim() || undefined,
        specialty: newSpecialty.trim() || undefined,
        hospital: newHospital.trim() || undefined,
      })
      setShowCreateModal(false)
      setNewName('')
      setNewEmail('')
      setNewPassword('')
      setNewLicenseId('')
      setNewSpecialty('')
      setNewHospital('')
      await fetchAdminData(adminToken)
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        lockConsole()
        setAuthError('Admin session expired. Please authenticate again.')
        return
      }
      setCreateError(err instanceof Error ? err.message : 'Failed to create clinician account.')
    } finally {
      setCreating(false)
    }
  }

  const handleReviewClinician = async (
    id: number,
    decision: 'approved' | 'rejected' | 'pending'
  ) => {
    setReviewingId(id)
    setDataError('')
    try {
      await internalAdminApi.updateClinicianApproval(adminToken, id, decision)
      await fetchAdminData(adminToken)
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        lockConsole()
        setAuthError('Admin session expired. Please authenticate again.')
        return
      }
      setDataError(err instanceof Error ? err.message : 'Failed to update approval status.')
    } finally {
      setReviewingId(null)
    }
  }

  const handleDeleteClinician = async (id: number) => {
    setDeletingId(id)
    try {
      await internalAdminApi.deleteClinician(adminToken, id)
      setConfirmDeleteId(null)
      await fetchAdminData(adminToken)
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        lockConsole()
        setAuthError('Admin session expired. Please authenticate again.')
        return
      }
      setDataError(err instanceof Error ? err.message : 'Failed to delete clinician.')
    } finally {
      setDeletingId(null)
    }
  }

  const pendingCount = useMemo(
    () => clinicians.filter((c) => c.approval_status === 'pending').length,
    [clinicians]
  )

  const filteredClinicians = useMemo(() => {
    const q = clinicianSearch.trim().toLowerCase()
    return clinicians.filter((c) => {
      if (clinicianStatusFilter !== 'all' && c.approval_status !== clinicianStatusFilter) {
        return false
      }
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.license_id || '').toLowerCase().includes(q) ||
        (c.specialty || '').toLowerCase().includes(q) ||
        (c.hospital || '').toLowerCase().includes(q)
      )
    })
  }, [clinicians, clinicianSearch, clinicianStatusFilter])

  const uniqueActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.action))),
    [auditLogs]
  )

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase()
    return auditLogs.filter((item) => {
      if (auditActionFilter && item.action !== auditActionFilter) {
        return false
      }
      if (!q) return true
      const detailsText =
        typeof item.details === 'string'
          ? item.details
          : item.details
            ? JSON.stringify(item.details)
            : ''
      return (
        item.action.toLowerCase().includes(q) ||
        item.entity_type.toLowerCase().includes(q) ||
        item.entity_id.toLowerCase().includes(q) ||
        detailsText.toLowerCase().includes(q)
      )
    })
  }, [auditLogs, auditActionFilter, auditSearch])

  const totalRiskCount = useMemo(() => {
    if (!overview) return 0
    return (
      overview.risk_distribution.high +
      overview.risk_distribution.moderate +
      overview.risk_distribution.low
    )
  }, [overview])

  if (!hydrated) {
    return <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950" />
  }

  // Passcode Authentication Gate
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950 flex flex-col justify-center items-center px-4 py-10 transition-colors">
        <div className="w-full max-w-md space-y-5">
          <div className="flex items-center justify-between px-1">
            <Link href="/" className="hover:opacity-90 transition">
              <ChronicCareLogo size="md" />
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="size-3.5" />
                <span>Home</span>
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Toggle color theme"
              >
                {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.1)] space-y-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400 border border-teal-200/70 dark:border-teal-800 shrink-0">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h1 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                  Internal Admin Console
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Protected by server passcode configured in <code className="font-mono">.env</code>
                </p>
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyPasscode} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Admin Passcode *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    required
                    autoFocus
                    placeholder="Enter ADMIN_PASSCODE"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-9 py-2.5 text-xs font-mono text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode(!showPasscode)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  >
                    {showPasscode ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2.5 text-xs font-medium text-white transition disabled:opacity-60 shadow-xs cursor-pointer"
              >
                {verifying ? 'Verifying Passcode...' : 'Unlock Admin Console'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="hover:opacity-90 transition">
              <ChronicCareLogo size="sm" />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 text-[11px] font-medium text-teal-800 dark:text-teal-300">
              <ShieldCheck className="size-3" />
              Internal Admin
            </span>
          </div>

          <div className="flex items-center gap-2">
            {overview && (
              <span
                className={cn(
                  'hidden md:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                  overview.health.database_status.startsWith('connected')
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    overview.health.database_status.startsWith('connected')
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                  )}
                />
                {overview.health.database_status}
              </span>
            )}

            <button
              type="button"
              onClick={() => fetchAdminData(adminToken)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <RefreshCw className={cn('size-3.5', loadingData && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
            </button>

            <button
              type="button"
              onClick={lockConsole}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 space-y-6">
        {/* Title & Tab Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              Internal Administration
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Live PostgreSQL telemetry, API/ML diagnostics, registered clinicians, and audit logs.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs font-medium self-start sm:self-auto">
            {[
              { key: 'console', label: 'System & DB Console', icon: Database, badge: 0 },
              {
                key: 'clinicians',
                label: `Clinicians & Approvals (${clinicians.length})`,
                icon: Users,
                badge: pendingCount,
              },
              {
                key: 'audit',
                label: `Audit Logs (${auditLogs.length})`,
                icon: FileClock,
                badge: 0,
              },
            ].map(({ key, label, icon: Icon, badge }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key as 'console' | 'clinicians' | 'audit')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer',
                  activeTab === key
                    ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                <Icon className="size-3.5" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-amber-500 text-white px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums">
                    {badge} pending
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {dataError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{dataError}</span>
          </div>
        )}

        {/* TAB 1: SYSTEM & DB CONSOLE */}
        {activeTab === 'console' && (
          <div className="space-y-6">
            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Database</span>
                  <Database className="size-4 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-2 text-base font-semibold uppercase text-slate-900 dark:text-white">
                  {overview ? overview.health.database_backend : '—'}
                </p>
                <p className="mt-1 text-[11px] text-slate-400 truncate">
                  {overview ? overview.health.database_status : 'Checking...'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setClinicianStatusFilter('pending')
                  setActiveTab('clinicians')
                }}
                className={cn(
                  'text-left rounded-xl border bg-white dark:bg-slate-900 p-4 transition cursor-pointer',
                  pendingCount > 0
                    ? 'border-amber-300 dark:border-amber-800 hover:border-amber-400'
                    : 'border-slate-200 dark:border-slate-800 hover:border-teal-500/70'
                )}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Pending Approvals</span>
                  <Clock className={cn('size-4', pendingCount > 0 ? 'text-amber-500' : 'text-teal-700 dark:text-teal-400')} />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {overview ? overview.counts.pending_approvals : pendingCount}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {pendingCount > 0 ? 'Click to review queue' : 'All reviewed'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClinicianStatusFilter('all')
                  setActiveTab('clinicians')
                }}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500/70 transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Clinicians</span>
                  <Users className="size-4 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {overview ? overview.counts.clinicians : 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Registered accounts</p>
              </button>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Patients</span>
                  <Activity className="size-4 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {overview ? overview.counts.patients : 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">EHR patient rows</p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Assessments</span>
                  <Server className="size-4 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {overview ? overview.counts.assessments : 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Dual panels: {overview ? overview.counts.comprehensive_assessments : 0}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500/70 transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Audit Events</span>
                  <FileClock className="size-4 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {overview ? overview.counts.audit_logs : 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Click to inspect logs</p>
              </button>
            </div>

            {/* Schema Telemetry & ML Engine Health */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Database Table Record Counts
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Live row telemetry across persistent schema tables
                  </p>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {overview
                    ? [
                        { table: 'patients', count: overview.counts.patients },
                        { table: 'clinicians', count: overview.counts.clinicians },
                        { table: 'assessments', count: overview.counts.assessments },
                        {
                          table: 'comprehensive_assessments',
                          count: overview.counts.comprehensive_assessments,
                        },
                        { table: 'audit_logs', count: overview.counts.audit_logs },
                      ].map((row) => (
                        <div key={row.table} className="flex items-center justify-between py-2.5">
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {row.table}
                          </span>
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                            {row.count}
                          </span>
                        </div>
                      ))
                    : null}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Risk Stratification Breakdown
                  </p>
                  {totalRiskCount === 0 ? (
                    <p className="text-xs text-slate-400">
                      No assessments stored in database yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {[
                        {
                          label: 'High',
                          value: overview?.risk_distribution.high ?? 0,
                          dot: 'bg-rose-500',
                        },
                        {
                          label: 'Moderate',
                          value: overview?.risk_distribution.moderate ?? 0,
                          dot: 'bg-amber-500',
                        },
                        {
                          label: 'Low',
                          value: overview?.risk_distribution.low ?? 0,
                          dot: 'bg-emerald-500',
                        },
                      ].map((tier) => (
                        <div
                          key={tier.label}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className={cn('size-2 rounded-full', tier.dot)} />
                            <span>{tier.label}</span>
                          </div>
                          <p className="mt-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                            {tier.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    API, ML Models &amp; Security Diagnostics
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Active FastAPI service configuration and pipeline runtime
                  </p>
                </div>

                {overview ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-slate-500 dark:text-slate-400">Service Health</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                        <Check className="size-3.5" />
                        {overview.health.status} (v{overview.health.version})
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-slate-500 dark:text-slate-400">Diabetes Model</span>
                      <span className="text-right font-medium text-slate-900 dark:text-white">
                        {overview.health.diabetes_model}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-slate-500 dark:text-slate-400">Heart CAD Model</span>
                      <span className="text-right font-medium text-slate-900 dark:text-white">
                        {overview.health.heart_disease_model}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-slate-500 dark:text-slate-400">Passcode Guard</span>
                      <span className="font-mono text-teal-700 dark:text-teal-400">
                        {overview.health.admin_passcode_configured ? '.env ADMIN_PASSCODE active' : 'Unconfigured'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-slate-500 dark:text-slate-400">Last Telemetry Sync</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {formatTimestamp(overview.health.server_time)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-4">Loading runtime telemetry...</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLINICIAN MANAGEMENT & APPROVAL QUEUE */}
        {activeTab === 'clinicians' && (
          <div className="space-y-4">
            {pendingCount > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                  <Clock className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>{pendingCount}</strong> clinician{' '}
                    {pendingCount === 1 ? 'registration awaits' : 'registrations await'} admin
                    approval before sign-in access is granted.
                  </span>
                </div>
                {clinicianStatusFilter !== 'pending' && (
                  <button
                    type="button"
                    onClick={() => setClinicianStatusFilter('pending')}
                    className="font-semibold text-amber-800 dark:text-amber-300 hover:underline self-start sm:self-auto cursor-pointer"
                  >
                    Filter Pending Only
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={clinicianSearch}
                    onChange={(e) => setClinicianSearch(e.target.value)}
                    placeholder="Search clinician name, email, license..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs font-medium self-start sm:self-auto">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'pending', label: `Pending (${pendingCount})` },
                    { key: 'approved', label: 'Approved' },
                    { key: 'rejected', label: 'Rejected' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setClinicianStatusFilter(
                          opt.key as 'all' | 'pending' | 'approved' | 'rejected'
                        )
                      }
                      className={cn(
                        'rounded-md px-2.5 py-1 transition-colors cursor-pointer',
                        clinicianStatusFilter === opt.key
                          ? 'bg-teal-700 text-white dark:bg-teal-600'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCreateError('')
                  setShowCreateModal(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3.5 py-2 text-xs font-medium text-white transition self-start lg:self-auto cursor-pointer"
              >
                <UserPlus className="size-3.5" />
                <span>Add Clinician</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">ID</th>
                      <th className="px-5 py-3.5">Clinician</th>
                      <th className="px-5 py-3.5">Email</th>
                      <th className="px-5 py-3.5">License / Specialty</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Created</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredClinicians.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                          {clinicians.length === 0
                            ? 'No clinician accounts registered yet.'
                            : 'No clinicians match your filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredClinicians.map((c) => (
                        <tr
                          key={c.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono text-slate-500">#{c.id}</td>
                          <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                            {c.name}
                            {c.hospital && (
                              <span className="block text-[11px] font-normal text-slate-400">
                                {c.hospital}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-slate-700 dark:text-slate-300">
                            {c.email}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                            {c.license_id || c.specialty ? (
                              <>
                                {c.license_id && (
                                  <span className="font-mono text-teal-700 dark:text-teal-400">
                                    {c.license_id}
                                  </span>
                                )}
                                {c.license_id && c.specialty ? ' • ' : ''}
                                {c.specialty}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
                                approvalBadgeClass(c.approval_status)
                              )}
                            >
                              {approvalStatusLabel(c.approval_status)}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatTimestamp(c.created_at)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {confirmDeleteId === c.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === c.id}
                                  onClick={() => handleDeleteClinician(c.id)}
                                  className="rounded-md bg-rose-600 hover:bg-rose-700 px-2.5 py-1 text-[11px] font-medium text-white transition cursor-pointer disabled:opacity-50"
                                >
                                  {deletingId === c.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {c.approval_status !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={reviewingId === c.id}
                                    onClick={() => handleReviewClinician(c.id, 'approved')}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white transition cursor-pointer disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="size-3" />
                                    <span>Approve</span>
                                  </button>
                                )}
                                {c.approval_status === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={reviewingId === c.id}
                                    onClick={() => handleReviewClinician(c.id, 'rejected')}
                                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition cursor-pointer disabled:opacity-50"
                                  >
                                    <XCircle className="size-3" />
                                    <span>Reject</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(c.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                                  title="Delete account"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search entity ID, action, or details..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="">All Actions</option>
                {uniqueActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Event</th>
                      <th className="px-5 py-3.5">Action</th>
                      <th className="px-5 py-3.5">Target</th>
                      <th className="px-5 py-3.5">Details</th>
                      <th className="px-5 py-3.5">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                          No audit log events recorded yet.
                        </td>
                      </tr>
                    ) : (
                      filteredAuditLogs.map((log) => (
                        <tr
                          key={log.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono text-slate-500">#{log.id}</td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                                actionBadgeClass(log.action)
                              )}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-slate-700 dark:text-slate-300">
                            <span className="text-slate-400">{log.entity_type}:</span>{' '}
                            {log.entity_id}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">
                            {log.details
                              ? typeof log.details === 'string'
                                ? log.details
                                : JSON.stringify(log.details)
                              : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatTimestamp(log.created_at)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Add Clinician Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add Clinician Account
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreateClinician} className="mt-4 space-y-3.5">
              {createError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter physician full name"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter your email Address"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    License / NPI
                  </label>
                  <input
                    type="text"
                    value={newLicenseId}
                    onChange={(e) => setNewLicenseId(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Specialty
                  </label>
                  <input
                    type="text"
                    value={newSpecialty}
                    onChange={(e) => setNewSpecialty(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Hospital / Institution
                </label>
                <input
                  type="text"
                  value={newHospital}
                  onChange={(e) => setNewHospital(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
