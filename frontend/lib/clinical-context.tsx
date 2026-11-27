'use client'

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import {
  patientApi,
  AssessmentItem,
  DiseaseDecisionPair,
  ComprehensiveResponse,
} from '@/lib/api'
import {
  CLINICIAN_DOCTOR_KEY,
  LAST_EVAL_KEY,
  killClinicianSession,
} from '@/lib/session'

export interface DoctorProfile {
  name: string
  email: string
  specialty: string
  licenseId: string
  hospital: string
}

export interface PatientRegistryEntry {
  id: string
  name: string
  age?: number | null
  sex?: 'Male' | 'Female' | null
  status: string
  updatedAt?: string
}

/** Map numeric age (years) to CDC BRFSS Age bracket (1..13) */
export function ageToCdcBracket(ageYears: number): number {
  if (ageYears < 25) return 1
  if (ageYears <= 29) return 2
  if (ageYears <= 34) return 3
  if (ageYears <= 39) return 4
  if (ageYears <= 44) return 5
  if (ageYears <= 49) return 6
  if (ageYears <= 54) return 7
  if (ageYears <= 59) return 8
  if (ageYears <= 64) return 9
  if (ageYears <= 69) return 10
  if (ageYears <= 74) return 11
  if (ageYears <= 79) return 12
  return 13
}

export interface UnifiedEvaluationState {
  mode: 'dual' | 'diabetes' | 'heart'
  patientId: string
  patientName: string
  evaluatedAt: string
  overallUrgency: string
  vitals: {
    age: string
    sex: string
    familyHistory?: string
    smokingHistory?: string
    pregnancies?: string
    glucose?: string
    diabetesBp?: string
    skinThickness?: string
    insulin?: string
    bmi: string
    pedigree?: string
    diabetesAge?: string
    heartAge?: string
    heartSex?: string
    systolicBp: string
    cholesterol: string
    fastingBloodSugar?: string
    fastingGlucose: string
    thalach: string
    oldpeak: string
  }
  clinicalNotes: string
  diabetes?: DiseaseDecisionPair
  heart?: DiseaseDecisionPair
  synergyAlerts?: Array<{ severity: string; title: string; description: string }>
  integratedPlan?: string[]
  reasoningTrace?: string[]
}

export interface ClinicalContextType {
  // Clinician & Connection
  doctor: DoctorProfile
  updateDoctor: (doc: Partial<DoctorProfile>) => void
  signOut: () => void
  backendOnline: boolean
  databaseStatus: string
  apiVersion: string
  checkBackendHealth: () => Promise<void>

  // Theme
  dark: boolean
  toggleDark: () => void

  // A. Patient Details (Common for Both)
  patientId: string
  setPatientId: (v: string) => void
  patientName: string
  setPatientName: (v: string) => void
  age: string
  setAge: (v: string) => void
  sex: '' | 'Male' | 'Female'
  setSex: (v: '' | 'Male' | 'Female') => void
  familyHistory: '' | 'Yes' | 'No'
  setFamilyHistory: (v: '' | 'Yes' | 'No') => void
  smokingHistory: '' | 'Yes' | 'No'
  setSmokingHistory: (v: '' | 'Yes' | 'No') => void

  // B. Diabetes Model Inputs
  pregnancies: string
  setPregnancies: (v: string) => void
  glucose: string
  setGlucose: (v: string) => void
  diabetesBp: string
  setDiabetesBp: (v: string) => void
  skinThickness: string
  setSkinThickness: (v: string) => void
  insulin: string
  setInsulin: (v: string) => void
  bmi: string
  setBmi: (v: string) => void
  pedigree: string
  setPedigree: (v: string) => void
  diabetesAge: string
  setDiabetesAge: (v: string) => void

  // C. Heart Disease Model Inputs
  heartAge: string
  setHeartAge: (v: string) => void
  heartSex: '' | 'Male' | 'Female'
  setHeartSex: (v: '' | 'Male' | 'Female') => void
  cp: string
  setCp: (v: string) => void
  systolicBp: string
  setSystolicBp: (v: string) => void
  cholesterol: string
  setCholesterol: (v: string) => void
  fastingBloodSugar: '' | 'Yes' | 'No'
  setFastingBloodSugar: (v: '' | 'Yes' | 'No') => void
  restecg: string
  setRestecg: (v: string) => void
  thalach: string
  setThalach: (v: string) => void
  exerciseAngina: '' | 'Yes' | 'No'
  setExerciseAngina: (v: '' | 'Yes' | 'No') => void
  oldpeak: string
  setOldpeak: (v: string) => void
  slope: string
  setSlope: (v: string) => void
  ca: string
  setCa: (v: string) => void
  thal: string
  setThal: (v: string) => void
  clinicalNotes: string
  setClinicalNotes: (v: string) => void

