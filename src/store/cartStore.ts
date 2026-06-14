// ============================================
// STORETRACK - CART STORE
// src/store/cartStore.ts
// ============================================
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem, Tab, Product } from '../types'

interface CartState {
  tabs: Tab[]
  activeTabId: string | null

  // Tab actions
  createTab: (customerName?: string) => string
  removeTab: (tabId: string) => void
  setActiveTab: (tabId: string) => void
  renameTab: (tabId: string, name: string) => void
  setTabCustomer: (tabId: string, customer: { id?: string; name: string }) => void

  // Cart actions
  addItem: (tabId: string, product: Product, qty?: number) => void
  removeItem: (tabId: string, productId: string) => void
  updateQty: (tabId: string, productId: string, qty: number) => void
  clearTab: (tabId: string) => void

  // Computed
  getActiveTab: () => Tab | null
  getTabTotal: (tabId: string) => number
  getItemCount: (tabId: string) => number
}

function makeTab(name?: string): Tab {
  return {
    id: crypto.randomUUID(),
    customer_name: name || 'Customer',
    customer_id: undefined,
    items: [],
    created_at: new Date().toISOString(),
  }
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      tabs: [],
      activeTabId: null,

      createTab: (customerName) => {
        const tab = makeTab(customerName)
        set(s => ({
          tabs: [...s.tabs, tab],
          activeTabId: tab.id,
        }))
        return tab.id
      },

      removeTab: (tabId) => {
        set(s => {
          const tabs = s.tabs.filter(t => t.id !== tabId)
          const activeTabId =
            s.activeTabId === tabId
              ? (tabs.at(-1)?.id ?? null)
              : s.activeTabId
          return { tabs, activeTabId }
        })
      },

      setActiveTab: (tabId) => set({ activeTabId: tabId }),

      renameTab: (tabId, name) =>
        set(s => ({
          tabs: s.tabs.map(t => t.id === tabId ? { ...t, customer_name: name } : t),
        })),

      setTabCustomer: (tabId, customer) =>
        set(s => ({
          tabs: s.tabs.map(t =>
            t.id === tabId
              ? { ...t, customer_name: customer.name || 'Customer', customer_id: customer.id }
              : t
          ),
        })),

      addItem: (tabId, product, qty = 1) => {
        set(s => ({
          tabs: s.tabs.map(tab => {
            if (tab.id !== tabId) return tab
            const existing = tab.items.find(i => i.product_id === product.id)
            let items: CartItem[]
            if (existing) {
              const newQty = existing.qty + qty
              items = tab.items.map(i =>
                i.product_id === product.id
                  ? { ...i, qty: newQty, subtotal: newQty * i.unit_price }
                  : i
              )
            } else {
              const newItem: CartItem = {
                product_id: product.id,
                product_name: product.name,
                product_sku: product.sku,
                unit_type: product.unit_type,
                qty,
                unit_price: product.price,
                subtotal: qty * product.price,
              }
              items = [...tab.items, newItem]
            }
            return { ...tab, items }
          }),
        }))
      },

      removeItem: (tabId, productId) =>
        set(s => ({
          tabs: s.tabs.map(tab =>
            tab.id === tabId
              ? { ...tab, items: tab.items.filter(i => i.product_id !== productId) }
              : tab
          ),
        })),

      updateQty: (tabId, productId, qty) => {
        if (qty <= 0) {
          get().removeItem(tabId, productId)
          return
        }
        set(s => ({
          tabs: s.tabs.map(tab =>
            tab.id === tabId
              ? {
                  ...tab,
                  items: tab.items.map(i =>
                    i.product_id === productId
                      ? { ...i, qty, subtotal: qty * i.unit_price }
                      : i
                  ),
                }
              : tab
          ),
        }))
      },

      clearTab: (tabId) =>
        set(s => ({
          tabs: s.tabs.map(t =>
            t.id === tabId ? { ...t, items: [] } : t
          ),
        })),

      getActiveTab: () => {
        const { tabs, activeTabId } = get()
        return tabs.find(t => t.id === activeTabId) ?? null
      },

      getTabTotal: (tabId) => {
        const tab = get().tabs.find(t => t.id === tabId)
        return tab?.items.reduce((s, i) => s + i.subtotal, 0) ?? 0
      },

      getItemCount: (tabId) => {
        const tab = get().tabs.find(t => t.id === tabId)
        return tab?.items.reduce((s, i) => s + i.qty, 0) ?? 0
      },
    }),
    {
      name: 'storetrack-cart',
    }
  )
)