// ============================================
// STORETRACK - STAFF MANAGEMENT
// src/pages/staff/StaffList.tsx
// ============================================
import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getStaff, setStaffActive } from '../../supabase/staff'
import { formatDate } from '../../utils'
import type { Profile } from '../../types'
import StaffForm from './StaffForm'

const roleLabels: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
}

const roleColors: Record<string, string> = {
  admin: 'bg-purple-50 text-purple-700',
  manager: 'bg-blue-50 text-blue-700',
  cashier: 'bg-gray-100 text-gray-700',
}

export default function StaffList() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [staff, setStaff] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editStaff, setEditStaff] = useState<Profile | null>(null)
  const [toggling, setToggling] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getStaff(business_id)
    setStaff(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const handleToggleActive = async (member: Profile) => {
    if (member.id === user?.id) return // can't disable yourself
    setToggling(member.id)
    await setStaffActive(member.id, !member.is_active)
    setStaff(prev => prev.map(s => s.id === member.id ? { ...s, is_active: !s.is_active } : s))
    setToggling(null)
  }

  const handleFormDone = (profile: Profile, isNew: boolean) => {
    setShowForm(false)
    setEditStaff(null)
    if (isNew) {
      // New accounts need a refetch since we don't have the real id until confirmed
      load()
    } else {
      setStaff(prev => prev.map(s => s.id === profile.id ? profile : s))
    }
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Staff</h1>
          <p className="text-sm text-gray-500">{staff.length} accounts</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add staff
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
          </svg>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Name</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Added</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {staff.map(member => (
                  <tr key={member.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {member.full_name}
                      {member.id === user?.id && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${roleColors[member.role]}`}>
                        {roleLabels[member.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                        member.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {member.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(member.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {member.role !== 'admin' && (
                          <button
                            onClick={() => setEditStaff(member)}
                            className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors"
                          >
                            Edit
                          </button>
                        )}
                        {member.id !== user?.id && member.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleActive(member)}
                            disabled={toggling === member.id}
                            className={`text-xs px-2 py-1 rounded-lg transition-colors ${
                              member.is_active
                                ? 'text-red-400 hover:text-red-600 hover:bg-red-50'
                                : 'text-green-600 hover:text-green-700 hover:bg-green-50'
                            }`}
                          >
                            {toggling === member.id ? '...' : member.is_active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {staff.map(member => (
              <div key={member.id} className="bg-white rounded-xl border border-gray-100 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">
                      {member.full_name}
                      {member.id === user?.id && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">Added {formatDate(member.created_at)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${roleColors[member.role]}`}>
                      {roleLabels[member.role]}
                    </span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      member.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-400'
                    }`}>
                      {member.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                </div>
                {member.role !== 'admin' && (
                  <div className="flex gap-2 mt-3 pt-3 border-t border-gray-50">
                    <button
                      onClick={() => setEditStaff(member)}
                      className="flex-1 text-xs font-medium text-gray-600 border border-gray-200 py-2 rounded-lg hover:bg-gray-50"
                    >
                      Edit
                    </button>
                    {member.id !== user?.id && (
                      <button
                        onClick={() => handleToggleActive(member)}
                        disabled={toggling === member.id}
                        className={`flex-1 text-xs font-medium py-2 rounded-lg border ${
                          member.is_active
                            ? 'text-red-500 border-red-100 hover:bg-red-50'
                            : 'text-green-600 border-green-100 hover:bg-green-50'
                        }`}
                      >
                        {toggling === member.id ? '...' : member.is_active ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Form modal */}
      {(showForm || editStaff) && (
        <StaffForm
          staff={editStaff}
          business_id={business_id}
          onClose={() => { setShowForm(false); setEditStaff(null) }}
          onDone={handleFormDone}
        />
      )}
    </div>
  )
}
