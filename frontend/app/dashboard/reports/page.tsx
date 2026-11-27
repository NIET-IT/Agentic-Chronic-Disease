'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Printer, ArrowLeft, Check, FileText, Stethoscope } from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'
import { patientApi } from '@/lib/api'
import { RiskTierBadge } from '@/components/ui-elements'
import { cn } from '@/lib/utils'

export default function ReportsPage() {
  const {
    doctor,
    evaluationResult,
    patientRegistry,
    assessmentsList,
    selectedReportPatientId,
    setSelectedReportPatientId,
    reportConditionFilter,
    setReportConditionFilter,
  } = useClinical()

  const activeTargetId =
    selectedReportPatientId || evaluationResult?.patientId || assessmentsList[0]?.patient_id || ''

  const matchesCurrentEval =
    evaluationResult && evaluationResult.patientId === activeTargetId

  const matchedRegistry = patientRegistry.find((p) => p.id === activeTargetId)
  const matchedHistDia = assessmentsList.find(
    (a) =>
      a.patient_id === activeTargetId &&
      a.condition.toLowerCase().includes('diabetes')
  )
  const matchedHistCad = assessmentsList.find(
    (a) =>
      a.patient_id === activeTargetId &&
      (a.condition.toLowerCase().includes('heart') ||
        a.condition.toLowerCase().includes('cad'))
  )

  const [diaDetail, setDiaDetail] = useState<any | null>(null)
  const [cadDetail, setCadDetail] = useState<any | null>(null)

  useEffect(() => {
    let active = true
    setDiaDetail(null)
    setCadDetail(null)

    if (!matchesCurrentEval && matchedHistDia?.assessment_id) {
      patientApi
        .getAssessmentDetails(matchedHistDia.assessment_id)
        .then((res) => {
          if (active) setDiaDetail(res)
        })
        .catch(() => { })
    }
    if (!matchesCurrentEval && matchedHistCad?.assessment_id) {
      patientApi
        .getAssessmentDetails(matchedHistCad.assessment_id)
        .then((res) => {
          if (active) setCadDetail(res)
        })
        .catch(() => { })
    }
    return () => {
      active = false
    }
  }, [activeTargetId, matchesCurrentEval, matchedHistDia?.assessment_id, matchedHistCad?.assessment_id])

  const hasData = Boolean(
    matchesCurrentEval || matchedHistDia || matchedHistCad
  )

  const displayName = matchesCurrentEval
    ? evaluationResult.patientName
    : matchedRegistry?.name || ''

  const displayAge = matchesCurrentEval
    ? evaluationResult.vitals.age
    : matchedRegistry?.age
      ? String(Math.round(matchedRegistry.age))
      : cadDetail?.input_features?.age
        ? String(Math.round(cadDetail.input_features.age))
        : ''

  const displaySex = matchesCurrentEval
    ? evaluationResult.vitals.sex
    : matchedRegistry?.sex || ''

  const vitals = matchesCurrentEval
    ? evaluationResult.vitals
    : diaDetail?.input_features || cadDetail?.input_features
      ? {
        familyHistory: diaDetail?.input_features?.family_history || '',
        smokingHistory:
          diaDetail?.input_features?.smoking_history ||
          (diaDetail?.input_features?.Smoker === 1 ? 'Yes' : diaDetail?.input_features?.Smoker === 0 ? 'No' : ''),
        pregnancies:
          diaDetail?.input_features?.Pregnancies !== undefined
            ? String(diaDetail.input_features.Pregnancies)
            : '',
        glucose:
          diaDetail?.input_features?.Glucose !== undefined
            ? String(diaDetail.input_features.Glucose)
            : '',
        diabetesBp:
          diaDetail?.input_features?.BloodPressure !== undefined
            ? String(diaDetail.input_features.BloodPressure)
            : '',
        skinThickness:
          diaDetail?.input_features?.SkinThickness !== undefined
            ? String(diaDetail.input_features.SkinThickness)
            : '',
        insulin:
          diaDetail?.input_features?.Insulin !== undefined
            ? String(diaDetail.input_features.Insulin)
            : '',
        bmi: diaDetail?.input_features?.BMI ? String(diaDetail.input_features.BMI) : '',
        pedigree:
          diaDetail?.input_features?.DiabetesPedigreeFunction !== undefined
            ? String(diaDetail.input_features.DiabetesPedigreeFunction)
            : '',
        systolicBp: cadDetail?.input_features?.trestbps ? String(cadDetail.input_features.trestbps) : '',
        cholesterol: cadDetail?.input_features?.chol ? String(cadDetail.input_features.chol) : '',
        fastingBloodSugar:
          cadDetail?.input_features?.fbs !== undefined
            ? cadDetail.input_features.fbs === 1
              ? 'Yes'
              : 'No'
            : '',
        fastingGlucose:
          diaDetail?.input_features?.Glucose !== undefined
            ? String(diaDetail.input_features.Glucose)
            : '',
        thalach: cadDetail?.input_features?.thalach ? String(cadDetail.input_features.thalach) : '',
        oldpeak: cadDetail?.input_features?.oldpeak !== undefined ? String(cadDetail.input_features.oldpeak) : '',
      }
      : null

  const diaProb = matchesCurrentEval
    ? evaluationResult?.diabetes?.prediction.probability
    : matchedHistDia?.probability

  const diaTier = matchesCurrentEval
    ? evaluationResult?.diabetes?.prediction.risk_tier
    : matchedHistDia?.risk_tier

  const diaFactorsList = matchesCurrentEval
    ? evaluationResult?.diabetes?.prediction.feature_contributions
    : diaDetail?.top_risk_factors

  const diaFactors = Array.isArray(diaFactorsList)
    ? diaFactorsList
      .filter((f: any) => (f.impact ?? 1) > 0)
      .slice(0, 4)
      .map((f: any) => f.label || f.feature)
      .join(', ')
    : null

  const cadProb = matchesCurrentEval
    ? evaluationResult?.heart?.prediction.probability
    : matchedHistCad?.probability

  const cadTier = matchesCurrentEval
    ? evaluationResult?.heart?.prediction.risk_tier
    : matchedHistCad?.risk_tier

  const cadFactorsList = matchesCurrentEval
    ? evaluationResult?.heart?.prediction.feature_contributions
    : cadDetail?.top_risk_factors

  const cadFactors = Array.isArray(cadFactorsList)
    ? cadFactorsList
      .filter((f: any) => (f.impact ?? 1) > 0)
      .slice(0, 4)
      .map((f: any) => f.label || f.feature)
      .join(', ')
    : null

  const workupItems = matchesCurrentEval
    ? [
      ...(evaluationResult?.diabetes?.decision_support.recommended_diagnostic_workup || []),
      ...(evaluationResult?.heart?.decision_support.recommended_diagnostic_workup || []),
    ]
    : [
      ...(Array.isArray(diaDetail?.diagnostic_workup) ? diaDetail.diagnostic_workup : []),
      ...(Array.isArray(cadDetail?.diagnostic_workup) ? cadDetail.diagnostic_workup : []),
    ]

  const lifestyleItems = matchesCurrentEval
    ? [
      ...(evaluationResult?.diabetes?.decision_support.lifestyle_action_plan || []),
      ...(evaluationResult?.heart?.decision_support.lifestyle_action_plan || []),
    ]
    : [
      ...(Array.isArray(diaDetail?.lifestyle_plan) ? diaDetail.lifestyle_plan : []),
      ...(Array.isArray(cadDetail?.lifestyle_plan) ? cadDetail.lifestyle_plan : []),
    ]

  const patientOptions = Array.from(
    new Map(
      [
        ...(evaluationResult
          ? [{ id: evaluationResult.patientId, name: evaluationResult.patientName }]
          : []),
        ...patientRegistry.map((p) => ({ id: p.id, name: p.name })),
        ...assessmentsList.map((a) => ({ id: a.patient_id, name: '' })),
      ].map((item) => [item.id, item])
    ).values()
  )

  const reportDocId = activeTargetId
    ? `CDSS-${activeTargetId}-${new Date().getFullYear()}`
    : ''
  const issuedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Diagnostic Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Consultation summary generated from verified model evaluations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard/predictions"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <ArrowLeft className="size-3.5" />
            <span>Evaluate</span>
          </Link>
          {hasData && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition cursor-pointer"
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Strip */}
      {patientOptions.length > 0 && (
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">Patient:</span>
            <select
              value={activeTargetId}
              onChange={(e) => setSelectedReportPatientId(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
            >
              {patientOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id} {opt.name ? `— ${opt.name}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-0.5 text-xs font-medium">
            {[
              { key: 'both', label: 'Both Conditions' },
              { key: 'diabetes', label: 'Diabetes Only' },
              { key: 'heart', label: 'Heart CAD Only' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setReportConditionFilter(f.key as 'both' | 'diabetes' | 'heart')}
                className={cn(
                  'rounded-md px-3 py-1 transition-colors cursor-pointer',
                  reportConditionFilter === f.key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!hasData ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400">
            <FileText className="size-5" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            No Diagnostic Report Available
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            Run a risk assessment for a patient in Risk Predictions to generate a consultation report.
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard/predictions"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition"
            >
              <Stethoscope className="size-3.5" />
              <span>Go to Risk Predictions</span>
            </Link>
          </div>
        </div>
      ) : (
        <article
          id="printable-consultation-report"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 space-y-6"
        >
          {/* Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Clinical Decision Support Consultation Report
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                {reportConditionFilter === 'diabetes'
                  ? 'Diabetes Risk Assessment'
                  : reportConditionFilter === 'heart'
                    ? 'Coronary Artery Disease (CAD) Assessment'
                    : 'Comprehensive Cardiometabolic Assessment'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                Ref: {reportDocId} • Issued: {issuedDate}
              </p>
            </div>

            {doctor.name && (
              <div className="text-left sm:text-right text-xs">
                <p className="font-semibold text-slate-900 dark:text-white">{doctor.name}</p>
                {doctor.specialty && (
                  <p className="text-slate-500 dark:text-slate-400">{doctor.specialty}</p>
                )}
                {(doctor.licenseId || doctor.hospital) && (
                  <p className="text-slate-400 font-mono mt-0.5">
                    {doctor.licenseId ? `License: ${doctor.licenseId}` : ''}
                    {doctor.licenseId && doctor.hospital ? ' • ' : ''}
                    {doctor.hospital}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Patient Demographics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-xs">
            <div>
              <span className="block text-[11px] text-slate-400">Patient ID</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {activeTargetId}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">Patient Name</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {displayName || '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">Age / Sex</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {displayAge ? `${displayAge} yrs` : '—'} • {displaySex || '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">Assessment Source</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {matchesCurrentEval ? 'Live Model Evaluation' : 'Stored Database Record'}
              </span>
            </div>
          </div>

          {/* Recorded Vitals Strip */}
          {vitals && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Recorded Clinical Biomarkers
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { label: 'Glucose Level', val: (vitals.glucose || vitals.fastingGlucose) ? `${vitals.glucose || vitals.fastingGlucose} mg/dL` : '—' },
                  { label: 'BMI', val: vitals.bmi ? `${vitals.bmi} kg/m²` : '—' },
                  { label: 'Diabetes BP', val: vitals.diabetesBp ? `${vitals.diabetesBp} mmHg` : '—' },
                  { label: 'Insulin', val: vitals.insulin ? `${vitals.insulin} µU/mL` : '—' },
                  { label: 'Pregnancies', val: vitals.pregnancies || '—' },
                  { label: 'Skin Thickness', val: vitals.skinThickness ? `${vitals.skinThickness} mm` : '—' },
                  { label: 'Pedigree (DPF)', val: vitals.pedigree || '—' },
                  { label: 'Resting BP (CAD)', val: vitals.systolicBp ? `${vitals.systolicBp} mmHg` : '—' },
                  { label: 'Cholesterol', val: vitals.cholesterol ? `${vitals.cholesterol} mg/dL` : '—' },
                  { label: 'Fasting BS > 120', val: vitals.fastingBloodSugar || '—' },
                  { label: 'Max Heart Rate', val: vitals.thalach ? `${vitals.thalach} bpm` : '—' },
                  { label: 'ST Depression', val: vitals.oldpeak !== '' && vitals.oldpeak !== undefined ? `${vitals.oldpeak} mm` : '—' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-center"
                  >
                    <span className="block text-[10px] text-slate-400">{item.label}</span>
                    <span className="mt-0.5 block font-semibold tabular-nums text-slate-900 dark:text-white">
                      {item.val}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model Results Tables */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Risk Stratification Summary
            </h3>

            {(reportConditionFilter === 'both' || reportConditionFilter === 'diabetes') &&
              diaProb !== undefined && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 font-semibold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span>Diabetes / Prediabetes Model</span>
                    <RiskTierBadge tier={diaTier} />
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    <div className="grid grid-cols-3 px-4 py-2.5">
                      <span className="text-slate-500">Calibrated Probability</span>
                      <span className="col-span-2 font-semibold tabular-nums text-slate-900 dark:text-white">
                        {Math.round(diaProb * 100)}%
                      </span>
                    </div>
                    {diaFactors && (
                      <div className="grid grid-cols-3 px-4 py-2.5">
                        <span className="text-slate-500">Primary Contributors</span>
                        <span className="col-span-2 text-slate-700 dark:text-slate-300">
                          {diaFactors}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

            {(reportConditionFilter === 'both' || reportConditionFilter === 'heart') &&
              cadProb !== undefined && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 font-semibold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span>Coronary Artery Disease (CAD) Model</span>
                    <RiskTierBadge tier={cadTier} />
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    <div className="grid grid-cols-3 px-4 py-2.5">
                      <span className="text-slate-500">Calibrated Probability</span>
                      <span className="col-span-2 font-semibold tabular-nums text-slate-900 dark:text-white">
                        {Math.round(cadProb * 100)}%
                      </span>
                    </div>
                    {cadFactors && (
                      <div className="grid grid-cols-3 px-4 py-2.5">
                        <span className="text-slate-500">Primary Contributors</span>
                        <span className="col-span-2 text-slate-700 dark:text-slate-300">
                          {cadFactors}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
          </div>

          {/* Diagnostic Workup & Directives */}
          {(workupItems.length > 0 || lifestyleItems.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {workupItems.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                  <h4 className="font-semibold text-slate-900 dark:text-white">
                    Recommended Diagnostic Workup
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                    {workupItems.map((item: any, idx: number) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="size-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="font-medium text-slate-800 dark:text-slate-200">
                            {item.test}
                          </strong>{' '}
                          ({item.guideline})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {lifestyleItems.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                  <h4 className="font-semibold text-slate-900 dark:text-white">
                    Lifestyle &amp; Care Action Plan
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                    {lifestyleItems.map((item: any, idx: number) => (
                      <li key={idx}>
                        <strong className="font-medium text-slate-800 dark:text-slate-200">
                          {item.domain}:
                        </strong>{' '}
                        {item.target}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Clinical Notes */}
          {matchesCurrentEval && evaluationResult.clinicalNotes && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs">
              <h4 className="font-semibold text-slate-900 dark:text-white mb-1">
                Physician Notes
              </h4>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {evaluationResult.clinicalNotes}
              </p>
            </div>
          )}

          {/* Attestation */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-slate-500">
            <p className="max-w-md text-[11px] leading-relaxed">
              Decision support output assists licensed clinicians and does not replace independent clinical judgment or definitive diagnostic testing.
            </p>
            {doctor.name && (
              <div className="sm:text-right">
                <div className="border-b border-slate-400 dark:border-slate-600 w-44 mb-1 sm:ml-auto" />
                <p className="font-semibold text-slate-900 dark:text-white">{doctor.name}</p>
                {doctor.licenseId && (
                  <p className="text-[11px] font-mono">License: {doctor.licenseId}</p>
                )}
              </div>
            )}
          </div>
        </article>
      )}
    </main>
  )
}