  // BMI Calculator Helper
  showBmiCalc: boolean
  setShowBmiCalc: (v: boolean) => void
  heightCm: string
  setHeightCm: (v: string) => void
  weightKg: string
  setWeightKg: (v: string) => void
  calculateBmi: () => void

  // Prediction Mode & Results
  selectedMode: 'dual' | 'diabetes' | 'heart'
  setSelectedMode: (v: 'dual' | 'diabetes' | 'heart') => void
  threshold: number
  setThreshold: (v: number) => void
  evaluating: boolean
  evaluationError: string | null
  evaluationResult: UnifiedEvaluationState | null

  // Registry & History
  patientRegistry: PatientRegistryEntry[]
  savePatientToRegistry: (p: PatientRegistryEntry) => Promise<void>
  assessmentsList: AssessmentItem[]
  loadingHistory: boolean
  loadHistory: () => Promise<void>

  // Reports
  selectedReportPatientId: string
  setSelectedReportPatientId: (v: string) => void
  reportConditionFilter: 'both' | 'diabetes' | 'heart'
  setReportConditionFilter: (v: 'both' | 'diabetes' | 'heart') => void

  // Actions
  handleResetForm: () => void
  handleEvaluate: (modeOverride?: 'dual' | 'diabetes' | 'heart') => Promise<void>
}

const ClinicalContext = createContext<ClinicalContextType | undefined>(undefined)

