const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000/api/v1'

export class ApiHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiHttpError'
    this.status = status
  }
}

export async function apiRequest<T = any>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 3000)
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: init?.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
    clearTimeout(timeoutId)
    if (!response.ok) {
      const errorText = await response.text()
      let message = errorText || `Request failed with ${response.status}`
      try {
        const parsed = JSON.parse(errorText)
        if (parsed?.detail) {
          message =
            typeof parsed.detail === 'string'
              ? parsed.detail
              : JSON.stringify(parsed.detail)
        }
      } catch {
        // Keep raw text when response is not JSON
      }
      throw new ApiHttpError(response.status, message)
    }
    return response.json() as Promise<T>
  } catch (err) {
    clearTimeout(timeoutId)
    throw err
  }
}

export interface PatientPayload {
  patient_id: string
  name?: string
  age?: number
  sex?: number
}

export interface PatientRecord {
  patient_id: string
  name?: string | null
  age?: number | null
  sex?: number | null
  created_at: string
  updated_at: string
}

export interface AuthLoginPayload {
  email: string
  password: string
}

export interface AuthSignupPayload {
  name: string
  email: string
  password: string
  license_id?: string
  specialty?: string
  hospital?: string
}

export interface AssessmentItem {
  id: number
  assessment_id: string
  patient_id: string
  condition: string
  prediction: number
  probability: number
  risk_tier: string
  risk_color: string
  threshold: number
  urgency?: string | null
  created_at: string
}

export interface AssessmentHistoryResponse {
  total: number
  items: AssessmentItem[]
}

export interface FeatureContribution {
  feature: string
  label: string
  value: number
  coefficient: number
  scaled_value: number
  impact: number
  direction: string
  category?: string
  unit?: string
}

export interface PredictionOutput {
  condition: string
  prediction: number
  probability: number
  percentage: number
  threshold: number
  risk_tier: string
  risk_color: string
  feature_contributions: FeatureContribution[]
  top_risk_factors: FeatureContribution[]
  top_protective_factors: FeatureContribution[]
  assessment_id?: string
  patient_id?: string
  patient_name?: string
  clinical_target_note?: string
}

export interface DecisionSupportOutput {
  condition: string
  urgency: string
  risk_tier: string
  probability: number
  clinical_alerts: Array<{ severity: string; title: string; description: string }>
  recommended_diagnostic_workup: Array<{
    test: string
    guideline: string
    rationale: string
  }>
  lifestyle_action_plan: Array<{ domain: string; target: string; action: string }>
  clinical_discussion_points: string[]
  reasoning_trace: string[]
}

export interface DiseaseDecisionPair {
  prediction: PredictionOutput
  decision_support: DecisionSupportOutput
}

export interface ComprehensiveResponse {
  comprehensive_id?: string
  patient_id?: string
  patient_name?: string
  overall_urgency: string
  diabetes_assessment: DiseaseDecisionPair
  heart_disease_assessment: DiseaseDecisionPair
  cardiometabolic_synergy_alerts: Array<{
    severity: string
    title: string
    description: string
  }>
  integrated_management_plan: string[]
  reasoning_trace: string[]
}

export interface ExplainabilitySummary {
  condition: string
  model_name: string
  feature_count: number
  top_influential_features: Array<{
    feature: string
    label: string
    coefficient: number
    impact_direction: string
  }>
  clinical_context: string
}

