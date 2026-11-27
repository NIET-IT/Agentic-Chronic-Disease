'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Stethoscope,
  Sun,
  UserRound,
} from 'lucide-react'
import { ChronicCareLogo } from '@/components/ui-elements'
import { ApiHttpError, patientApi } from '@/lib/api'
import { killClinicianSession, startClinicianSession } from '@/lib/session'
import { cn } from '@/lib/utils'

function formatDoctorName(rawName: string): string {
  const clean = rawName.trim()
  if (!clean) return ''
  return /^dr\./i.test(clean) ? clean : `Dr. ${clean}`
}

export function AuthPortal({
  initialMode = 'signin',
}: {
  initialMode?: 'signin' | 'signup'
}) {
  const router = useRouter()
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode)
  const [dark, setDark] = useState(false)

  // Shared credentials
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Sign-Up fields (all empty by default, no demo values)
  const [fullName, setFullName] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [licenseId, setLicenseId] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [hospital, setHospital] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [pendingApprovalEmail, setPendingApprovalEmail] = useState('')

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    killClinicianSession()
    const onPageShow = () => {
      killClinicianSession()
    }
    window.addEventListener('pageshow', onPageShow)

    try {
      const savedTheme = localStorage.getItem('chroniccare_theme')
      if (savedTheme === 'dark') {
        setDark(true)
        document.documentElement.classList.add('dark')
      }
    } catch { }

    return () => {
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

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

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode)
    setErrorMsg('')
    if (nextMode === 'signup') {
      setPendingApprovalEmail('')
    }
  }

  const persistSession = (profile: {
    name: string
    email: string
    licenseId?: string
    specialty?: string
    hospital?: string
  }) => {
    startClinicianSession(profile)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid institutional email address.')
      return
    }

    if (mode === 'signup') {
      const formattedName = formatDoctorName(fullName)
      if (!formattedName || fullName.trim().length < 2) {
        setErrorMsg('Please enter your full name.')
        return
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.')
        return
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match. Please verify both fields.')
        return
      }

      setLoading(true)
      setPendingApprovalEmail('')
      try {
        const res = await patientApi.signup({
          name: formattedName,
          email: cleanEmail,
          password,
          license_id: licenseId.trim() || undefined,
          specialty: specialty.trim() || undefined,
          hospital: hospital.trim() || undefined,
        })
        if (
          res?.approval_status === 'pending' ||
          res?.status === 'pending_approval' ||
          res?.doctor?.approval_status === 'pending'
        ) {
          setPendingApprovalEmail(cleanEmail)
          setPassword('')
          setConfirmPassword('')
          setFullName('')
          setLicenseId('')
          setSpecialty('')
          setHospital('')
          setMode('signin')
          return
        }

        const doctor = res?.doctor || {
          name: formattedName,
          email: cleanEmail,
          licenseId: licenseId.trim(),
          specialty: specialty.trim(),
          hospital: hospital.trim(),
        }
        persistSession(doctor)
        router.push('/dashboard')
        return
      } catch (err) {
        if (err instanceof ApiHttpError) {
          setErrorMsg(err.message)
        } else {
          setErrorMsg(
            'Unable to submit registration — ensure the FastAPI backend is running so your account can enter admin approval.'
          )
        }
      } finally {
        setLoading(false)
      }
    } else {
      if (!password) {
        setErrorMsg('Please enter your password.')
        return
      }

      setLoading(true)
      try {
        const res = await patientApi.login({
          email: cleanEmail,
          password,
        })
        const doctor = res?.doctor || {
          name: formatDoctorName(cleanEmail.split('@')[0]),
          email: cleanEmail,
          licenseId: '',
          specialty: '',
          hospital: '',
        }
        persistSession(doctor)
        router.push('/dashboard')
        return
      } catch (err) {
        if (err instanceof ApiHttpError) {
          setErrorMsg(err.message)
        } else {
          setErrorMsg('Unable to verify credentials while FastAPI server is unreachable.')
        }
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950 flex flex-col justify-center items-center px-4 py-8 sm:py-12 transition-colors">
      <div
        className={cn(
          'w-full space-y-5 transition-all',
          mode === 'signup' ? 'max-w-lg' : 'max-w-md'
        )}
      >
        {/* Top Centered Brand & Navigation */}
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
              title={dark ? 'Light theme' : 'Dark theme'}
            >
              {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
            </button>
          </div>
        </div>

        {/* Centered Sign In / Sign Up Card */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.1)] space-y-6">
          {/* Segmented Switcher */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={cn(
                'rounded-lg py-2 text-xs font-medium transition cursor-pointer text-center',
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={cn(
                'rounded-lg py-2 text-xs font-medium transition cursor-pointer text-center',
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              Sign Up
            </button>
          </div>

          {/* Active Mode Heading */}
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
              {mode === 'signin' ? 'Sign in to your account' : 'Create clinician account'}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'signin'
                ? 'Enter your institutional email and password to open the clinical dashboard.'
                : 'Register your attending physician profile and credentials for assessments and reports.'}
            </p>
          </div>

          <div className="space-y-4">

            {pendingApprovalEmail && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200 flex items-start gap-2.5">
                <Clock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1">
                  <p className="font-semibold">Registration Submitted — Pending Admin Approval</p>
                  <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                    Your account (<span className="font-mono">{pendingApprovalEmail}</span>) has been sent to the{' '}
                    <span className="font-medium">Internal Admin</span> approval queue. Sign in once approved.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <UserRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="Enter physician full name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Institutional Email *
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type="email"
                          required
                          placeholder="Enter your email Address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Medical License / NPI
                      </label>
                      <div className="relative">
                        <BadgeCheck className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="License / NPI (optional)"
                          value={licenseId}
                          onChange={(e) => setLicenseId(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Clinical Specialty
                      </label>
                      <div className="relative">
                        <Stethoscope className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Specialty (optional)"
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Hospital / Institution
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Hospital or clinic name (optional)"
                        value={hospital}
                        onChange={(e) => setHospital(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password *
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="Min. 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-9 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-9 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Institutional Email *
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="email"
                        required
                        placeholder="Enter your email Address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Password *
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-9 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2.5 text-xs font-medium text-white transition disabled:opacity-60 shadow-xs cursor-pointer mt-2"
              >
                <span>
                  {loading
                    ? mode === 'signin'
                      ? 'Verifying credentials...'
                      : 'Creating account...'
                    : mode === 'signin'
                      ? 'Sign In to Workspace'
                      : 'Create Account & Enter Workspace'}
                </span>
                <ArrowRight className="size-3.5" />
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {mode === 'signin' ? 'New to ChronicCare AI?' : 'Already registered?'}
            </span>
            <button
              type="button"
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              {mode === 'signin' ? 'Create an account' : 'Sign in instead'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
