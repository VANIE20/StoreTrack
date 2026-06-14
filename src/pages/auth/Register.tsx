// ============================================
// STORETRACK - REGISTER PAGE
// src/pages/auth/Register.tsx
// ============================================
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { registerAdmin } from '../../supabase/auth'

const registerSchema = z.object({
  full_name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string(),
  business_name: z.string().min(2, 'Enter your store name'),
  business_phone: z.string().optional(),
  business_address: z.string().optional(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],
})

type RegisterForm = z.infer<typeof registerSchema>

export default function Register() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterForm) => {
    setServerError('')
    const result = await registerAdmin(
      data.email,
      data.password,
      data.full_name,
      data.business_name,
      data.business_phone,
      data.business_address
    )

    if (result.error) {
      setServerError(result.error)
      return
    }

    setSuccess(true)
  }

  if (success) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-canvas-dark flex items-center justify-center p-4">
        <div className="w-full max-w-sm text-center">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-accent-light rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-accent dark:text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-primary dark:text-primary mb-2">Account created!</h2>
          <p className="text-primary0 dark:text-tertiary text-sm mb-6">
            Your store account has been set up successfully. You can now sign in.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="w-full btn-primary-bg btn-primary-hover text-white font-medium py-3 rounded-xl text-sm transition-colors"
          >
            Go to sign in
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-canvas-dark flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        <div className="text-center mb-6">
          <div className="w-14 h-14 btn-primary-bg rounded-xl flex items-center justify-center mx-auto mb-3">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-primary dark:text-primary">Create your store</h1>
          <p className="text-primary0 dark:text-tertiary text-sm mt-1">Set up StoreTrack for your business</p>
        </div>

        <div className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default shadow-sm p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {serverError && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl p-3">
                <p className="text-red-600 dark:text-red-400 text-sm">{serverError}</p>
              </div>
            )}

            {/* Store Info */}
            <div>
              <p className="text-xs font-semibold text-tertiary dark:text-primary0 uppercase tracking-wider mb-3">
                Store information
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Store name <span className="text-red-400 dark:text-red-300">*</span>
                  </label>
                  <input
                    {...register('business_name')}
                    placeholder="e.g. Sary2 Store"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                  {errors.business_name && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.business_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Store phone
                  </label>
                  <input
                    {...register('business_phone')}
                    placeholder="e.g. 09171234567"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Store address
                  </label>
                  <input
                    {...register('business_address')}
                    placeholder="e.g. Makati City"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Admin Info */}
            <div>
              <p className="text-xs font-semibold text-tertiary dark:text-primary0 uppercase tracking-wider mb-3">
                Your account (admin)
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Full name <span className="text-red-400 dark:text-red-300">*</span>
                  </label>
                  <input
                    {...register('full_name')}
                    placeholder="e.g. Maria Santos"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                  {errors.full_name && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.full_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Email <span className="text-red-400 dark:text-red-300">*</span>
                  </label>
                  <input
                    {...register('email')}
                    type="email"
                    placeholder="you@example.com"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                  {errors.email && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.email.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Password <span className="text-red-400 dark:text-red-300">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...register('password')}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min. 8 characters"
                      className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-tertiary dark:text-primary0"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.password.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1">
                    Confirm password <span className="text-red-400 dark:text-red-300">*</span>
                  </label>
                  <input
                    {...register('confirm_password')}
                    type="password"
                    placeholder="Re-enter password"
                    className="w-full px-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
                  />
                  {errors.confirm_password && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.confirm_password.message}</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full btn-primary-bg btn-primary-hover disabled:bg-emerald-300 dark:disabled:bg-emerald-700 text-white font-medium py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Creating account...
                </>
              ) : (
                'Create store account'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-primary0 dark:text-tertiary mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-accent dark:text-accent hover:text-accent dark:hover:text-accent font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}