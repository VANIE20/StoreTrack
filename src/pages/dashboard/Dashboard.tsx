// ============================================
// STORETRACK — DASHBOARD
// src/pages/dashboard/Dashboard.tsx
// ============================================
import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getDashboardStats, getDailySales, getTopProducts } from '../../supabase/transactions'
import { getLowStockProducts } from '../../supabase/products'
import { formatCurrency, formatShortDate } from '../../utils'
import type { DashboardStats, DailySales, TopProduct, Product } from '../../types'
import { Link } from 'react-router-dom'

// ── Stat card ──────────────────────────────────────────────────────────────────
function StatCard({
  label, value, sub, accent = false, icon, trend,
}: {
  label: string
  value: string
  sub: string
  accent?: boolean
  icon: React.ReactNode
  trend?: { value: string; up: boolean }
}) {
  return (
    <div className="stat-card flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: accent ? 'var(--accent)' : 'var(--bg-canvas)', color: accent ? '#fff' : 'var(--text-secondary)' }}>
          {icon}
        </div>
        {trend && (
          <span className={`text-xs font-semibold flex items-center gap-0.5 ${trend.up ? 'trend-up' : 'trend-down'}`}>
            <svg className={`w-3 h-3 ${trend.up ? '' : 'rotate-180'}`} fill="currentColor" viewBox="0 0 24 24">
              <path d="M7 14l5-5 5 5H7z"/>
            </svg>
            {trend.value}
          </span>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--text-tertiary)' }}>{label}</p>
        <p className="text-2xl font-extrabold tracking-tight leading-none" style={{ color: 'var(--text-primary)' }}>{value}</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>{sub}</p>
      </div>
    </div>
  )
}

// ── Inline bar chart ───────────────────────────────────────────────────────────
function BarChart({ data }: { data: DailySales[] }) {
  const max = Math.max(...data.map(d => d.total_revenue), 1)
  return (
    <div className="flex items-end gap-1.5 h-28">
      {data.map((d, i) => {
        const pct = d.total_revenue / max
        const isToday = i === data.length - 1
        return (
          <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 group">
            <div className="relative w-full flex items-end" style={{ height: '90px' }}>
              <div
                className="w-full rounded-t-md transition-all duration-300 relative"
                style={{
                  height: `${Math.max(pct * 90, 4)}px`,
                  background: isToday ? 'var(--accent)' : 'var(--bg-canvas)',
                  border: `1px solid ${isToday ? 'var(--accent)' : 'var(--border)'}`,
                }}
              >
                {/* Tooltip */}
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:flex items-center whitespace-nowrap
                  text-xs font-semibold px-2 py-1 rounded-lg shadow-md z-10"
                  style={{ background: 'var(--text-primary)', color: 'var(--bg-surface)' }}>
                  {formatCurrency(d.total_revenue)}
                </div>
              </div>
            </div>
            <p className="text-[10px] font-medium" style={{ color: isToday ? 'var(--accent)' : 'var(--text-tertiary)' }}>
              {formatShortDate(d.date)}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [stats, setStats]           = useState<DashboardStats | null>(null)
  const [sales, setSales]           = useState<DailySales[]>([])
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [lowStock, setLowStock]     = useState<Product[]>([])
  const [loading, setLoading]       = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [s, d, t, l] = await Promise.all([
        getDashboardStats(business_id),
        getDailySales(business_id),
        getTopProducts(business_id),
        getLowStockProducts(business_id),
      ])
      setStats(s); setSales(d); setTopProducts(t); setLowStock(l)
      setLoading(false)
    }
    load()
  }, [business_id])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-xl animate-pulse" style={{ background: 'var(--accent-light)' }} />
          <span className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading…</span>
        </div>
      </div>
    )
  }

  const topRevenue = topProducts.length > 0 ? Math.max(...topProducts.map(p => p.total_revenue)) : 1

  return (
    <div className="space-y-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <p className="section-label mb-1" style={{ color: 'var(--accent)' }}>
            {user?.profile.business?.name}
          </p>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-tertiary)' }}>
            {new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-tertiary)' }}>
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          Live
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Sales"
          value={formatCurrency(stats?.today_revenue ?? 0)}
          sub={`${stats?.today_transactions ?? 0} transactions`}
          accent
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        />
        <StatCard
          label="This Week"
          value={formatCurrency(stats?.week_revenue ?? 0)}
          sub="Last 7 days"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
        />
        <StatCard
          label="This Month"
          value={formatCurrency(stats?.month_revenue ?? 0)}
          sub={new Date().toLocaleDateString('en-PH', { month: 'long' })}
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
        />
        <StatCard
          label="Low Stock"
          value={String(stats?.low_stock_count ?? 0)}
          sub="Items to restock"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: stats?.low_stock_count ? 'var(--danger)' : undefined }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>}
        />
      </div>

      {/* Chart + Top products */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Revenue chart */}
        <div className="lg:col-span-3 card p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Revenue · Last 7 Days
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>Daily totals in PHP</p>
            </div>
            {sales.length > 0 && (
              <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg"
                style={{ background: 'var(--bg-canvas)', color: 'var(--text-secondary)' }}>
                {formatCurrency(sales.reduce((s, d) => s + d.total_revenue, 0))} total
              </span>
            )}
          </div>
          {sales.length > 0 ? (
            <BarChart data={sales} />
          ) : (
            <div className="h-28 flex items-center justify-center rounded-xl border border-dashed"
              style={{ borderColor: 'var(--border)' }}>
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No sales data yet</p>
            </div>
          )}
        </div>

        {/* Top products */}
        <div className="lg:col-span-2 card p-6">
          <h2 className="text-base font-bold tracking-tight mb-5" style={{ color: 'var(--text-primary)' }}>
            Top Products
          </h2>
          {topProducts.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No data yet</p>
          ) : (
            <div className="space-y-4">
              {topProducts.slice(0, 5).map((p, i) => {
                const pct = p.total_revenue / topRevenue
                return (
                  <div key={p.product_id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold w-4 tabular-nums flex-shrink-0"
                          style={{ color: i === 0 ? 'var(--accent)' : 'var(--text-tertiary)' }}>
                          {i + 1}
                        </span>
                        <span className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                          {p.product_name}
                        </span>
                      </div>
                      <span className="text-xs font-semibold ml-2 flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        {formatCurrency(p.total_revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-canvas)' }}>
                      <div className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct * 100}%`, background: i === 0 ? 'var(--accent)' : 'var(--border-strong)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Low stock */}
      {lowStock.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Low Stock Alerts
              </h2>
              <span className="badge badge-red">{lowStock.length}</span>
            </div>
            <Link to="/inventory" className="text-xs font-semibold transition-colors" style={{ color: 'var(--accent)' }}>
              View all →
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {lowStock.slice(0, 5).map(p => (
              <div key={p.id} className="flex items-center justify-between px-6 py-3">
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{p.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>SKU: {p.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold" style={{ color: 'var(--danger)' }}>
                    {p.stock_qty} {p.unit_type}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                    Min: {p.low_stock_threshold}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}