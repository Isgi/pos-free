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
  if (quantity <= 0) return { ...cart, lines: cart.lines.filter((l) => l.productId !== productId) }
  return { ...cart, lines: cart.lines.map((l) => (l.productId === productId ? { ...l, quantity } : l)) }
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
