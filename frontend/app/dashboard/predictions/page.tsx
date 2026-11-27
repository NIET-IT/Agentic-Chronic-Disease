'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  AlertCircle,
  BookOpen,
  Calculator,
  Check,
  Droplets,
  FileText,
  HeartPulse,
  RotateCcw,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'
import {
  ProbabilityDial,
  RiskTierBadge,
  VitalRangeBar,
  getBmiBadge,
  getBpBadge,
  getCholesterolBadge,
  getGlucoseBadge,
  getOldpeakBadge,
} from '@/components/ui-elements'
import { DiseaseDecisionPair } from '@/lib/api'
import { cn } from '@/lib/utils'

function SelectInput<T extends string>({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: T
  onChange: (val: T) => void
  placeholder: string
  options: Array<{ value: Exclude<T, ''>; label: string }>
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn(
        'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition cursor-pointer',
        value === ''
          ? 'text-slate-400 dark:text-slate-500'
          : 'text-slate-900 dark:text-white'
      )}
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option
          key={opt.value}
          value={opt.value}
          className="text-slate-900 dark:text-white"
        >
          {opt.label}
        </option>
      ))}
    </select>
  )
}

function ConditionResultPanel({
  title,
  accent,
  pair,
  simThreshold,
}: {
  title: string
  accent: 'blue' | 'rose'
  pair: DiseaseDecisionPair
  simThreshold?: number
}) {
  const { prediction, decision_support } = pair
  const [innerTab, setInnerTab] = useState<'drivers' | 'plan'>('drivers')
  const contributions = (prediction.feature_contributions || []).slice(0, 6)
  const maxAbsImpact = Math.max(
    0.25,
    ...contributions.map((c) => Math.abs(c.impact || 0))
  )

  const activeThreshold = simThreshold ?? prediction.threshold ?? 0.5
  const isPositiveAtThreshold = prediction.probability >= activeThreshold

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <span
            className="flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400"
          >
            {accent === 'blue' ? (
              <Activity className="size-4" />
            ) : (
              <HeartPulse className="size-4" />
            )}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {decision_support.urgency}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <RiskTierBadge tier={prediction.risk_tier} />
            <p className="mt-1 text-[10px] text-slate-400 font-mono">
              @ {activeThreshold.toFixed(2)}:{' '}
              <span
                className={
                  isPositiveAtThreshold
                    ? 'text-rose-600 font-semibold'
                    : 'text-emerald-600 font-semibold'
                }
              >
                {isPositiveAtThreshold ? 'Indicated' : 'Negative'}
              </span>
            </p>
          </div>
          <ProbabilityDial
            probability={prediction.probability}
            riskTier={prediction.risk_tier}
            size={56}
          />
        </div>
      </div>

      {/* Sub-tabs inside scorecard */}
      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-medium">
        <button
          type="button"
          onClick={() => setInnerTab('drivers')}
          className={cn(
            'rounded-md px-3 py-1 transition-colors cursor-pointer',
            innerTab === 'drivers'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          )}
        >
          Feature Impact ({contributions.length})
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('plan')}
          className={cn(
            'rounded-md px-3 py-1 transition-colors cursor-pointer',
            innerTab === 'plan'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          )}
        >
          Alerts &amp; Workup ({(decision_support.clinical_alerts?.length || 0) + (decision_support.recommended_diagnostic_workup?.length || 0)})
        </button>
      </div>

      {innerTab === 'drivers' ? (
        <div className="space-y-2">
          {contributions.map((f, i) => {
            const isRisk = f.impact > 0
            const widthPct = Math.min(
              100,
              Math.max(10, Math.round((Math.abs(f.impact) / maxAbsImpact) * 100))
            )
            return (
              <div key={i} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {f.label || f.feature}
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
                    {Number(f.impact).toFixed(2)} ({f.direction})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      isRisk ? 'bg-rose-500' : 'bg-cyan-600 dark:bg-cyan-400'
                    )}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {decision_support.clinical_alerts?.length > 0 && (
            <div className="space-y-1.5">
              {decision_support.clinical_alerts.map((alert, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-xs"
                >
                  <p className="font-medium text-amber-900 dark:text-amber-300">
                    {alert.title}
                  </p>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-400/80 mt-0.5">
                    {alert.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          {decision_support.recommended_diagnostic_workup?.length > 0 && (
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {decision_support.recommended_diagnostic_workup.map((w, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="size-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-medium text-slate-800 dark:text-slate-200">
                      {w.test}
                    </strong>{' '}
                    <span className="text-[11px] text-slate-400">({w.guideline})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default function PredictionsPage() {
  const router = useRouter()
  const {
    // A. Patient Details (Common)
    patientId,
    setPatientId,
    patientName,
    setPatientName,
    age,
    setAge,
    sex,
    setSex,
    familyHistory,
    setFamilyHistory,
    smokingHistory,
    setSmokingHistory,

    // B. Diabetes Model Inputs
    pregnancies,
    setPregnancies,
    glucose,
    setGlucose,
    diabetesBp,
    setDiabetesBp,
    skinThickness,
    setSkinThickness,
    insulin,
    setInsulin,
    bmi,
    setBmi,
    pedigree,
    setPedigree,

    // C. Heart Disease Model Inputs
    cp,
    setCp,
    systolicBp,
    setSystolicBp,
    cholesterol,
    setCholesterol,
    fastingBloodSugar,
    setFastingBloodSugar,
    restecg,
    setRestecg,
    thalach,
    setThalach,
    exerciseAngina,
    setExerciseAngina,
    oldpeak,
    setOldpeak,
    slope,
    setSlope,
    ca,
    setCa,
    thal,
    setThal,

    showBmiCalc,
    setShowBmiCalc,
    heightCm,
    setHeightCm,
    weightKg,
    setWeightKg,
    calculateBmi,
    selectedMode,
    setSelectedMode,
    threshold,
    evaluating,
    evaluationError,
    evaluationResult,
    handleResetForm,
    handleEvaluate,
    setSelectedReportPatientId,
  } = useClinical()

  const [whatIfThreshold, setWhatIfThreshold] = useState<number>(threshold)

  const glucoseBadge = getGlucoseBadge(glucose)
  const diaBpBadge = useMemo(() => {
    const val = Number(diabetesBp)
    if (!diabetesBp || isNaN(val) || val <= 0) return null
    if (val < 80) return { text: 'Normal', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' }
    if (val < 90) return { text: 'Elevated (Stage 1)', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' }
    return { text: 'Stage 2 High', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' }
  }, [diabetesBp])
  const bmiBadge = getBmiBadge(bmi)
  const cadBpBadge = getBpBadge(systolicBp)
  const cholBadge = getCholesterolBadge(cholesterol)
  const oldpeakBadge = getOldpeakBadge(oldpeak)

  const readiness = useMemo(() => {
    const checks: Array<{ label: string; ok: boolean }> = [
      { label: 'Patient ID', ok: Boolean(patientId.trim()) },
      { label: 'Age (1–120)', ok: age !== '' && Number(age) >= 1 && Number(age) <= 120 },
      { label: 'Gender', ok: Boolean(sex) },
      { label: 'Family History', ok: Boolean(familyHistory) },
      { label: 'Smoking History', ok: Boolean(smokingHistory) },
    ]
    if (selectedMode === 'dual' || selectedMode === 'diabetes') {
      checks.push({ label: 'Pregnancies', ok: pregnancies.trim() !== '' && Number(pregnancies) >= 0 })
      checks.push({ label: 'Glucose Level', ok: glucose !== '' && Number(glucose) >= 20 })
      checks.push({ label: 'Blood Pressure', ok: diabetesBp !== '' && Number(diabetesBp) >= 20 })
      checks.push({ label: 'Skin Thickness', ok: skinThickness.trim() !== '' && Number(skinThickness) >= 0 })
      checks.push({ label: 'Insulin', ok: insulin.trim() !== '' && Number(insulin) >= 0 })
      checks.push({ label: 'BMI', ok: bmi !== '' && Number(bmi) >= 10 })
      checks.push({ label: 'Pedigree Function', ok: pedigree.trim() !== '' && Number(pedigree) >= 0 })
    }
    if (selectedMode === 'dual' || selectedMode === 'heart') {
      checks.push({ label: 'Chest Pain Type', ok: Boolean(cp) })
      checks.push({ label: 'Resting BP', ok: systolicBp !== '' && Number(systolicBp) >= 60 })
      checks.push({ label: 'Cholesterol', ok: cholesterol !== '' && Number(cholesterol) >= 80 })
      checks.push({ label: 'Fasting BS (>120)', ok: Boolean(fastingBloodSugar) })
      checks.push({ label: 'Resting ECG', ok: Boolean(restecg) })
      checks.push({ label: 'Max Heart Rate', ok: thalach !== '' && Number(thalach) >= 50 })
      checks.push({ label: 'Exercise Angina', ok: Boolean(exerciseAngina) })
      checks.push({ label: 'ST Depression', ok: oldpeak.trim() !== '' })
      checks.push({ label: 'Slope / Vessels / Thal', ok: Boolean(slope && ca !== '' && thal) })
    }
    const done = checks.filter((c) => c.ok).length
    return {
      checks,
      done,
      total: checks.length,
      pct: Math.round((done / checks.length) * 100),
    }
  }, [
    selectedMode,
    patientId,
    age,
    sex,
    familyHistory,
    smokingHistory,
    pregnancies,
    glucose,
    diabetesBp,
    skinThickness,
    insulin,
    bmi,
    pedigree,
    cp,
    systolicBp,
    cholesterol,
    fastingBloodSugar,
    restecg,
    thalach,
    exerciseAngina,
    oldpeak,
    slope,
    ca,
    thal,
  ])

  const handleOpenReport = () => {
    if (evaluationResult?.patientId) {
      setSelectedReportPatientId(evaluationResult.patientId)
    }
    router.push('/dashboard/reports')
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header + Mode Switcher + Readiness Meter */}
      <div className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              Enter Patient Information
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Doctor intake dashboard across Common Details, Diabetes Biomarkers, and Heart Disease Indicators.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs font-medium">
              {[
                { key: 'dual', label: 'Dual Assessment' },
                { key: 'diabetes', label: 'Diabetes' },
                { key: 'heart', label: 'Heart CAD' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedMode(m.key as 'dual' | 'diabetes' | 'heart')}
                  className={cn(
                    'rounded-md px-3 py-1.5 transition-colors cursor-pointer',
                    selectedMode === m.key
                      ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Live Readiness Progress Bar */}
        <div className="flex items-center gap-3 text-xs">
          <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
            Intake Readiness: {readiness.done}/{readiness.total}
          </span>
          <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                readiness.pct === 100 ? 'bg-emerald-500' : 'bg-teal-700 dark:bg-teal-400'
              )}
              style={{ width: `${readiness.pct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
            {readiness.pct}%
          </span>
        </div>
      </div>

      {evaluationError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span>{evaluationError}</span>
        </div>
      )}

      {/* Main 2-Column Interactive Split */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setWhatIfThreshold(threshold)
            handleEvaluate(selectedMode)
          }}
          className="space-y-5"
        >
          {/* A. Patient Details (Common for Both) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
              <span className="flex size-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                <UserRound className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  A. Patient Details (Common for Both)
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient ID *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter Patient ID"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient Name
                </label>
                <input
                  type="text"
                  placeholder="Enter Patient Name"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Age *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={120}
                  placeholder="Enter age in years"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Gender *
                </label>
                <SelectInput
                  value={sex}
                  onChange={setSex}
                  placeholder="Select gender"
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Family History *
                </label>
                <SelectInput
                  value={familyHistory}
                  onChange={setFamilyHistory}
                  placeholder="Yes / No"
                  options={[
                    { value: 'Yes', label: 'Yes' },
                    { value: 'No', label: 'No' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Smoking History *
                </label>
                <SelectInput
                  value={smokingHistory}
                  onChange={setSmokingHistory}
                  placeholder="Yes / No"
                  options={[
                    { value: 'Yes', label: 'Yes' },
                    { value: 'No', label: 'No' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* B. Diabetes Model Inputs */}
          {(selectedMode === 'dual' || selectedMode === 'diabetes') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                    <Droplets className="size-4" />
                  </span>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    B. Diabetes Model Inputs
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Uses Section A Age</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Pregnancies */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pregnancies *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    placeholder="Enter pregnancies count"
                    value={pregnancies}
                    onChange={(e) => setPregnancies(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                </div>

                {/* 2. Glucose Level */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Glucose Level (mg/dL) *
                    </label>
                    {glucoseBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', glucoseBadge.cls)}>
                        {glucoseBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min={20}
                    max={600}
                    placeholder="Enter glucose (mg/dL)"
                    value={glucose}
                    onChange={(e) => setGlucose(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={glucose} min={60} max={240} cautionAt={100} highAt={126} />
                </div>

                {/* 3. Blood Pressure (mmHg) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Blood Pressure (mmHg) *
                    </label>
                    {diaBpBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', diaBpBadge.cls)}>
                        {diaBpBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min={20}
                    max={220}
                    placeholder="Enter blood pressure (mmHg)"
                    value={diabetesBp}
                    onChange={(e) => setDiabetesBp(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={diabetesBp} min={50} max={120} cautionAt={80} highAt={90} />
                </div>

                {/* 4. Skin Thickness (mm) */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Skin Thickness (mm) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    placeholder="Enter skin thickness (mm)"
                    value={skinThickness}
                    onChange={(e) => setSkinThickness(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                </div>

                {/* 5. Insulin (µU/mL) */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Insulin (µU/mL) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    placeholder="Enter insulin (µU/mL)"
                    value={insulin}
                    onChange={(e) => setInsulin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                </div>

                {/* 6. BMI (kg/m²) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        BMI (kg/m²) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowBmiCalc(!showBmiCalc)}
                        className="rounded p-0.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300"
                        title="Calculate BMI from height & weight"
                      >
                        <Calculator className="size-3.5" />
                      </button>
                    </div>
                    {bmiBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', bmiBadge.cls)}>
                        {bmiBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={10}
                    max={80}
                    placeholder="Enter BMI (kg/m²)"
                    value={bmi}
                    onChange={(e) => setBmi(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={bmi} min={15} max={45} cautionAt={25} highAt={30} />

                  {showBmiCalc && (
                    <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          value={heightCm}
                          onChange={(e) => setHeightCm(e.target.value)}
                          placeholder="Height (cm)"
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                        />
                        <input
                          type="number"
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                          placeholder="Weight (kg)"
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={calculateBmi}
                        className="w-full rounded bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 py-1 text-[11px] font-medium text-white"
                      >
                        Apply BMI
                      </button>
                    </div>
                  )}
                </div>

                {/* 7. Diabetes Pedigree Function */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Diabetes Pedigree Function *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={5}
                    placeholder="Enter pedigree value"
                    value={pedigree}
                    onChange={(e) => setPedigree(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                </div>
              </div>
            </div>
          )}

          {/* C. Heart Disease Model Inputs */}
          {(selectedMode === 'dual' || selectedMode === 'heart') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                    <HeartPulse className="size-4" />
                  </span>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    C. Heart Disease Model Inputs
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Uses Section A Age &amp; Gender</span>
              </div>

              {/* Chest Pain Type */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Chest Pain Type *
                </label>
                <SelectInput
                  value={cp}
                  onChange={setCp}
                  placeholder="Select chest pain type"
                  options={[
                    { value: '1', label: 'Typical Angina (Type 1)' },
                    { value: '2', label: 'Atypical Angina (Type 2)' },
                    { value: '3', label: 'Non-Anginal Pain (Type 3)' },
                    { value: '4', label: 'Asymptomatic (Type 4)' },
                  ]}
                />
              </div>

              {/* 4. Resting BP & 5. Cholesterol */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Resting Blood Pressure (mmHg) *
                    </label>
                    {cadBpBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', cadBpBadge.cls)}>
                        {cadBpBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min={60}
                    max={260}
                    placeholder="Enter resting BP (mmHg)"
                    value={systolicBp}
                    onChange={(e) => setSystolicBp(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={systolicBp} min={80} max={200} cautionAt={120} highAt={140} />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Cholesterol (mg/dL) *
                    </label>
                    {cholBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', cholBadge.cls)}>
                        {cholBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min={80}
                    max={650}
                    placeholder="Enter cholesterol (mg/dL)"
                    value={cholesterol}
                    onChange={(e) => setCholesterol(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={cholesterol} min={120} max={360} cautionAt={200} highAt={240} />
                </div>
              </div>

              {/* 6. Fasting Blood Sugar (> 120 mg/dL) & 7. Resting ECG Results */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fasting Blood Sugar (&gt; 120 mg/dL) *
                  </label>
                  <SelectInput
                    value={fastingBloodSugar}
                    onChange={setFastingBloodSugar}
                    placeholder="Yes / No"
                    options={[
                      { value: 'Yes', label: 'Yes' },
                      { value: 'No', label: 'No' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Resting ECG Results *
                  </label>
                  <SelectInput
                    value={restecg}
                    onChange={setRestecg}
                    placeholder="Select resting ECG"
                    options={[
                      { value: '0', label: 'Normal' },
                      { value: '1', label: 'ST-T Wave Abnormality' },
                      { value: '2', label: 'Left Ventricular Hypertrophy (LVH)' },
                    ]}
                  />
                </div>
              </div>

              {/* 8. Maximum Heart Rate Achieved & 9. Exercise Induced Angina */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Maximum Heart Rate Achieved *
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={240}
                    placeholder="Enter max heart rate (bpm)"
                    value={thalach}
                    onChange={(e) => setThalach(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Exercise Induced Angina *
                  </label>
                  <SelectInput
                    value={exerciseAngina}
                    onChange={setExerciseAngina}
                    placeholder="Yes / No"
                    options={[
                      { value: 'Yes', label: 'Yes' },
                      { value: 'No', label: 'No' },
                    ]}
                  />
                </div>
              </div>

              {/* 10. ST Depression (Oldpeak) & 11. Slope of ST Segment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      ST Depression (Oldpeak) *
                    </label>
                    {oldpeakBadge && (
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded border', oldpeakBadge.cls)}>
                        {oldpeakBadge.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    placeholder="Enter oldpeak value"
                    value={oldpeak}
                    onChange={(e) => setOldpeak(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition"
                  />
                  <VitalRangeBar value={oldpeak} min={0} max={5} cautionAt={0.5} highAt={1.5} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Slope of ST Segment *
                  </label>
                  <SelectInput
                    value={slope}
                    onChange={setSlope}
                    placeholder="Select slope"
                    options={[
                      { value: '1', label: 'Upsloping (Up)' },
                      { value: '2', label: 'Flat' },
                      { value: '3', label: 'Downsloping (Down)' },
                    ]}
                  />
                </div>
              </div>

              {/* 12. Number of Major Vessels (0-3) & 13. Thalassemia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Number of Major Vessels (0–3) *
                  </label>
                  <SelectInput
                    value={ca}
                    onChange={setCa}
                    placeholder="Select vessels (0–3)"
                    options={[
                      { value: '0', label: '0' },
                      { value: '1', label: '1' },
                      { value: '2', label: '2' },
                      { value: '3', label: '3' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Thalassemia *
                  </label>
                  <SelectInput
                    value={thal}
                    onChange={setThal}
                    placeholder="Select thalassemia"
                    options={[
                      { value: '3', label: 'Normal' },
                      { value: '6', label: 'Fixed Defect' },
                      { value: '7', label: 'Reversible Defect' },
                    ]}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={evaluating}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-5 py-3 text-xs font-medium text-white transition disabled:opacity-60 shadow-xs cursor-pointer"
          >
            <Stethoscope className="size-4" />
            <span>
              {evaluating
                ? 'Evaluating Patient Biomarkers...'
                : 'Run Risk Prediction'}
            </span>
          </button>
        </form>

        {/* Right: Sticky Live Pre-Screening Telemetry / Results Panel */}
        <div className="xl:sticky xl:top-20 space-y-4">
          {!evaluationResult ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Live Pre-Screening Monitor
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Real-time clinical range classification as you enter biomarkers
                  </p>
                </div>
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[10px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                  {readiness.done}/{readiness.total} ready
                </span>
              </div>

              {/* Live Biomarker Readouts */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[10px] text-slate-400 block">Glucose (Panel B)</span>
                  <span className="mt-1 block font-semibold text-slate-900 dark:text-white">
                    {glucoseBadge ? `${glucose} mg/dL — ${glucoseBadge.text}` : 'Awaiting input'}
                  </span>
                </div>

                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[10px] text-slate-400 block">BMI Status</span>
                  <span className="mt-1 block font-semibold text-slate-900 dark:text-white">
                    {bmiBadge ? `${bmi} — ${bmiBadge.text}` : 'Awaiting input'}
                  </span>
                </div>

                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[10px] text-slate-400 block">Resting BP (Panel C)</span>
                  <span className="mt-1 block font-semibold text-slate-900 dark:text-white">
                    {cadBpBadge ? `${systolicBp} — ${cadBpBadge.text}` : 'Awaiting input'}
                  </span>
                </div>

                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[10px] text-slate-400 block">Cholesterol Status</span>
                  <span className="mt-1 block font-semibold text-slate-900 dark:text-white">
                    {cholBadge ? `${cholesterol} — ${cholBadge.text}` : 'Awaiting input'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {evaluationResult.patientName
                        ? `${evaluationResult.patientName} (${evaluationResult.patientId})`
                        : evaluationResult.patientId}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {evaluationResult.overallUrgency}
                    </p>
                  </div>
                  <span className="rounded px-2 py-0.5 text-[10px] font-medium border shrink-0 bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800">
                    FastAPI Verified
                  </span>
                </div>

                {/* Live Interactive What-If Cutoff Explorer */}
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                      <SlidersHorizontal className="size-3 text-teal-700 dark:text-teal-400" />
                      Interactive Threshold Preview
                    </span>
                    <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {whatIfThreshold.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.8}
                    step={0.05}
                    value={whatIfThreshold}
                    onChange={(e) => setWhatIfThreshold(Number(e.target.value))}
                    className="w-full accent-teal-700 dark:accent-teal-400 cursor-pointer"
                  />
                </div>

                {evaluationResult.synergyAlerts &&
                  evaluationResult.synergyAlerts.length > 0 && (
                    <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3 text-xs flex items-start gap-2">
                      <AlertCircle className="size-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-rose-900 dark:text-rose-200">
                          {evaluationResult.synergyAlerts[0].title}
                        </p>
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
                          {evaluationResult.synergyAlerts[0].description}
                        </p>
                      </div>
                    </div>
                  )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleOpenReport}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3 py-2 text-xs font-medium text-white transition cursor-pointer"
                  >
                    <FileText className="size-3.5" />
                    <span>Diagnostic Report</span>
                  </button>
                  <Link
                    href="/dashboard/guidelines"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    <BookOpen className="size-3.5" />
                    <span>Guidelines</span>
                  </Link>
                </div>
              </div>

              {evaluationResult.diabetes && (
                <ConditionResultPanel
                  title="Diabetes / Prediabetes"
                  accent="blue"
                  pair={evaluationResult.diabetes}
                  simThreshold={whatIfThreshold}
                />
              )}

              {evaluationResult.heart && (
                <ConditionResultPanel
                  title="Coronary Heart Disease"
                  accent="rose"
                  pair={evaluationResult.heart}
                  simThreshold={whatIfThreshold}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
