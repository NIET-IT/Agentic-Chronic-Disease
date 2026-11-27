'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Droplets,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react'
import { ChronicCareLogo } from '@/components/ui-elements'
import { killClinicianSession } from '@/lib/session'

const WORKSPACE_PAGES = [
  {
    title: 'Clinical Overview',
    href: '/dashboard',
    icon: LayoutDashboard,
    badge: 'Home',
    description: 'Cohort metrics, interactive risk distributions, and recent assessment history.',
  },
  {
    title: 'Patient Registry',
    href: '/dashboard/patients',
    icon: Users,
    badge: 'EHR',
    description: 'Searchable patient roster synchronized with the clinical database.',
  },
  {
    title: 'Risk Predictions',
    href: '/dashboard/predictions',
    icon: Activity,
    badge: 'AI',
    description: 'Run single or dual Diabetes and Coronary Artery Disease predictions.',
  },
  {
    title: 'Clinical Guidelines',
    href: '/dashboard/guidelines',
    icon: BookOpen,
    badge: 'SHAP',
    description: 'Model feature weights, threshold simulation, and ADA / ACC-AHA criteria.',
  },
  {
    title: 'Diagnostic Reports',
    href: '/dashboard/reports',
    icon: FileText,
    badge: 'PDF',
    description: 'Structured clinical consultation summaries formatted for print or PDF export.',
  },
  {
    title: 'Physician Profile',
    href: '/dashboard/profile',
    icon: Settings,
    badge: 'Profile',
    description: 'Manage attending clinician credentials, NPI/license details, and preferences.',
  },
]

