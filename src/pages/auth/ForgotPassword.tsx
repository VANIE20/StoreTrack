// ============================================
// STORETRACK - FORGOT PASSWORD PAGE
// src/pages/auth/ForgotPassword.tsx
// ============================================
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sendPasswordReset } from '../../supabase/auth'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setError('')
    const { error: err } = await sendPasswordReset(email.trim().toLowerCase())
    setLoading(false)
    if (err) {
      setError(err)
    } else {
      setSent(true)
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-canvas-dark flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 btn-primary-bg rounded-xl mb-3">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-primary dark:text-primary">Reset Password</h1>
          <p className="text-sm text-primary0 dark:text-tertiary mt-1">StoreTrack</p>
        </div>

        <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-default dark:border-default p-6">
          {sent ? (
            <div className="text-center">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-accent-light rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-accent dark:text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="font-semibold text-primary dark:text-primary mb-1">Check your email</h3>
              <p className="text-sm text-primary0 dark:text-tertiary mb-4">
                We sent a reset link to <strong>{email}</strong>. Check your inbox and click the link.
              </p>
              <Link
                to="/login"
                className="text-sm text-accent dark:text-accent hover:text-accent dark:hover:text-accent font-medium"
              >
                Back to login
              </Link>
            </div>
          ) : (
            <>
              <h2 className="text-sm font-medium text-stone-700 dark:text-tertiary mb-4">
                Enter your email and we'll send you a password reset link.
              </h2>

              {error && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl text-sm text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-tertiary mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="w-full btn-primary-bg btn-primary-hover disabled:bg-stone-200 dark:disabled:bg-stone-700 disabled:text-tertiary dark:disabled:text-primary0 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
                >
                  {loading ? 'Sending...' : 'Send reset link'}
                </button>
              </form>

              <div className="mt-4 text-center">
                <Link to="/login" className="text-sm text-primary0 dark:text-tertiary hover:text-stone-700 dark:hover:text-tertiary">
                  ← Back to login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
