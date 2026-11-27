'use client'

import React, { useEffect, useState } from 'react'
import { Check, LogOut, RefreshCw, Sun, Moon, UserRound } from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'
import { cn } from '@/lib/utils'

export default function ProfilePage() {
  const {
    doctor,
    updateDoctor,
    signOut,
    dark,
    toggleDark,
    backendOnline,
    databaseStatus,
    checkBackendHealth,
  } = useClinical()

  const [name, setName] = useState(doctor.name)
  const [email, setEmail] = useState(doctor.email)
  const [licenseId, setLicenseId] = useState(doctor.licenseId)
  const [specialty, setSpecialty] = useState(doctor.specialty)
  const [hospital, setHospital] = useState(doctor.hospital)
  const [savedNotice, setSavedNotice] = useState(false)
  const [checkingApi, setCheckingApi] = useState(false)

  useEffect(() => {
    setName(doctor.name)
    setEmail(doctor.email)
    setLicenseId(doctor.licenseId)
    setSpecialty(doctor.specialty)
    setHospital(doctor.hospital)
  }, [doctor])

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    updateDoctor({
      name: name.trim(),
      email: email.trim(),
      licenseId: licenseId.trim(),
      specialty: specialty.trim(),
      hospital: hospital.trim(),
    })
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 3000)
  }

  const handleTestConnection = async () => {
    setCheckingApi(true)
    await checkBackendHealth()
    setCheckingApi(false)
  }

  const initials = (name || doctor.name || '')
    .replace(/^(Dr\.|Doctor)\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Physician Profile
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure clinician credentials displayed on diagnostic consultation reports.
          </p>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-zinc-100 hover:text-zinc-900 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 transition self-start sm:self-auto"
        >
          <LogOut className="size-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Credentials Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <span className="flex size-12 items-center justify-center rounded-xl bg-teal-700 dark:bg-teal-600 text-base font-semibold text-white shrink-0">
            {initials || <UserRound className="size-5" />}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {doctor.name || 'Clinician Profile Not Set'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {doctor.specialty || 'Specialty not specified'}
              {doctor.licenseId ? ` • ${doctor.licenseId}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Physician Full Name
            </label>
            <input
              type="text"
              required
              placeholder="Enter physician full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Medical License / NPI
            </label>
            <input
              type="text"
              required
              placeholder="Enter license number"
              value={licenseId}
              onChange={(e) => setLicenseId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Institutional Email
            </label>
            <input
              type="email"
              required
              placeholder="Enter your email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Clinical Specialty
            </label>
            <input
              type="text"
              required
              placeholder="Enter specialty"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Hospital / Institution Affiliation
            </label>
            <input
              type="text"
              required
              placeholder="Enter institution name"
              value={hospital}
              onChange={(e) => setHospital(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="size-3.5" />
              Credentials saved
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            className="rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition"
          >
            Save Changes
          </button>
        </div>
      </form>

      {/* Workspace Settings & System Connectivity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Interface Theme
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Currently using {dark ? 'Dark' : 'Light'} clinical palette
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDark}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {dark ? <Sun className="size-3.5 text-amber-400" /> : <Moon className="size-3.5" />}
            <span>{dark ? 'Switch to Light' : 'Switch to Dark'}</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              FastAPI Inference Server
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Status: {backendOnline ? (databaseStatus ? `Online (${databaseStatus})` : 'Online (Connected)') : 'Offline'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={checkingApi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={cn('size-3.5', checkingApi && 'animate-spin')} />
            <span>Check</span>
          </button>
        </div>
      </div>
    </main>
  )
}