export default function HomePage() {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    killClinicianSession()
    const onPageShow = () => {
      killClinicianSession()
    }
    window.addEventListener('pageshow', onPageShow)

    try {
      const saved = localStorage.getItem('chroniccare_theme')
      if (saved === 'dark') {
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

  return (
    <div className="min-h-screen bg-[#f4f5f7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="hover:opacity-90 transition">
            <ChronicCareLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-slate-900 dark:hover:text-white transition">
              Home
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition">
              Features
            </a>
            <a href="#tech-stack" className="hover:text-slate-900 dark:hover:text-white transition">
              Tech Stack
            </a>
            <a href="#about-us" className="hover:text-slate-900 dark:hover:text-white transition">
              About Us
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
            </button>

            <Link
              href="/login"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Clean Editorial Hero */}
        <section id="home" className="scroll-mt-20 mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 shadow-2xs">
                <span className="size-1.5 rounded-full bg-[#0d8b7d]" />
                <span>Evidence-Based Clinical Decision Support</span>
              </div>

              <h1 className="mt-5 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                Agentic AI-Based Chronic Disease{' '}
                <span className="text-[#0f8b92] dark:text-[#2dd4bf]">
                  Early Prediction and Decision-Support System
                </span>
              </h1>

              <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                 A doctor-facing system combining two ML prediction models (diabetes, heart 
disease) with two AI agents — a Decision Agent and a Clinical Guidelines Agent that uses 
Retrieval-Augmented Generation (RAG) over uploaded medical guidelines
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard/predictions"
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-5 py-2.5 text-xs font-medium text-white transition shadow-xs"
                >
                  <span>Start Risk Assessment</span>
                  <ArrowRight className="size-3.5" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
                >
                  <span>Open Clinical Overview</span>
                </Link>
              </div>
            </div>

            {/* Right Visual Hero Card */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[440px] px-3 sm:px-5">
                <div className="relative aspect-[4/4.1] w-full rounded-3xl border border-white/90 dark:border-slate-700/80 shadow-[0_24px_60px_-15px_rgba(14,116,144,0.18)] flex items-center justify-center">
                  {/* Soft Mint-Aqua to Ice-Sky Mesh Card Backdrop & Dot Matrix */}
                  <div
                    className="absolute inset-0 rounded-3xl overflow-hidden dark:opacity-90"
                    style={{
                      background:
                        'radial-gradient(circle at 88% 12%, #9ee6e3 0%, transparent 52%), radial-gradient(circle at 14% 88%, #b3e1fa 0%, transparent 55%), linear-gradient(135deg, #f3fbfb 0%, #e7f6f6 48%, #e4f0f5 100%)',
                    }}
                  >
                    <div
                      className="hidden dark:block absolute inset-0 bg-gradient-to-br from-slate-900/90 via-slate-800/90 to-slate-950/95"
                    />
                    <div
                      className="absolute inset-0 opacity-65 dark:opacity-25"
                      style={{
                        backgroundImage:
                          'radial-gradient(rgba(13, 110, 93, 0.14) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                      }}
                    />
                  </div>

                  {/* Stylized Vector Heart + Crisp White ECG Pulse Waveform */}
                  <svg
                    viewBox="0 0 260 240"
                    className="relative z-10 w-[80%] h-[80%] drop-shadow-[0_14px_28px_rgba(14,116,144,0.16)]"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="heroHeartGrad" x1="10%" y1="10%" x2="90%" y2="95%">
                        <stop offset="0%" stopColor="#a7f3e0" />
                        <stop offset="48%" stopColor="#5ed4e3" />
                        <stop offset="100%" stopColor="#35a9e8" />
                      </linearGradient>
                    </defs>

                    <path
                      d="M130 212 C124 207 34 146 34 84 C34 50 61 24 94 24 C113 24 126 34 130 43 C134 34 147 24 166 24 C199 24 226 50 226 84 C226 146 136 207 130 212 Z"
                      fill="url(#heroHeartGrad)"
                      fillOpacity="0.92"
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth="2.5"
                    />

                    {/* Soft Teal-Blue Shadow Track Under ECG */}
                    <path
                      d="M12 128 L76 128 L90 128 L100 105 L112 162 L127 72 L141 168 L153 114 L164 134 L176 128 L248 128"
                      fill="none"
                      stroke="rgba(14,116,144,0.22)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Crisp White ECG Waveform */}
                    <path
                      d="M12 128 L76 128 L90 128 L100 105 L112 162 L127 72 L141 168 L153 114 L164 134 L176 128 L248 128"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* R-Wave Peak Pulse Dot */}
                    <circle cx="127" cy="72" r="5" fill="#ffffff" />
                  </svg>

                  {/* Top-Left Floating Pill: Diabetes */}
                  <div className="absolute top-[9%] -left-3 sm:-left-6 z-20 flex items-center gap-2.5 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)]">
                    <span className="flex size-6 items-center justify-center rounded-full bg-[#096453] text-white shrink-0">
                      <Droplets className="size-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      Diabetes
                    </span>
                  </div>

                  {/* Upper-Right Floating Pill: Coronary Artery Disease */}
                  <div className="absolute top-[25%] -right-3 sm:-right-6 z-20 flex items-center gap-2.5 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)]">
                    <span className="flex size-6 items-center justify-center rounded-full bg-[#096453] text-white shrink-0">
                      <Activity className="size-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      Coronary Artery Disease
                    </span>
                  </div>

                  {/* Lower-Left Floating Pill: Explainable AI */}
                  <div className="absolute bottom-[23%] -left-3 sm:-left-6 z-20 flex items-center gap-2.5 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)]">
                    <span className="flex size-6 items-center justify-center rounded-full bg-[#096453] text-white shrink-0">
                      <Search className="size-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      Explainable AI
                    </span>
                  </div>

                  {/* Bottom-Right Floating Pill: Guideline-Aligned */}
                  <div className="absolute bottom-[7%] right-2 sm:right-4 z-20 flex items-center gap-2.5 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)]">
                    <span className="flex size-6 items-center justify-center rounded-full bg-[#096453] text-white shrink-0">
                      <ShieldCheck className="size-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      Guideline-Aligned
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Minimal Architecture Summary Strip */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Diabetes Model</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                CDC BRFSS Logistic Pipeline
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                21 health, biometric, and lifestyle features with local attribution.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Cardiac CAD Model</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                Cleveland Coronary Pipeline
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                13 diagnostic vital, ECG, and exercise stress biomarkers.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Audit Persistence</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                PostgreSQL Clinical Database
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Saves patient records, thresholds, and printable consultation reports in PostgreSQL.
              </p>
            </div>
          </div>
        </section>

        {/* Features & Clinical Workspace Modules */}
        <section id="features" className="scroll-mt-20 mx-auto max-w-6xl px-4 sm:px-6 py-10 border-t border-slate-200 dark:border-slate-800">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Features &amp; Clinical Workspace
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              End-to-end screening workflows across patient intake, risk modeling, explainability, and printable reporting.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {WORKSPACE_PAGES.map(({ title, href, icon: Icon, badge, description }) => (
              <Link
                key={href}
                href={href}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-teal-500/60 dark:hover:border-teal-500/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-teal-700 group-hover:text-white dark:group-hover:bg-teal-600 transition-colors">
                      <Icon className="size-4" />
                    </div>
                    <span className="rounded px-2 py-0.5 text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {description}
                  </p>
                </div>

                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400">
                  <span>Open page</span>
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Tech Stack */}
        <section id="tech-stack" className="scroll-mt-20 mx-auto max-w-6xl px-4 sm:px-6 py-10 border-t border-slate-200 dark:border-slate-800">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Tech Stack
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Full-stack architecture built for real-time clinical inference, explainability, and local record persistence.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                layer: 'Frontend UI',
                title: 'Next.js 16 & Tailwind CSS',
                detail: 'App Router workspace with TypeScript, responsive layouts, dark mode, and print-ready consultation reports.',
              },
              {
                layer: 'Backend API',
                title: 'FastAPI & Pydantic',
                detail: 'Validated REST endpoints handling Diabetes, Heart CAD, dual assessments, and threshold simulation.',
              },
              {
                layer: 'ML & Agent Layer',
                title: 'Scikit-Learn & CDSS Agent',
                detail: 'Calibrated Logistic Regression pipelines with feature attribution and guideline-aligned clinical alert rules.',
              },
              {
                layer: 'Data Persistence',
                title: 'PostgreSQL Database',
                detail: 'Structured storage for patient demographics, entered biomarkers, risk predictions, and historical evaluations.',
              },
            ].map((item) => (
              <div
                key={item.layer}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {item.layer}
                </p>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* About Us & Predictive Engines */}
        <section id="about-us" className="scroll-mt-20 mx-auto max-w-6xl px-4 sm:px-6 py-10 border-t border-slate-200 dark:border-slate-800">
          <div className="mb-6 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              About Us
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              ChronicCare AI assists clinicians in early screening and coordinated decision support for co-occurring metabolic and cardiovascular risk using transparent statistical models.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
                  <Activity className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Diabetes / Prediabetes Classifier
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Standardized Logistic Regression • CDC BRFSS Cohort
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Evaluates hypertension, dyslipidemia, BMI, general health status, physical activity, and age bracket to compute calibrated probability alongside ADA diagnostic workup targets.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
                  <HeartPulse className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Coronary Artery Disease (CAD) Classifier
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Imputed &amp; Standardized Pipeline • Cleveland Cohort
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Assesses angina presentation, resting BP, cholesterol, peak heart rate, exercise ST depression, and fluoroscopy vessels aligned with ACC/AHA cardiovascular guidelines.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-5 text-xs text-slate-500 dark:text-slate-400">
          <span>ChronicCare AI • Clinical Decision Support System</span>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition">
              Overview
            </Link>
            <Link href="/dashboard/predictions" className="hover:text-slate-900 dark:hover:text-white transition">
              Risk Predictions
            </Link>
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-white transition">
              Physician Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