export function ClinicalProvider({ children }: { children: ReactNode }) {
  const [doctor, setDoctor] = useState<DoctorProfile>({
    name: '',
    email: '',
    specialty: '',
    licenseId: '',
    hospital: '',
  })

  const [dark, setDark] = useState(false)
  const [backendOnline, setBackendOnline] = useState(false)
  const [databaseStatus, setDatabaseStatus] = useState('')
  const [apiVersion, setApiVersion] = useState('')

  // A. Patient Details (Common for Both) — all initialized empty (no demo defaults)
  const [patientId, setPatientId] = useState('')
  const [patientName, setPatientName] = useState('')
  const [age, setAgeState] = useState('')
  const [sex, setSexState] = useState<'' | 'Male' | 'Female'>('')
  const [familyHistory, setFamilyHistory] = useState<'' | 'Yes' | 'No'>('')
  const [smokingHistory, setSmokingHistory] = useState<'' | 'Yes' | 'No'>('')

  // B. Diabetes Model Inputs
  const [pregnancies, setPregnancies] = useState('')
  const [glucose, setGlucose] = useState('')
  const [diabetesBp, setDiabetesBp] = useState('')
  const [skinThickness, setSkinThickness] = useState('')
  const [insulin, setInsulin] = useState('')
  const [bmi, setBmi] = useState('')
  const [pedigree, setPedigree] = useState('')
  const [diabetesAge, setDiabetesAge] = useState('')

  // C. Heart Disease Model Inputs
  const [heartAge, setHeartAge] = useState('')
  const [heartSex, setHeartSex] = useState<'' | 'Male' | 'Female'>('')
  const [cp, setCp] = useState('')
  const [systolicBp, setSystolicBp] = useState('')
  const [cholesterol, setCholesterol] = useState('')
  const [fastingBloodSugar, setFastingBloodSugar] = useState<'' | 'Yes' | 'No'>('')
  const [restecg, setRestecg] = useState('')
  const [thalach, setThalach] = useState('')
  const [exerciseAngina, setExerciseAngina] = useState<'' | 'Yes' | 'No'>('')
  const [oldpeak, setOldpeak] = useState('')
  const [slope, setSlope] = useState('')
  const [ca, setCa] = useState('')
  const [thal, setThal] = useState('')
  const [clinicalNotes, setClinicalNotes] = useState('')

  // Sync common Age & Gender into Section B and C if not independently overridden
  const setAge = (val: string) => {
    setAgeState(val)
    setDiabetesAge((prev) => (prev === '' || prev === age ? val : prev))
    setHeartAge((prev) => (prev === '' || prev === age ? val : prev))
  }

  const setSex = (val: '' | 'Male' | 'Female') => {
    setSexState(val)
    setHeartSex((prev) => (prev === '' || prev === sex ? val : prev))
  }

  // BMI Calculator
  const [showBmiCalc, setShowBmiCalc] = useState(false)
  const [heightCm, setHeightCm] = useState('')
  const [weightKg, setWeightKg] = useState('')

  // Inference
  const [selectedMode, setSelectedMode] = useState<'dual' | 'diabetes' | 'heart'>('dual')
  const [threshold, setThreshold] = useState(0.5)
  const [evaluating, setEvaluating] = useState(false)
  const [evaluationError, setEvaluationError] = useState<string | null>(null)
  const [evaluationResult, setEvaluationResult] = useState<UnifiedEvaluationState | null>(null)

  // Registry & Assessments
  const [patientRegistry, setPatientRegistry] = useState<PatientRegistryEntry[]>([])
  const [assessmentsList, setAssessmentsList] = useState<AssessmentItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Reports
  const [selectedReportPatientId, setSelectedReportPatientId] = useState('')
  const [reportConditionFilter, setReportConditionFilter] = useState<'both' | 'diabetes' | 'heart'>('both')

  const checkBackendHealth = async () => {
    try {
      const res = await patientApi.health()
      setBackendOnline(true)
      setDatabaseStatus(res?.database_status || '')
      setApiVersion(res?.version || '')
    } catch {
      setBackendOnline(false)
      setDatabaseStatus('')
      setApiVersion('')
    }
  }

  const loadHistory = async () => {
    setLoadingHistory(true)
    try {
      const [histRes, ptsRes, healthRes] = await Promise.all([
        patientApi.history(),
        patientApi.listPatients(),
        patientApi.health().catch(() => null),
      ])
      setBackendOnline(true)
      if (healthRes) {
        setDatabaseStatus(healthRes.database_status || '')
        setApiVersion(healthRes.version || '')
      }
      const items = histRes?.items && Array.isArray(histRes.items) ? histRes.items : []
      setAssessmentsList(items)

      if (Array.isArray(ptsRes)) {
        const mapped: PatientRegistryEntry[] = ptsRes.map((rp) => {
          const latestAssessment = items.find((a) => a.patient_id === rp.patient_id)
          return {
            id: rp.patient_id,
            name: rp.name || '',
            age: rp.age ?? null,
            sex: rp.sex === 0 ? 'Female' : rp.sex === 1 ? 'Male' : null,
            status: latestAssessment ? `${latestAssessment.risk_tier} Risk` : 'Registered',
            updatedAt: rp.updated_at,
          }
        })
        setPatientRegistry(mapped)
      }

      const persistedIds = new Set<string>([
        ...items.map((a) => a.patient_id),
        ...(Array.isArray(ptsRes) ? ptsRes.map((p) => p.patient_id) : []),
      ])
      setEvaluationResult((prev) => {
        if (prev?.patientId && !persistedIds.has(prev.patientId)) {
          try {
            localStorage.removeItem(LAST_EVAL_KEY)
          } catch {}
          setSelectedReportPatientId('')
          return null
        }
        return prev
      })
    } catch {
      setBackendOnline(false)
      setDatabaseStatus('')
      setApiVersion('')
    } finally {
      setLoadingHistory(false)
    }
  }

  useEffect(() => {
    try {
      const savedDoc = localStorage.getItem(CLINICIAN_DOCTOR_KEY)
      if (savedDoc) {
        setDoctor(JSON.parse(savedDoc))
      }
      const savedTheme = localStorage.getItem('chroniccare_theme')
      if (savedTheme === 'dark') {
        setDark(true)
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      const savedEval = localStorage.getItem(LAST_EVAL_KEY)
      if (savedEval) {
        const parsed = JSON.parse(savedEval)
        setEvaluationResult(parsed)
        if (parsed?.patientId) {
          setSelectedReportPatientId(parsed.patientId)
        }
      }
    } catch {}
    loadHistory()
  }, [])

  const toggleDark = () => {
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

  const updateDoctor = (updates: Partial<DoctorProfile>) => {
    setDoctor((prev) => {
      const next = { ...prev, ...updates }
      localStorage.setItem(CLINICIAN_DOCTOR_KEY, JSON.stringify(next))
      return next
    })
  }

  const signOut = () => {
    killClinicianSession()
    window.location.href = '/login'
  }

  const calculateBmi = () => {
    const h = Number(heightCm) / 100
    const w = Number(weightKg)
    if (h > 0 && w > 0) {
      setBmi(parseFloat((w / (h * h)).toFixed(1)).toString())
      setShowBmiCalc(false)
    }
  }

  const handleResetForm = () => {
    setPatientId('')
    setPatientName('')
    setAgeState('')
    setSexState('')
    setFamilyHistory('')
    setSmokingHistory('')
    setPregnancies('')
    setGlucose('')
    setDiabetesBp('')
    setSkinThickness('')
    setInsulin('')
    setBmi('')
    setPedigree('')
    setDiabetesAge('')
    setHeartAge('')
    setHeartSex('')
    setCp('')
    setSystolicBp('')
    setCholesterol('')
    setFastingBloodSugar('')
    setRestecg('')
    setThalach('')
    setExerciseAngina('')
    setOldpeak('')
    setSlope('')
    setCa('')
    setThal('')
    setClinicalNotes('')
    setEvaluationResult(null)
    setEvaluationError(null)
  }

  const savePatientToRegistry = async (p: PatientRegistryEntry) => {
    setPatientRegistry((prev) => {
      const filtered = prev.filter((item) => item.id !== p.id)
      return [p, ...filtered]
    })
    await patientApi.register({
      patient_id: p.id,
      name: p.name || undefined,
      age: p.age ?? undefined,
      sex: p.sex === 'Male' ? 1 : p.sex === 'Female' ? 0 : undefined,
    })
    setBackendOnline(true)
  }

  const handleEvaluate = async (modeOverride?: 'dual' | 'diabetes' | 'heart') => {
    setEvaluationError(null)
    const mode = modeOverride || selectedMode

    const pId = patientId.trim()
    const pName = patientName.trim()
    const numCommonAge = Number(age)

    if (!pId) {
      setEvaluationError('Please enter Patient ID in Section A.')
      return
    }
    if (!age || isNaN(numCommonAge) || numCommonAge < 1 || numCommonAge > 120) {
      setEvaluationError('Please enter a valid Age (1–120 years) in Section A.')
      return
    }
    if (!sex) {
      setEvaluationError('Please select Gender in Section A.')
      return
    }
    if (!familyHistory) {
      setEvaluationError('Please select Family History (Yes / No) in Section A.')
      return
    }
    if (!smokingHistory) {
      setEvaluationError('Please select Smoking History (Yes / No) in Section A.')
      return
    }

    const effDiaAge = numCommonAge
    const effHeartAge = numCommonAge
    const effHeartSex = sex

    if (mode === 'dual' || mode === 'diabetes') {
      if (pregnancies.trim() === '' || isNaN(Number(pregnancies)) || Number(pregnancies) < 0 || Number(pregnancies) > 30) {
        setEvaluationError('Please enter Pregnancies (0–30) in Section B.')
        return
      }
      if (!glucose || isNaN(Number(glucose)) || Number(glucose) < 20 || Number(glucose) > 600) {
        setEvaluationError('Please enter Glucose Level (20–600 mg/dL) in Section B.')
        return
      }
      if (!diabetesBp || isNaN(Number(diabetesBp)) || Number(diabetesBp) < 20 || Number(diabetesBp) > 220) {
        setEvaluationError('Please enter Blood Pressure (20–220 mmHg) in Section B.')
        return
      }
      if (skinThickness.trim() === '' || isNaN(Number(skinThickness)) || Number(skinThickness) < 0 || Number(skinThickness) > 120) {
        setEvaluationError('Please enter Skin Thickness (0–120 mm) in Section B.')
        return
      }
      if (insulin.trim() === '' || isNaN(Number(insulin)) || Number(insulin) < 0 || Number(insulin) > 1000) {
        setEvaluationError('Please enter Insulin (0–1000 µU/mL) in Section B.')
        return
      }
      if (!bmi || isNaN(Number(bmi)) || Number(bmi) < 10 || Number(bmi) > 80) {
        setEvaluationError('Please enter BMI (10–80 kg/m²) in Section B.')
        return
      }
      if (pedigree.trim() === '' || isNaN(Number(pedigree)) || Number(pedigree) < 0 || Number(pedigree) > 5) {
        setEvaluationError('Please enter Diabetes Pedigree Function (0.0–5.0) in Section B.')
        return
      }
      if (!effDiaAge || isNaN(effDiaAge) || effDiaAge < 1 || effDiaAge > 120) {
        setEvaluationError('Please enter a valid Age in Section B.')
        return
      }
    }

    if (mode === 'dual' || mode === 'heart') {
      if (!effHeartAge || isNaN(effHeartAge) || effHeartAge < 1 || effHeartAge > 120) {
        setEvaluationError('Please enter a valid Age in Section C.')
        return
      }
      if (!effHeartSex) {
        setEvaluationError('Please select Sex in Section C.')
        return
      }
      if (!cp) {
        setEvaluationError('Please select Chest Pain Type in Section C.')
        return
      }
      if (!systolicBp || isNaN(Number(systolicBp)) || Number(systolicBp) < 60 || Number(systolicBp) > 260) {
        setEvaluationError('Please enter Resting Blood Pressure (60–260 mmHg) in Section C.')
        return
      }
      if (!cholesterol || isNaN(Number(cholesterol)) || Number(cholesterol) < 80 || Number(cholesterol) > 650) {
        setEvaluationError('Please enter Cholesterol (80–650 mg/dL) in Section C.')
        return
      }
      if (!fastingBloodSugar) {
        setEvaluationError('Please select Fasting Blood Sugar (> 120 mg/dL) in Section C.')
        return
      }
      if (!restecg) {
        setEvaluationError('Please select Resting ECG Results in Section C.')
        return
      }
      if (!thalach || isNaN(Number(thalach)) || Number(thalach) < 50 || Number(thalach) > 240) {
        setEvaluationError('Please enter Maximum Heart Rate Achieved (50–240 bpm) in Section C.')
        return
      }
      if (!exerciseAngina) {
        setEvaluationError('Please select Exercise Induced Angina in Section C.')
        return
      }
      if (oldpeak.trim() === '' || isNaN(Number(oldpeak)) || Number(oldpeak) < 0 || Number(oldpeak) > 10) {
        setEvaluationError('Please enter ST Depression (Oldpeak) (0–10) in Section C.')
        return
      }
      if (!slope) {
        setEvaluationError('Please select Slope of ST Segment in Section C.')
        return
      }
      if (ca === '') {
        setEvaluationError('Please select Number of Major Vessels (0–3) in Section C.')
        return
      }
      if (!thal) {
        setEvaluationError('Please select Thalassemia Result in Section C.')
        return
      }
    }

    setEvaluating(true)
    const commonSexBit = sex === 'Male' ? 1 : 0
    const heartSexBit = effHeartSex === 'Male' ? 1 : 0

    const diabetesPayload = {
      patient_id: pId,
      patient_name: pName || undefined,
      raw_age: effDiaAge,
      family_history: familyHistory,
      smoking_history: smokingHistory,
      Pregnancies: mode === 'heart' ? undefined : Number(pregnancies),
      Glucose: mode === 'heart' ? undefined : Number(glucose),
      BloodPressure: mode === 'heart' ? undefined : Number(diabetesBp),
      SkinThickness: mode === 'heart' ? undefined : Number(skinThickness),
      Insulin: mode === 'heart' ? undefined : Number(insulin),
      BMI: Number(bmi),
      DiabetesPedigreeFunction: mode === 'heart' ? undefined : Number(pedigree),
      HighBP:
        (diabetesBp ? Number(diabetesBp) >= 85 : false) ||
        (systolicBp ? Number(systolicBp) >= 130 : false)
          ? 1
          : 0,
      HighChol: cholesterol ? (Number(cholesterol) >= 200 ? 1 : 0) : 0,
      CholCheck: 1,
      Smoker: smokingHistory === 'Yes' ? 1 : 0,
      Stroke: 0,
      HeartDiseaseorAttack: 0,
      PhysActivity: Number(bmi) >= 30 ? 0 : 1,
      Fruits: 1,
      Veggies: 1,
      HvyAlcoholConsump: 0,
      AnyHealthcare: 1,
      NoDocbcCost: 0,
      GenHlth: 3,
      MentHlth: 0,
      PhysHlth: 0,
      DiffWalk: 0,
      Sex: commonSexBit,
      Age: ageToCdcBracket(effDiaAge),
      Education: 4,
      Income: 5,
      threshold,
    }

    const heartPayload = {
      patient_id: pId,
      patient_name: pName || undefined,
      age: effHeartAge,
      sex: heartSexBit,
      cp: Number(cp),
      trestbps: Number(systolicBp),
      chol: Number(cholesterol),
      fbs: fastingBloodSugar === 'Yes' ? 1 : 0,
      restecg: Number(restecg),
      thalach: Number(thalach),
      exang: exerciseAngina === 'Yes' ? 1 : 0,
      oldpeak: Number(oldpeak),
      slope: Number(slope),
      ca: Number(ca),
      thal: Number(thal),
      threshold,
    }

    try {
      let resultState: UnifiedEvaluationState

      const vitalsSnapshot = {
        age: String(numCommonAge),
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
        diabetesAge: String(effDiaAge),
        heartAge: String(effHeartAge),
        heartSex: effHeartSex,
        systolicBp,
        cholesterol,
        fastingBloodSugar,
        fastingGlucose: glucose,
        thalach,
        oldpeak,
      }

      if (mode === 'dual') {
        const res: ComprehensiveResponse = await patientApi.predictComprehensive({
          patient_id: pId,
          patient_name: pName || undefined,
          diabetes_data: diabetesPayload,
          heart_disease_data: heartPayload,
        })
        setBackendOnline(true)
        resultState = {
          mode: 'dual',
          patientId: res.patient_id || pId,
          patientName: res.patient_name || pName,
          evaluatedAt: new Date().toISOString(),
          overallUrgency: res.overall_urgency,
          vitals: vitalsSnapshot,
          clinicalNotes,
          diabetes: res.diabetes_assessment,
          heart: res.heart_disease_assessment,
          synergyAlerts: res.cardiometabolic_synergy_alerts,
          integratedPlan: res.integrated_management_plan,
          reasoningTrace: res.reasoning_trace,
        }
      } else if (mode === 'diabetes') {
        const res = await patientApi.predictDiabetes(diabetesPayload)
        setBackendOnline(true)
        resultState = {
          mode: 'diabetes',
          patientId: pId,
          patientName: pName,
          evaluatedAt: new Date().toISOString(),
          overallUrgency: res.decision_support.urgency,
          vitals: vitalsSnapshot,
          clinicalNotes,
          diabetes: res,
        }
      } else {
        const res = await patientApi.predictHeartDisease(heartPayload)
        setBackendOnline(true)
        resultState = {
          mode: 'heart',
          patientId: pId,
          patientName: pName,
          evaluatedAt: new Date().toISOString(),
          overallUrgency: res.decision_support.urgency,
          vitals: vitalsSnapshot,
          clinicalNotes,
          heart: res,
        }
      }

      setEvaluationResult(resultState)
      localStorage.setItem(LAST_EVAL_KEY, JSON.stringify(resultState))
      setSelectedReportPatientId(pId)
      if (mode === 'diabetes') setReportConditionFilter('diabetes')
      else if (mode === 'heart') setReportConditionFilter('heart')
      else setReportConditionFilter('both')

      await loadHistory()
    } catch (err: any) {
      setBackendOnline(false)
      setEvaluationError(
        err?.message ||
          'Failed to connect to the FastAPI inference server. Verify that the backend service is running.'
      )
    } finally {
      setEvaluating(false)
    }
  }

  return (
    <ClinicalContext.Provider
      value={{
        doctor,
        updateDoctor,
        signOut,
        backendOnline,
        databaseStatus,
        apiVersion,
        checkBackendHealth,
        dark,
        toggleDark,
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
        diabetesAge,
        setDiabetesAge,
        heartAge,
        setHeartAge,
        heartSex,
        setHeartSex,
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
        clinicalNotes,
        setClinicalNotes,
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
        setThreshold,
        evaluating,
        evaluationError,
        evaluationResult,
        patientRegistry,
        savePatientToRegistry,
        assessmentsList,
        loadingHistory,
        loadHistory,
        selectedReportPatientId,
        setSelectedReportPatientId,
        reportConditionFilter,
        setReportConditionFilter,
        handleResetForm,
        handleEvaluate,
      }}
    >
      {children}
    </ClinicalContext.Provider>
  )
}

export function useClinical() {
  const ctx = useContext(ClinicalContext)
  if (!ctx) {
    throw new Error('useClinical must be used within a ClinicalProvider')
  }
  return ctx
}
