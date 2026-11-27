'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, AlertCircle, HeartPulse, RefreshCw, SlidersHorizontal, Stethoscope } from 'lucide-react'
import { patientApi, ExplainabilitySummary } from '@/lib/api'
import { useClinical } from '@/lib/clinical-context'
import { cn } from '@/lib/utils'

export default function GuidelinesPage() {
  const { evaluationResult } = useClinical()
  const [summaries, setSummaries] = useState<ExplainabilitySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const initialSimProb =
    evaluationResult?.diabetes?.prediction.probability ??
    evaluationResult?.heart?.prediction.probability ??
    null
  const [simProbInput, setSimProbInput] = useState<string>(
    initialSimProb !== null ? String(Math.round(initialSimProb * 100)) : ''
  )

  const fetchExplainability = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await patientApi.getExplainability()
      if (Array.isArray(res)) {
        setSummaries(res)
      }
    } catch {
      setErrorMsg('Unable to fetch model explainability from FastAPI server.')
      setSummaries([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchExplainability()
  }, [])

  const thresholds = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
  const parsedSimProb =
    simProbInput !== '' && !isNaN(Number(simProbInput))
      ? Math.min(1, Math.max(0, Number(simProbInput) / 100))
      : null

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Clinical Guidelines &amp; Explainability
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Trained Logistic Regression weights from FastAPI and ADA / ACC-AHA thresholds.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchExplainability}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
            <span>Sync Weights</span>
          </button>
          <Link
            href="/dashboard/predictions"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3.5 py-2 text-xs font-medium text-white transition"
          >
            <Stethoscope className="size-3.5" />
            <span>Run Assessment</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Live Model Feature Weights Side-by-Side */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading trained model weights from FastAPI...
        </div>
      ) : summaries.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {summaries.map((model, idx) => {
            const isDia = model.condition.toLowerCase().includes('diabetes')
            const maxCoef = Math.max(
              0.5,
              ...model.top_influential_features.map((f) => Math.abs(f.coefficient))
            )

            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400'
                      )}
                    >
                      {isDia ? (
                        <Activity className="size-4" />
                      ) : (
                        <HeartPulse className="size-4" />
                      )}
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {model.condition}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {model.model_name} • {model.feature_count} features
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {model.clinical_context}
                </p>

                <div className="space-y-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Population Feature Weights
                  </p>
                  {model.top_influential_features.slice(0, 6).map((f) => {
                    const isRisk = f.coefficient > 0
                    const pct = Math.min(
                      100,
                      Math.max(10, Math.round((Math.abs(f.coefficient) / maxCoef) * 100))
                    )
                    return (
                      <div key={f.feature} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {f.label}{' '}
                            <span className="text-[11px] font-mono text-slate-400">
                              ({f.feature})
                            </span>
                          </span>
                          <span
                            className={cn(
                              'font-mono text-[11px] font-medium tabular-nums',
                              isRisk
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-teal-700 dark:text-teal-400'
                            )}
                          >
                            {isRisk ? '+' : ''}
                            {f.coefficient.toFixed(3)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              isRisk ? 'bg-rose-500' : 'bg-cyan-600 dark:bg-cyan-400'
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {/* Threshold Sensitivity Explorer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-teal-700 dark:text-teal-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Decision Threshold Sensitivity Explorer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter a probability (%) to inspect how threshold cutoffs classify positive vs. negative risk.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="font-medium text-slate-600 dark:text-slate-300">
              Probability (%):
            </label>
            <input
              type="number"
              min={0}
              max={100}
              placeholder="0–100"
              value={simProbInput}
              onChange={(e) => setSimProbInput(e.target.value)}
              className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        {parsedSimProb === null ? (
          <p className="text-xs text-slate-400 py-2">
            Enter a percentage above or run a patient risk assessment to preview cutoff thresholds.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
            {thresholds.map((t) => {
              const positive = parsedSimProb >= t
              return (
                <div
                  key={t}
                  className={cn(
                    'rounded-lg border p-3 text-center',
                    positive
                      ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                      : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                  )}
                >
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Cutoff ≥ {t.toFixed(2)}
                  </p>
                  <p
                    className={cn(
                      'mt-1 font-semibold',
                      positive
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    )}
                  >
                    {positive ? 'Flagged' : 'Negative'}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Clinical Threshold Reference Tables */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-5 py-3 font-semibold text-slate-900 dark:text-white">
            ADA Glycemic Reference Thresholds
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 px-5">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Normal Fasting Glucose / HbA1c</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">&lt; 100 mg/dL • &lt; 5.7%</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Prediabetes Range</span>
              <span className="font-medium text-amber-700 dark:text-amber-400">100–125 mg/dL • 5.7–6.4%</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Diabetes Indication</span>
              <span className="font-medium text-rose-700 dark:text-rose-400">≥ 126 mg/dL • ≥ 6.5%</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-5 py-3 font-semibold text-slate-900 dark:text-white">
            ACC / AHA Blood Pressure Classification
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 px-5">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Normal</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">&lt; 120 / 80 mm Hg</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Elevated / Stage 1 HTN</span>
              <span className="font-medium text-amber-700 dark:text-amber-400">120–139 mm Hg</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600 dark:text-slate-400">Stage 2 Hypertension</span>
              <span className="font-medium text-rose-700 dark:text-rose-400">≥ 140 / 90 mm Hg</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