export const patientApi = {
  health: () => apiRequest<any>('/health'),
  register: (payload: PatientPayload) =>
    apiRequest<PatientRecord>('/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  signup: (payload: AuthSignupPayload) =>
    apiRequest<any>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: AuthLoginPayload) =>
    apiRequest<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPatient: (patientId: string) =>
    apiRequest<PatientRecord>(`/patients/${encodeURIComponent(patientId)}`),
  listPatients: () => apiRequest<PatientRecord[]>('/patients'),
  history: (patientId?: string): Promise<AssessmentHistoryResponse> =>
    apiRequest<AssessmentHistoryResponse>(
      patientId
        ? `/history/assessments?patient_id=${encodeURIComponent(patientId)}`
        : '/history/assessments'
    ),
  getAssessmentDetails: (assessmentId: string) =>
    apiRequest<any>(`/history/assessments/${encodeURIComponent(assessmentId)}`),
  predictDiabetes: (payload: any) =>
    apiRequest<DiseaseDecisionPair>('/decision-support/diabetes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictHeartDisease: (payload: any) =>
    apiRequest<DiseaseDecisionPair>('/decision-support/heart-disease', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictComprehensive: (payload: any) =>
    apiRequest<ComprehensiveResponse>('/decision-support/comprehensive', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getExplainability: () =>
    apiRequest<ExplainabilitySummary[]>('/explainability/summary'),
  simulateThreshold: (
    probability: number,
    condition: string,
    currentThreshold: number
  ) =>
    apiRequest<any>(
      `/simulate/threshold?probability=${probability}&condition=${encodeURIComponent(
        condition
      )}&current_threshold=${currentThreshold}`,
      { method: 'POST' }
    ),
}

export interface AdminAuditLogItem {
  id: number
  action: string
  entity_type: string
  entity_id: string
  details?: Record<string, any> | string | null
  created_at: string
}

export interface AdminClinicianItem {
  id: number
  name: string
  email: string
  license_id: string
  specialty: string
  hospital: string
  approval_status: 'pending' | 'approved' | 'rejected'
  reviewed_at?: string | null
  created_at: string
}

export interface AdminOverviewResponse {
  health: {
    status: string
    database_backend: string
    database_status: string
    version: string
    diabetes_model: string
    heart_disease_model: string
    admin_passcode_configured: boolean
    server_time: string
  }
  counts: {
    patients: number
    clinicians: number
    pending_approvals: number
    assessments: number
    comprehensive_assessments: number
    audit_logs: number
  }
  risk_distribution: {
    high: number
    moderate: number
    low: number
  }
  recent_audit_logs: AdminAuditLogItem[]
}

export const internalAdminApi = {
  verifyPasscode: (passcode: string) =>
    apiRequest<{ authenticated: boolean; token: string; expires_at: string }>(
      '/internal-admin/verify',
      {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      }
    ),
  overview: (token: string) =>
    apiRequest<AdminOverviewResponse>('/internal-admin/overview', {
      headers: { 'X-Admin-Token': token },
    }),
  listClinicians: (token: string, approvalStatus?: string) =>
    apiRequest<{ total: number; items: AdminClinicianItem[] }>(
      approvalStatus
        ? `/internal-admin/clinicians?approval_status=${encodeURIComponent(approvalStatus)}`
        : '/internal-admin/clinicians',
      {
        headers: { 'X-Admin-Token': token },
      }
    ),
  createClinician: (token: string, payload: AuthSignupPayload) =>
    apiRequest<{ status: string; doctor: any }>('/internal-admin/clinicians', {
      method: 'POST',
      headers: { 'X-Admin-Token': token },
      body: JSON.stringify(payload),
    }),
  updateClinicianApproval: (
    token: string,
    clinicianId: number,
    approvalStatus: 'approved' | 'rejected' | 'pending'
  ) =>
    apiRequest<{ status: string; clinician: AdminClinicianItem }>(
      `/internal-admin/clinicians/${clinicianId}/approval`,
      {
        method: 'PATCH',
        headers: { 'X-Admin-Token': token },
        body: JSON.stringify({ approval_status: approvalStatus }),
      }
    ),
  deleteClinician: (token: string, clinicianId: number) =>
    apiRequest<{ status: string; deleted: { id: number; name: string; email: string } }>(
      `/internal-admin/clinicians/${clinicianId}`,
      {
        method: 'DELETE',
        headers: { 'X-Admin-Token': token },
      }
    ),
  listAuditLogs: (token: string, action?: string) =>
    apiRequest<{ total: number; items: AdminAuditLogItem[] }>(
      action
        ? `/internal-admin/audit-logs?action=${encodeURIComponent(action)}`
        : '/internal-admin/audit-logs',
      {
        headers: { 'X-Admin-Token': token },
      }
    ),
}
