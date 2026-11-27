export const CLINICIAN_LOGGED_IN_KEY = 'chroniccare_logged_in'
export const CLINICIAN_DOCTOR_KEY = 'chroniccare_doctor'
export const LAST_EVAL_KEY = 'chroniccare_last_eval'

export interface SessionDoctorProfile {
  name: string
  email: string
  licenseId?: string
  specialty?: string
  hospital?: string
}

export function isClinicianSessionActive(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(CLINICIAN_LOGGED_IN_KEY) === 'true'
  } catch {
    return false
  }
}

export function startClinicianSession(profile: SessionDoctorProfile): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CLINICIAN_LOGGED_IN_KEY, 'true')
    window.localStorage.setItem(
      CLINICIAN_DOCTOR_KEY,
      JSON.stringify({
        name: profile.name,
        email: profile.email,
        licenseId: profile.licenseId || '',
        specialty: profile.specialty || '',
        hospital: profile.hospital || '',
      })
    )
  } catch {}
}

export function killClinicianSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(CLINICIAN_LOGGED_IN_KEY)
    window.localStorage.removeItem(CLINICIAN_DOCTOR_KEY)
    window.localStorage.removeItem(LAST_EVAL_KEY)
  } catch {}
}
