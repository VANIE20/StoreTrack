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

export default function StaffForm({ staff, business_id, onClose, onDone }: Props) {
  const isEdit = !!staff

  const [fullName, setFullName] = useState(staff?.full_name ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>(staff?.role === 'admin' ? 'manager' : (staff?.role ?? 'cashier'))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    setError('')

    if (!fullName.trim()) {
      setError('Please enter a full name.')
      return
    }

    if (isEdit) {
      setSaving(true)
      const { profile, error: updateError } = await updateStaff(staff!.id, {
        full_name: fullName.trim(),
        role,
      })
      setSaving(false)

      if (updateError || !profile) {
        setError(updateError ?? 'Failed to update staff.')
        return
      }
      onDone(profile, false)
      return
    }

    // Create
    if (!email.trim()) {
      setError('Please enter an email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (role === 'admin') {
      setError('Cannot create another admin from here.')
      return
    }

    setSaving(true)
    const result = await createStaff(email.trim(), password, fullName.trim(), role, business_id)
    setSaving(false)

    if (!result.success) {
      setError(result.error ?? 'Failed to create account.')
      return
    }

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

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl overflow-hidden shadow-xl">

        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <p className="font-bold text-gray-900 text-sm">
            {isEdit ? 'Edit staff' : 'Add staff'}
          </p>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">

          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="e.g. Juan dela Cruz"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              autoFocus
            />
          </div>

          {!isEdit && (
            <>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                />
              </div>
            </>
          )}

          {/* Role selector */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Role</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setRole('manager')}
                className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                  role === 'manager'
                    ? 'bg-green-50 border-green-200 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                Manager
              </button>
              <button
                onClick={() => setRole('cashier')}
                className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                  role === 'cashier'
                    ? 'bg-green-50 border-green-200 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                Cashier
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              {role === 'manager'
                ? 'Can manage products, view reports, and process sales.'
                : 'Can only access the POS to process sales.'}
            </p>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 text-sm font-medium text-gray-500 border border-gray-200 py-2.5 rounded-xl hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 text-sm font-medium text-white bg-green-600 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
