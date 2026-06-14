// ============================================
// STORETRACK - CUSTOMER LIST PAGE
// src/pages/customers/CustomerList.tsx
// ============================================
import { useState, useEffect } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getCustomers, searchCustomers, createCustomer, updateCustomer } from '../../supabase/customers'
import { formatCurrency } from '../../utils'
import type { Customer } from '../../types'

export default function CustomerList() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getCustomers(business_id)
    setCustomers(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const handleSearch = async (q: string) => {
    setSearch(q)
    if (!q.trim()) {
      load()
      return
    }
    const data = await searchCustomers(business_id, q.trim())
    setCustomers(data)
  }

  const handleSaved = (customer: Customer) => {
    if (editing) {
      setCustomers(prev => prev.map(c => c.id === customer.id ? customer : c))
    } else {
      setCustomers(prev => [customer, ...prev])
    }
    setShowForm(false)
    setEditing(null)
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-bold text-primary dark:text-primary">Customers</h1>
          <p className="text-sm text-primary0 dark:text-tertiary mt-0.5">{customers.length} customers</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true) }}
          className="btn-primary-bg btn-primary-hover text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Customer
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-tertiary dark:text-primary0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={e => handleSearch(e.target.value)}
          placeholder="Search by name, phone, or email..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 text-sm focus:outline-none focus:border-accent dark:focus:border-accent focus:bg-white dark:focus:bg-surface-dark transition-colors"
        />
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm text-tertiary dark:text-primary0">Loading...</div>
      ) : customers.length === 0 ? (
        <div className="text-center py-16">
          <svg className="w-10 h-10 mx-auto text-stone-200 dark:text-stone-700 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <p className="text-primary0 dark:text-tertiary font-medium">No customers yet</p>
          <p className="text-sm text-tertiary dark:text-primary0 mt-1">Add your first customer to get started.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default overflow-hidden">
          {customers.map((customer, i) => (
            <div
              key={customer.id}
              className={`flex items-center gap-4 px-4 py-3.5 hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors ${i !== 0 ? 'border-t border-stone-50 dark:border-default' : ''}`}
            >
              {/* Avatar */}
              <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-accent-light flex items-center justify-center flex-shrink-0">
                <span className="text-sm font-semibold text-accent dark:text-accent">
                  {customer.name.charAt(0).toUpperCase()}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-primary dark:text-primary">{customer.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  {customer.phone && (
                    <span className="text-xs text-tertiary dark:text-primary0">{customer.phone}</span>
                  )}
                  {customer.email && (
                    <span className="text-xs text-tertiary dark:text-primary0">{customer.email}</span>
                  )}
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <p className="text-sm font-semibold text-primary dark:text-primary">{formatCurrency(customer.total_spent)}</p>
                <p className="text-xs text-tertiary dark:text-primary0">{customer.visit_count} visit{customer.visit_count !== 1 ? 's' : ''}</p>
              </div>

              <button
                onClick={() => { setEditing(customer); setShowForm(true) }}
                className="text-tertiary dark:text-stone-600 hover:text-primary0 dark:hover:text-tertiary transition-colors flex-shrink-0"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showForm && (
        <CustomerForm
          customer={editing}
          business_id={business_id}
          onClose={() => { setShowForm(false); setEditing(null) }}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}

// ── CUSTOMER FORM MODAL ──
function CustomerForm({
  customer,
  business_id,
  onClose,
  onSaved,
}: {
  customer: Customer | null
  business_id: string
  onClose: () => void
  onSaved: (c: Customer) => void
}) {
  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setError('')

    let result
    if (customer) {
      result = await updateCustomer(customer.id, { name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined })
    } else {
      result = await createCustomer(business_id, name.trim(), phone.trim() || undefined, email.trim() || undefined)
    }

    setSaving(false)
    if (result.error) {
      setError(result.error)
    } else if (result.customer) {
      onSaved(result.customer)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white dark:bg-surface-dark rounded-xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-default dark:border-default">
          <h2 className="font-semibold text-primary dark:text-primary">{customer ? 'Edit Customer' : 'Add Customer'}</h2>
          <button onClick={onClose} className="text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-tertiary mb-1.5">Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Customer name"
              required
              className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-tertiary mb-1.5">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="09xxxxxxxxx"
              className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-tertiary mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="customer@email.com"
              className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent transition-colors"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl border border-default dark:border-default text-sm font-medium text-stone-600 dark:text-tertiary hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex-1 btn-primary-bg btn-primary-hover disabled:bg-stone-200 dark:disabled:bg-stone-700 disabled:text-tertiary dark:disabled:text-primary0 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
            >
              {saving ? 'Saving...' : customer ? 'Save changes' : 'Add customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
