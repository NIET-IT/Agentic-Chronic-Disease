'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Search, Stethoscope, UserPlus, X } from 'lucide-react'
import { useClinical } from '@/lib/clinical-context'
import { RiskTierBadge, SegmentedControl } from '@/components/ui-elements'
import { cn } from '@/lib/utils'

export default function PatientsPage() {
  const router = useRouter()
  const {
    backendOnline,
    patientRegistry,
    savePatientToRegistry,
    setPatientId,
    setPatientName,
    setAge,
    setSex,
    setSelectedReportPatientId,
  } = useClinical()

  const [searchQuery, setSearchQuery] = useState('')
  const [filterTier, setFilterTier] = useState<string>('all')
  const [showAddModal, setShowAddModal] = useState(false)
  const [modalError, setModalError] = useState('')

  const [newId, setNewId] = useState('')
  const [newName, setNewName] = useState('')
  const [newAge, setNewAge] = useState('')
  const [newSex, setNewSex] = useState<'' | 'Male' | 'Female'>('')

  const filteredPatients = patientRegistry.filter((p) => {
    const matchesSearch =
      (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.id.toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false
    if (filterTier === 'all') return true
    const s = p.status.toLowerCase()
    if (filterTier === 'high') return s.includes('high')
    if (filterTier === 'moderate') return s.includes('moderate')
    if (filterTier === 'low') return s.includes('low')
    return true
  })

  const handleEvaluatePatient = (p: (typeof patientRegistry)[0]) => {
    setPatientId(p.id)
    setPatientName(p.name || '')
    setAge(p.age ? String(Math.round(p.age)) : '')
    setSex(p.sex || '')
    router.push('/dashboard/predictions')
  }

  const handleViewReport = (p: (typeof patientRegistry)[0]) => {
    setSelectedReportPatientId(p.id)
    setPatientId(p.id)
    setPatientName(p.name || '')
    router.push('/dashboard/reports')
  }

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault()
    setModalError('')
    if (!newId.trim() || !newName.trim() || !newAge || !newSex) {
      setModalError('All fields are required.')
      return
    }

    const newPatient = {
      id: newId.trim(),
      name: newName.trim(),
      age: Number(newAge),
      sex: newSex,
      status: 'Registered',
      updatedAt: new Date().toISOString(),
    }

    try {
      await savePatientToRegistry(newPatient)
      setShowAddModal(false)
      setNewId('')
      setNewName('')
      setNewAge('')
      setNewSex('')
      handleEvaluatePatient(newPatient)
    } catch {
      setModalError('Failed to save patient to backend database.')
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Patient Registry
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Patient EHR records synchronized with clinical database.
          </p>
        </div>

        <button
          onClick={() => {
            setModalError('')
            setShowAddModal(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3.5 py-2 text-xs font-medium text-white transition self-start sm:self-auto"
        >
          <UserPlus className="size-3.5" />
          <span>Register Patient</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by patient name or MRN..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {['all', 'high', 'moderate', 'low'].map((tier) => (
            <button
              key={tier}
              onClick={() => setFilterTier(tier)}
              className={cn(
                'rounded-lg px-3 py-1.5 font-medium transition capitalize border',
                filterTier === tier
                  ? 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Directory Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Patient</th>
                <th className="px-5 py-3.5">MRN / ID</th>
                <th className="px-5 py-3.5">Age / Sex</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    {backendOnline
                      ? 'No patients registered yet.'
                      : 'Unable to load registry — verify that the FastAPI backend is running.'}
                  </td>
                </tr>
              ) : (
                filteredPatients.map((p) => {
                  const label = p.name || p.id
                  const initials = label
                    .split(' ')
                    .filter(Boolean)
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()

                  const isAssessed = p.status.includes('Risk')
                  const derivedTier = p.status.includes('High')
                    ? 'High'
                    : p.status.includes('Moderate')
                      ? 'Moderate'
                      : 'Low'

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {initials}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {p.name || 'Unnamed Patient'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-slate-600 dark:text-slate-300">
                        {p.id}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 tabular-nums">
                        {p.age ? `${Math.round(p.age)} yrs` : '—'} • {p.sex || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        {isAssessed ? (
                          <RiskTierBadge tier={derivedTier} />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                            <span className="size-1.5 rounded-full bg-slate-400" />
                            {p.status}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleEvaluatePatient(p)}
                            className="inline-flex items-center gap-1 rounded-md bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900 transition"
                          >
                            <Stethoscope className="size-3" />
                            <span>Evaluate</span>
                          </button>
                          <button
                            onClick={() => handleViewReport(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                          >
                            <FileText className="size-3" />
                            <span>Report</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Register New Patient
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePatient} className="mt-4 space-y-4">
              {modalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter patient name"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Medical Record Number (MRN)
                </label>
                <input
                  type="text"
                  required
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="Enter MRN / Patient ID"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Age (Years)
                  </label>
                  <input
                    type="number"
                    required
                    min="18"
                    max="120"
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    placeholder="Years"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Biological Sex
                  </label>
                  <SegmentedControl
                    value={newSex}
                    onChange={setNewSex}
                    columns={2}
                    options={[
                      { value: 'Male', label: 'Male' },
                      { value: 'Female', label: 'Female' },
                    ]}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 py-2 text-xs font-medium text-white transition"
                >
                  Save &amp; Evaluate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}
