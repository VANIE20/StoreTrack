// ============================================
// STORETRACK - STAFF FORM (Add / Edit)
// src/pages/staff/StaffForm.tsx
// ============================================
import { useState } from 'react'
import { createStaff, updateStaff } from '../../supabase/staff'
import type { Profile, Role } from '../../types'

interface Props {
  staff: Profile | null
  business_id: string
  onClose: () => void
  onDone: (profile: Profile, isNew: boolean) => void
}

const ROLES: { value: Role; label: string; desc: string; color: string; active: string }[] = [
  {
    value: 'manager',
    label: 'Manager',
    desc: 'Manage products, view reports, and process sales.',
    color: 'text-blue-600 dark:text-blue-400',
    active: 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 ring-1 ring-blue-200 dark:ring-blue-800',
  },
  {
    value: 'cashier',
    label: 'Cashier',
    desc: 'POS access only — process sales at the counter.',
    color: 'text-accent dark:text-accent',
    active: 'bg-accent-light dark:bg-accent-light border-emerald-300 dark:border-emerald-700 ring-1 ring-emerald-200 dark:ring-emerald-800',
  },
]

function initials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'
}

export default function StaffForm({ staff, business_id, onClose, onDone }: Props) {
  const isEdit = !!staff

  const [fullName, setFullName] = useState(staff?.full_name ?? '')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [role, setRole]         = useState<Role>(
    staff?.role === 'admin' ? 'manager' : (staff?.role ?? 'cashier')
  )
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const handleSubmit = async () => {
    setError('')

    if (!fullName.trim()) { setError('Please enter a full name.'); return }

    if (isEdit) {
      setSaving(true)
      const { profile, error: updateError } = await updateStaff(staff!.id, {
        full_name: fullName.trim(),
        role,
      })
      setSaving(false)
      if (updateError || !profile) { setError(updateError ?? 'Failed to update staff.'); return }
      onDone(profile, false)
      return
    }

    if (!email.trim()) { setError('Please enter an email address.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (role === 'admin') { setError('Cannot create another admin from here.'); return }

    setSaving(true)
    const result = await createStaff(email.trim(), password, fullName.trim(), role, business_id)
    setSaving(false)

    if (!result.success) { setError(result.error ?? 'Failed to create account.'); return }

    onDone(
      {
        id: '',
        business_id,
        full_name: fullName.trim(),
        role,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as Profile,
      true
    )
  }

  const selectedRole = ROLES.find(r => r.value === role)!

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-surface-dark w-full sm:max-w-sm sm:rounded-xl rounded-t-2xl overflow-hidden shadow-2xl">

        {/* ── Header ── */}
        <div className="px-5 py-4 border-b border-default dark:border-default flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Live avatar preview */}
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
              role === 'manager' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'bg-emerald-100 dark:bg-accent-light text-accent dark:text-accent'
            }`}>
              {initials(fullName || (isEdit ? staff!.full_name : ''))}
            </div>
            <div>
              <p className="font-bold text-primary dark:text-primary text-sm leading-tight">
                {isEdit ? 'Edit staff member' : 'Add staff member'}
              </p>
              {isEdit && <p className="text-xs text-tertiary dark:text-primary0">{staff!.full_name}</p>}
            </div>
          </div>
          <button onClick={onClose} className="text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Body ── */}
        <div className="p-5 space-y-4">

          {/* Full name */}
          <div>
            <label className="text-xs font-semibold text-primary0 dark:text-tertiary mb-1.5 block uppercase tracking-wide">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="e.g. Juan dela Cruz"
              className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-900/30 transition-all"
              autoFocus
            />
          </div>

          {/* Email + password (create only) */}
          {!isEdit && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-primary0 dark:text-tertiary mb-1.5 block uppercase tracking-wide">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-900/30 transition-all"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-primary0 dark:text-tertiary mb-1.5 block uppercase tracking-wide">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    className="w-full px-3 py-2.5 pr-10 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-900/30 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary"
                  >
                    {showPass ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {/* Password strength bar */}
                {password.length > 0 && (
                  <div className="mt-1.5 h-1 rounded-full bg-canvas dark:bg-surface-alt overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        password.length < 8 ? 'bg-red-400 dark:bg-red-500 w-1/4' :
                        password.length < 12 ? 'bg-yellow-400 dark:bg-yellow-500 w-2/4' :
                        'bg-green-400 dark:bg-green-500 w-full'
                      }`}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Role selector */}
          <div>
            <label className="text-xs font-semibold text-primary0 dark:text-tertiary mb-2 block uppercase tracking-wide">Role</label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map(r => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={`text-left px-3 py-2.5 rounded-xl border-2 transition-all ${
                    role === r.value
                      ? r.active
                      : 'border-default dark:border-default hover:border-default dark:hover:border-default bg-stone-50 dark:bg-surface-alt/60'
                  }`}
                >
                  <p className={`text-sm font-semibold ${role === r.value ? r.color : 'text-stone-600 dark:text-tertiary'}`}>
                    {r.label}
                  </p>
                </button>
              ))}
            </div>
            {/* Role description */}
            <p className={`text-xs mt-2 px-1 ${selectedRole.color} opacity-80`}>
              {selectedRole.desc}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-xl px-3 py-2.5 flex items-start gap-2">
              <svg className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 text-sm font-semibold text-primary0 dark:text-tertiary border border-default dark:border-default py-2.5 rounded-xl hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 text-sm font-semibold text-white btn-primary-bg py-2.5 rounded-xl btn-primary-hover disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}