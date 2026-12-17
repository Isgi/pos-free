// Cart state for the cashier. The totals use the same code as the server
// (tgcloud/lib/money.js), but the server recalculates from its own prices.

import { useSyncExternalStore } from 'react'
import { computeTotals } from '../../tgcloud/lib/money.js'
import type { Product } from './types'

export interface CartLine { productId: number; name: string; unitPrice: number; quantity: number; stock: number | null }
export interface Cart { lines: CartLine[]; discount: number }

export const emptyCart: Cart = { lines: [], discount: 0 }

export function addProduct(cart: Cart, p: Product, quantity = 1): Cart {
  const existing = cart.lines.find((l) => l.productId === p.id)
  if (existing) return setQuantity(cart, p.id, existing.quantity + quantity)
  const line = { productId: p.id, name: p.name, unitPrice: p.price, quantity, stock: p.trackStock ? p.stock : null }
  return { ...cart, lines: [...cart.lines, line] }
}

export function setQuantity(cart: Cart, productId: number, quantity: number): Cart {
  if (quantity <= 0) {
    const lines = cart.lines.filter((l) => l.productId !== productId)
    // An empty cart starts fresh: a leftover discount must not follow into the next order.
    return lines.length ? { ...cart, lines } : emptyCart
  }
  return { ...cart, lines: cart.lines.map((l) => (l.productId === productId ? { ...l, quantity: Math.round(quantity * 1000) / 1000 } : l)) }
}

export function setDiscount(cart: Cart, discount: number): Cart {
  return { ...cart, discount: Math.max(0, Math.round(discount)) }
}

export function cartTotals(cart: Cart) {
  return computeTotals(cart.lines, cart.discount)
}

export function itemCount(cart: Cart) {
  return cart.lines.reduce((n, l) => n + l.quantity, 0)
}

// Lines asking for more than the known stock.
export function overStock(cart: Cart) {
  return cart.lines.filter((l) => l.stock !== null && l.quantity > l.stock)
}

// Brings cart lines up to date with the latest catalog: current price, name and stock;
// lines of products that are no longer sold are dropped.
export function syncCart(cart: Cart, products: Product[]): Cart {
  const byId = new Map(products.map((p) => [p.id, p]))
  let changed = false
  const lines: CartLine[] = []
  for (const l of cart.lines) {
    const p = byId.get(l.productId)
    if (!p) { changed = true; continue }
    const next = { ...l, name: p.name, unitPrice: p.price, stock: p.trackStock ? p.stock : null }
    if (next.name !== l.name || next.unitPrice !== l.unitPrice || next.stock !== l.stock) changed = true
    lines.push(next)
  }
  return changed ? { ...cart, lines } : cart
}

// Tiny global store so every screen sees the same cart.
let state: Cart = emptyCart
const listeners = new Set<() => void>()
export const cartStore = {
  get: () => state,
  set(next: Cart) {
    state = next
    listeners.forEach((l) => l())
  },
  subscribe(cb: () => void) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  },
}
export function useCart() {
  return useSyncExternalStore(cartStore.subscribe, cartStore.get)
}
