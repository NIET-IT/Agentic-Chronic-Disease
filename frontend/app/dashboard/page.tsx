'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowUpRight,
  Check,
  ChevronRight,
  FileText,
  HeartPulse,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
  X,
} from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'
import { patientApi, AssessmentItem } from '@/lib/api'
import { ProbabilityDial, RiskTierBadge } from '@/components/ui-elements'
import { cn } from '@/lib/utils'

export default function OverviewPage() {
  const router = useRouter()
  const {
    doctor,
    backendOnline,
    databaseStatus,
    patientRegistry,
    assessmentsList,
    loadingHistory,
    loadHistory,
    setSelectedReportPatientId,
  } = useClinical()

  const [searchQuery, setSearchQuery] = useState('')
  const [tierFilter, setTierFilter] = useState<'all' | 'high' | 'moderate' | 'low'>('all')
  const [conditionFilter, setConditionFilter] = useState<'all' | 'diabetes' | 'heart'>('all')

  // Slide-over inspection state
  const [selectedAssessment, setSelectedAssessment] = useState<any | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const stats = useMemo(() => {
    const total = assessmentsList.length
    const high = assessmentsList.filter((a) => a.risk_tier?.toLowerCase() === 'high').length
    const moderate = assessmentsList.filter((a) => a.risk_tier?.toLowerCase() === 'moderate').length
    const low = assessmentsList.filter((a) => a.risk_tier?.toLowerCase() === 'low').length
    const dia = assessmentsList.filter((a) => a.condition?.toLowerCase().includes('diabetes')).length
    const cad = assessmentsList.filter(
      (a) => a.condition?.toLowerCase().includes('heart') || a.condition?.toLowerCase().includes('cad')
    ).length
    const avgProb =
      total > 0
        ? Math.round(
          (assessmentsList.reduce((acc, cur) => acc + (cur.probability || 0), 0) / total) * 100
        )
        : 0

    return { total, high, moderate, low, dia, cad, avgProb }
  }, [assessmentsList])

  const filteredAssessments = useMemo(() => {
    return assessmentsList.filter((item) => {
      const q = searchQuery.trim().toLowerCase()
      if (
        q &&
        !item.patient_id.toLowerCase().includes(q) &&
        !item.assessment_id.toLowerCase().includes(q)
      ) {
        return false
      }
      if (tierFilter !== 'all' && item.risk_tier?.toLowerCase() !== tierFilter) {
        return false
      }
      if (conditionFilter === 'diabetes' && !item.condition?.toLowerCase().includes('diabetes')) {
        return false
      }
      if (
        conditionFilter === 'heart' &&
        !item.condition?.toLowerCase().includes('heart') &&
        !item.condition?.toLowerCase().includes('cad')
      ) {
        return false
      }
      return true
    })
  }, [assessmentsList, searchQuery, tierFilter, conditionFilter])

  const openInspector = async (item: AssessmentItem) => {
    setSelectedAssessment(item)
    setLoadingDetail(true)
    try {
      const full = await patientApi.getAssessmentDetails(item.assessment_id)
      if (full) {
        setSelectedAssessment(full)
      }
    } catch {
      // Keep summary item fields
    } finally {
      setLoadingDetail(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Clinical Overview
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {doctor.name ? `Attending: ${doctor.name}` : 'Clinician Profile Not Configured'}
            {doctor.licenseId ? ` (${doctor.licenseId})` : ''}
            {doctor.hospital ? ` • ${doctor.hospital}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard/patients"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
          >
            Patient Registry
          </Link>
          <Link
            href="/dashboard/predictions"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3.5 py-2 text-xs font-medium text-white transition shadow-2xs"
          >
            <Stethoscope className="size-3.5" />
            <span>New Risk Assessment</span>
          </Link>
        </div>
      </div>

      {/* 4 Interactive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/dashboard/patients"
          className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500/70 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Registered Patients</span>
            <Users className="size-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {patientRegistry.length}
            </p>
            <ArrowUpRight className="size-3.5 text-slate-300 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors" />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Active EHR records</p>
        </Link>

        <button
          type="button"
          onClick={() => setTierFilter('all')}
          className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500/70 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Evaluations Logged</span>
            <Activity className="size-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Mean probability: {stats.avgProb}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTierFilter(tierFilter === 'high' ? 'all' : 'high')}
          className={cn(
            'text-left rounded-xl border bg-white dark:bg-slate-900 p-4 transition-all',
            tierFilter === 'high'
              ? 'border-rose-400 ring-2 ring-rose-500/15'
              : 'border-slate-200 dark:border-slate-800 hover:border-rose-300'
          )}
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>High-Risk Flagged</span>
            <HeartPulse className="size-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {stats.high}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {tierFilter === 'high' ? 'Filtering High Risk' : 'Click to filter table'}
          </p>
        </button>

        <Link
          href="/dashboard/profile"
          className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500/70 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>CDSS Backend</span>
            <span
              className={cn(
                'size-2 rounded-full',
                backendOnline ? 'bg-emerald-500' : 'bg-rose-500'
              )}
            />
          </div>
          <p className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
            {backendOnline ? 'FastAPI Connected' : 'API Disconnected'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {backendOnline ? (databaseStatus || 'Database connected') : 'Start backend server'}
          </p>
        </Link>
      </div>

      {/* Interactive Analytics Summary Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Risk Tier Distribution */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Risk Stratification Distribution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any tier segment to filter the assessment log
              </p>
            </div>
            {tierFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTierFilter('all')}
                className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          {stats.total === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              No assessments recorded yet. Distribution metrics update automatically after evaluations.
            </p>
          ) : (
            <>
              <div className="flex h-3 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {stats.high > 0 && (
                  <button
                    type="button"
                    onClick={() => setTierFilter(tierFilter === 'high' ? 'all' : 'high')}
                    style={{ width: `${(stats.high / stats.total) * 100}%` }}
                    className="bg-rose-500 hover:opacity-90 transition-opacity"
                    title={`High Risk: ${stats.high}`}
                  />
                )}
                {stats.moderate > 0 && (
                  <button
                    type="button"
                    onClick={() => setTierFilter(tierFilter === 'moderate' ? 'all' : 'moderate')}
                    style={{ width: `${(stats.moderate / stats.total) * 100}%` }}
                    className="bg-amber-500 hover:opacity-90 transition-opacity"
                    title={`Moderate Risk: ${stats.moderate}`}
                  />
                )}
                {stats.low > 0 && (
                  <button
                    type="button"
                    onClick={() => setTierFilter(tierFilter === 'low' ? 'all' : 'low')}
                    style={{ width: `${(stats.low / stats.total) * 100}%` }}
                    className="bg-emerald-500 hover:opacity-90 transition-opacity"
                    title={`Low Risk: ${stats.low}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                {[
                  { key: 'high', label: 'High Risk', count: stats.high, dot: 'bg-rose-500' },
                  { key: 'moderate', label: 'Moderate', count: stats.moderate, dot: 'bg-amber-500' },
                  { key: 'low', label: 'Low Risk', count: stats.low, dot: 'bg-emerald-500' },
                ].map((seg) => (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() =>
                      setTierFilter(
                        tierFilter === seg.key ? 'all' : (seg.key as 'high' | 'moderate' | 'low')
                      )
                    }
                    className={cn(
                      'rounded-lg border p-2.5 text-left transition-colors',
                      tierFilter === seg.key
                        ? 'border-teal-700 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className={cn('size-2 rounded-full', seg.dot)} />
                      <span>{seg.label}</span>
                    </div>
                    <p className="mt-1 text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                      {seg.count}{' '}
                      <span className="text-[11px] font-normal text-slate-400">
                        ({Math.round((seg.count / stats.total) * 100)}%)
                      </span>
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Condition Breakdown */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Assessments by Condition
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filter records by predictive pipeline
              </p>
            </div>
            {conditionFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setConditionFilter('all')}
                className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Show all
              </button>
            )}
          </div>

          {stats.total === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              Run a Diabetes, Heart CAD, or Dual evaluation to populate condition breakdown charts.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {[
                {
                  key: 'diabetes',
                  label: 'Diabetes / Prediabetes Classifier',
                  count: stats.dia,
                  barColor: 'bg-teal-700 dark:bg-teal-400',
                },
                {
                  key: 'heart',
                  label: 'Coronary Heart Disease (CAD) Classifier',
                  count: stats.cad,
                  barColor: 'bg-cyan-600 dark:bg-cyan-400',
                },
              ].map((row) => {
                const pct = Math.round((row.count / stats.total) * 100)
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() =>
                      setConditionFilter(
                        conditionFilter === row.key
                          ? 'all'
                          : (row.key as 'diabetes' | 'heart')
                      )
                    }
                    className={cn(
                      'w-full rounded-lg border p-3 text-left transition-colors space-y-2',
                      conditionFilter === row.key
                        ? 'border-teal-700 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {row.label}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all duration-300', row.barColor)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Assessments Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Assessment History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any row to inspect stored biomarkers, feature contributions, and recommendations
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search MRN / ID..."
                className="w-44 sm:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <button
              type="button"
              onClick={loadHistory}
              disabled={loadingHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={cn('size-3.5', loadingHistory && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Assessment ID</th>
                <th className="px-5 py-3">Patient MRN</th>
                <th className="px-5 py-3">Condition</th>
                <th className="px-5 py-3">Risk Tier</th>
                <th className="px-5 py-3">Probability</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAssessments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    {assessmentsList.length === 0
                      ? backendOnline
                        ? 'No risk assessments recorded yet. Click New Risk Assessment to evaluate a patient.'
                        : 'Unable to fetch assessments — ensure the FastAPI backend is running.'
                      : 'No assessments match the active filter criteria.'}
                  </td>
                </tr>
              ) : (
                filteredAssessments.slice(0, 20).map((item) => (
                  <tr
                    key={item.assessment_id}
                    onClick={() => openInspector(item)}
                    className="cursor-pointer hover:bg-teal-50/40 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-mono font-medium text-slate-900 dark:text-white">
                      {item.assessment_id}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-teal-700 dark:text-teal-400 font-medium">
                      {item.patient_id}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                      {item.condition}
                    </td>
                    <td className="px-5 py-3.5">
                      <RiskTierBadge tier={item.risk_tier} />
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                      {Math.round(item.probability * 100)}%
                    </td>
                    <td
                      className="px-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href="/dashboard/reports"
                          onClick={() => setSelectedReportPatientId(item.patient_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                        >
                          <FileText className="size-3" />
                          <span>Report</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openInspector(item)}
                          className="inline-flex items-center gap-1 rounded-md bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900 transition"
                        >
                          <span>Inspect</span>
                          <ChevronRight className="size-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assessment Detail Slide-Over Drawer */}
      {selectedAssessment && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <p className="text-[11px] font-mono text-slate-400">
                  {selectedAssessment.assessment_id}
                </p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {selectedAssessment.condition} — {selectedAssessment.patient_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssessment(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
                <div className="space-y-1.5">
                  <RiskTierBadge tier={selectedAssessment.risk_tier} />
                  {selectedAssessment.urgency && (
                    <p className="text-slate-600 dark:text-slate-300">
                      {selectedAssessment.urgency}
                    </p>
                  )}
                </div>
                <ProbabilityDial
                  probability={selectedAssessment.probability}
                  riskTier={selectedAssessment.risk_tier}
                  size={60}
                />
              </div>

              {loadingDetail ? (
                <p className="text-slate-400 text-center py-4">Loading assessment details...</p>
              ) : (
                <>
                  {Array.isArray(selectedAssessment.top_risk_factors) &&
                    selectedAssessment.top_risk_factors.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Top Risk Drivers
                        </p>
                        <div className="space-y-1.5">
                          {selectedAssessment.top_risk_factors.map((f: any, i: number) => (
                            <div
                              key={i}
                              className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
                            >
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {f.label || f.feature}
                              </span>
                              <span className="font-mono text-rose-600 dark:text-rose-400">
                                +{Number(f.impact).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {Array.isArray(selectedAssessment.diagnostic_workup) &&
                    selectedAssessment.diagnostic_workup.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Recommended Workup
                        </p>
                        <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                          {selectedAssessment.diagnostic_workup.map((w: any, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check className="size-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                              <span>
                                <strong className="text-slate-800 dark:text-slate-200">
                                  {w.test}
                                </strong>{' '}
                                ({w.guideline})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </>
              )}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 p-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedReportPatientId(selectedAssessment.patient_id)
                  setSelectedAssessment(null)
                  router.push('/dashboard/reports')
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition"
              >
                <FileText className="size-3.5" />
                <span>Open Full Report</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
