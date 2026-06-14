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

const rolePill: Record<string, string> = {
  admin:   'badge badge-gold',
  manager: 'badge badge-blue',
  cashier: 'bg-canvas dark:bg-surface-alt text-secondary dark:text-tertiary ring-1 ring-stone-200 dark:ring-stone-700',
}

const avatarBg: Record<string, string> = {
  admin:   'bg-accent-light text-accent',
  manager: 'bg-info-light text-info',
  cashier: 'bg-emerald-100 dark:bg-accent-light text-accent dark:text-accent',
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function StaffList() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [staff, setStaff]     = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm]   = useState(false)
  const [editStaff, setEditStaff] = useState<Profile | null>(null)
  const [toggling, setToggling]   = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getStaff(business_id)
    setStaff(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const handleToggleActive = async (member: Profile) => {
    if (member.id === user?.id) return
    setToggling(member.id)
    await setStaffActive(member.id, !member.is_active)
    setStaff(prev => prev.map(s => s.id === member.id ? { ...s, is_active: !s.is_active } : s))
    setToggling(null)
  }

  const handleFormDone = (profile: Profile, isNew: boolean) => {
    setShowForm(false)
    setEditStaff(null)
    if (isNew) {
      load()
    } else {
      setStaff(prev => prev.map(s => s.id === profile.id ? profile : s))
    }
  }

  const activeCount   = staff.filter(s => s.is_active).length
  const inactiveCount = staff.length - activeCount

  return (
    <div className="space-y-5 max-w-3xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-primary dark:text-primary">Staff</h1>
          <p className="text-sm text-primary0 dark:text-tertiary">
            {activeCount} active{inactiveCount > 0 && `, ${inactiveCount} disabled`}
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 btn-primary-bg btn-primary-hover text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          Add staff
        </button>
      </div>

      {/* ── Loading ── */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <svg className="animate-spin w-6 h-6 text-accent dark:text-accent" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
          </svg>
        </div>

      ) : staff.length === 0 ? (
        /* ── Empty state ── */
        <div className="text-center py-16  dark:bg-surface-dark rounded-xl border border-default dark:border-default">
          <div className="w-12 h-12 rounded-full bg-canvas dark:bg-surface-alt flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-tertiary dark:text-primary0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <p className="text-sm font-medium text-secondary dark:text-tertiary">No staff yet</p>
          <p className="text-xs text-tertiary dark:text-primary0 mt-1">Add your first team member to get started.</p>
        </div>

      ) : (
        <>
          {/* ── Desktop table ── */}
          <div className="hidden md:block  dark:bg-surface-dark rounded-xl border border-default dark:border-default overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 dark:bg-surface-alt/60 border-b border-default dark:border-default">
                <tr>
                  <th className="text-left px-5 py-3 font-medium text-tertiary dark:text-primary0 text-xs uppercase tracking-wide">Member</th>
                  <th className="text-left px-4 py-3 font-medium text-tertiary dark:text-primary0 text-xs uppercase tracking-wide">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-tertiary dark:text-primary0 text-xs uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-tertiary dark:text-primary0 text-xs uppercase tracking-wide">Joined</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {staff.map(member => (
                  <tr key={member.id} className={`transition-colors ${member.is_active ? 'hover:bg-stone-50 dark:hover:bg-surface-alt/60' : 'bg-stone-50/60 dark:bg-surface-alt/60 opacity-70'}`}>

                    {/* Avatar + name */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${avatarBg[member.role]}`}>
                          {initials(member.full_name)}
                        </div>
                        <div>
                          <p className="font-semibold text-primary dark:text-primary leading-snug">
                            {member.full_name}
                          </p>
                          {member.id === user?.id && (
                            <p className="text-xs text-tertiary dark:text-primary0">You</p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${rolePill[member.role]}`}>
                        {roleLabels[member.role]}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${member.is_active ? 'bg-accent-light0' : 'bg-stone-300 '}`} />
                        {member.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-tertiary dark:text-primary0 text-xs whitespace-nowrap">{formatDate(member.created_at)}</td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {member.role !== 'admin' && (
                          <button
                            onClick={() => setEditStaff(member)}
                            className="text-xs text-primary0 dark:text-tertiary hover:text-primary dark:hover:text-primary px-3 py-1.5 rounded-lg hover:bg-canvas dark:hover:bg-surface-alt transition-colors font-medium"
                          >
                            Edit
                          </button>
                        )}
                        {member.id !== user?.id && member.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleActive(member)}
                            disabled={toggling === member.id}
                            className={`text-xs px-3 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-40 ${
                              member.is_active
                                ? 'text-red-400 dark:text-red-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
                                : 'text-accent dark:text-accent hover:text-accent dark:hover:text-accent hover:bg-accent-light dark:hover:bg-accent-light'
                            }`}
                          >
                            {toggling === member.id ? '…' : member.is_active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <div className="md:hidden space-y-2.5">
            {staff.map(member => (
              <div
                key={member.id}
                className={` dark:bg-surface-dark rounded-xl border border-default dark:border-default p-4 shadow-sm transition-opacity ${!member.is_active ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center gap-3">

                  {/* Avatar */}
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${avatarBg[member.role]}`}>
                    {initials(member.full_name)}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-primary dark:text-primary text-sm leading-snug">
                        {member.full_name}
                      </p>
                      {member.id === user?.id && (
                        <span className="text-xs text-tertiary dark:text-primary0">(you)</span>
                      )}
                    </div>
                    <p className="text-xs text-tertiary dark:text-primary0 mt-0.5">Since {formatDate(member.created_at)}</p>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${rolePill[member.role]}`}>
                      {roleLabels[member.role]}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-xs font-medium`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${member.is_active ? 'bg-accent-light0' : 'bg-stone-300 '}`} />
                      <span className={member.is_active ? 'text-accent dark:text-accent' : 'text-tertiary dark:text-primary0'}>
                        {member.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </span>
                  </div>
                </div>

                {member.role !== 'admin' && (
                  <div className="flex gap-2 mt-3.5 pt-3.5 border-t border-default dark:border-default">
                    <button
                      onClick={() => setEditStaff(member)}
                      className="flex-1 text-xs font-semibold text-secondary dark:text-tertiary border border-default dark:border-default py-2 rounded-xl hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors"
                    >
                      Edit
                    </button>
                    {member.id !== user?.id && (
                      <button
                        onClick={() => handleToggleActive(member)}
                        disabled={toggling === member.id}
                        className={`flex-1 text-xs font-semibold py-2 rounded-xl border transition-colors disabled:opacity-40 ${
                          member.is_active
                            ? 'text-red-500 dark:text-red-400 border-red-100 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/20'
                            : 'text-accent dark:text-accent border-emerald-100 dark:border-emerald-800 hover:bg-accent-light dark:hover:bg-accent-light'
                        }`}
                      >
                        {toggling === member.id ? '…' : member.is_active ? 'Disable' : 'Enable'}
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