// Demo backend used ONLY when the app runs outside Telegram (npm run dev).
// It keeps data in memory so you can preview screens and theme changes.
// The real logic lives in tgcloud/ and is tested in tests/backend.test.js.

import { computeTotals, changeDue } from '../../tgcloud/lib/money.js'
import { localDate, previousDays } from '../../tgcloud/lib/time.js'
import { ApiError } from './api'
import type * as T from './types'

const now = () => Math.floor(Date.now() / 1000)
const me: T.User = { id: 1, name: 'Demo Owner', username: 'demo', lang: navigator.language.slice(0, 2) }
let store: T.Store | null = {
  id: 1, name: 'Demo Store', address: 'Jl. Contoh No. 1', phone: '0812-0000-0000', currency: 'IDR',
  tzOffset: 420, logo: null, receiptFooter: 'Thank you!', createdAt: now(), reportHour: 21, lowStockAt: 5, backupEnabled: 1,
}
const categories: T.Category[] = [{ id: 1, name: 'Food', sort: 0 }, { id: 2, name: 'Drinks', sort: 1 }]
let nextId = 100
const products: T.Product[] = [
  ['Nasi Goreng', 1, 25000, 20], ['Mie Ayam', 1, 20000, 15], ['Sate Ayam', 1, 30000, 8],
  ['Es Teh', 2, 5000, 50], ['Kopi Susu', 2, 18000, 0], ['Jus Jeruk', 2, 15000, 12],
].map(([name, categoryId, price, stock], i) => ({
  id: i + 1, categoryId: categoryId as number, name: name as string, sku: null, barcode: null, price: price as number,
  costPrice: 0, unit: 'pcs', hasImage: 0, imageVersion: 0, trackStock: 1, stock: stock as number, updatedAt: now(),
}))
const images = new Map<number, string>()
const sales: T.SaleDetail[] = []
const movements: (T.StockMovement & { productId: number })[] = []
const staff: T.StaffMember[] = [
  { userId: 1, role: 'owner', status: 'active', name: me.name, username: 'demo', createdAt: now() },
  { userId: 2, role: 'cashier', status: 'active', name: 'Sari', username: 'sari', createdAt: now() },
]

function move(productId: number, quantity: number, type: T.StockMovement['type'], note: string | null = null) {
  const p = products.find((x) => x.id === productId)!
  p.stock += quantity
  movements.unshift({ id: nextId++, productId, type, quantity, referenceType: null, referenceId: null, note, createdAt: now(), userName: me.name })
}

const handlers: Record<string, (input: any) => unknown> = {
  me: () => ({
    user: me, member: { userId: 1, role: 'owner', status: 'active' }, store,
    permissions: ['store.update', 'staff.read', 'staff.invite', 'staff.manage', 'catalog.read', 'catalog.write', 'stock.adjust', 'sale.create', 'sale.readAll', 'report.read', 'receipt.send'],
    invitableRoles: ['admin', 'cashier'], needsSetup: !store,
  }),
  setupStore: (input) => (store = { ...(store as T.Store), ...input, backupEnabled: input.backupEnabled === false ? 0 : 1 }),
  redeemInvite: () => ({ userId: 1, role: 'owner', status: 'active' }),
  createInvite: ({ role }) => ({ role, expiresAt: now() + 86400, link: `https://t.me/demo_bot?startapp=inv_DEMO${nextId++}` }),
  listMembers: () => staff,
  updateMember: ({ userId, role, status }) => Object.assign(staff.find((s) => s.userId === userId)!, role ? { role } : {}, status ? { status } : {}),
  listCatalog: () => ({ categories, products }),
  getProductImages: ({ ids }) => ids.filter((id: number) => images.has(id)).map((id: number) => ({ id, imageVersion: products.find((p) => p.id === id)!.imageVersion, image: images.get(id) })),
  saveCategory: (input) => {
    const c = categories.find((x) => x.id === input.id)
    if (c) return Object.assign(c, input)
    const created = { id: nextId++, sort: 0, ...input }
    categories.push(created)
    return created
  },
  deleteCategory: ({ id }) => categories.splice(categories.findIndex((c) => c.id === id), 1),
  saveProduct: (input) => {
    const p = products.find((x) => x.id === input.id)
    const fields = { ...input, trackStock: input.trackStock === false ? 0 : 1, updatedAt: now() }
    delete fields.initialStock
    delete fields.image
    if (input.image !== undefined) Object.assign(fields, { hasImage: input.image ? 1 : 0, imageVersion: now() })
    const id = p?.id ?? nextId++
    if (input.image) images.set(id, input.image)
    if (input.image === null) images.delete(id)
    if (p) return Object.assign(p, fields)
    const created: T.Product = { id, categoryId: null, sku: null, barcode: null, costPrice: 0, unit: 'pcs', hasImage: 0, imageVersion: 0, stock: 0, ...fields }
    products.push(created)
    if (input.initialStock > 0) move(created.id, input.initialStock, 'purchase', 'Initial stock')
    return created
  },
  deleteProduct: ({ id }) => products.splice(products.findIndex((p) => p.id === id), 1),
  adjustStock: ({ productId, mode, quantity, note }) => {
    const p = products.find((x) => x.id === productId)!
    const delta = mode === 'add' ? quantity : mode === 'remove' ? -quantity : quantity - p.stock
    if (p.stock + delta < 0) throw new ApiError('Stock cannot go below zero', 'OUT_OF_STOCK', {}, true)
    move(productId, delta, mode === 'add' ? 'purchase' : 'adjustment', note ?? null)
    return { productId, stock: p.stock }
  },
  listStockMovements: ({ productId }) => movements.filter((m) => m.productId === productId),
  checkout: (input: T.CheckoutInput) => {
    const found = sales.find((s) => (s as any).clientKey === input.clientKey)
    if (found) return found
    const lines = input.items.map((i) => {
      const p = products.find((x) => x.id === i.productId)!
      if (p.trackStock && p.stock < i.quantity) throw new ApiError(`Not enough stock for ${p.name}`, 'OUT_OF_STOCK', {}, true)
      return { p, quantity: i.quantity, unitPrice: p.price }
    })
    const totals = computeTotals(lines, input.discount ?? 0)
    if (input.expectedTotal !== undefined && input.expectedTotal !== totals.total) throw new ApiError('Prices changed', 'PRICE_CHANGED', {}, true)
    const paid = input.payment.method === 'cash' ? input.payment.amount ?? totals.total : totals.total
    if (paid < totals.total) throw new ApiError('The cash received is less than the total', 'UNDERPAID', {}, true)
    const id = sales.length + 1
    for (const l of lines) if (l.p.trackStock) move(l.p.id, -l.quantity, 'sale')
    const sale: T.SaleDetail & { clientKey: string } = {
      id, clientKey: input.clientKey, receiptNumber: `${localDate(now(), 420).replaceAll('-', '')}-${String(id).padStart(4, '0')}`,
      cashierId: 1, cashierName: me.name, ...totals, paid, change: changeDue(totals.total, paid), status: 'completed', note: null,
      createdAt: now(), completedAt: now(),
      items: lines.map((l, i) => ({ id: i + 1, productId: l.p.id, productName: l.p.name, quantity: l.quantity, unitPrice: l.unitPrice, subtotal: l.unitPrice * l.quantity })),
      payments: [{ method: input.payment.method, amount: totals.total, referenceNumber: input.payment.reference ?? null }],
    }
    sales.unshift(sale)
    return sale
  },
  listSales: ({ from = 0, to = Infinity }) => sales
    .filter((s) => s.createdAt >= from && s.createdAt < to)
    .map((s) => ({ ...s, methods: s.payments.map((p) => p.method).join(',') })),
  getSale: ({ id }) => sales.find((s) => s.id === id),
  dailyReport: () => {
    const today = localDate(now(), 420)
    const todays = sales.filter((s) => localDate(s.createdAt, 420) === today)
    const sum = (f: (s: T.SaleDetail) => number) => todays.reduce((a, s) => a + f(s), 0)
    const byMethod = new Map<string, { method: T.PaymentMethod; count: number; amount: number }>()
    const top = new Map<number, { productId: number; name: string; quantity: number; amount: number }>()
    for (const s of todays) {
      for (const p of s.payments) {
        const m = byMethod.get(p.method) ?? { method: p.method, count: 0, amount: 0 }
        m.count++; m.amount += p.amount; byMethod.set(p.method, m)
      }
      for (const i of s.items) {
        const t = top.get(i.productId) ?? { productId: i.productId, name: i.productName, quantity: 0, amount: 0 }
        t.quantity += i.quantity; t.amount += i.subtotal; top.set(i.productId, t)
      }
    }
    return {
      date: today, count: todays.length, gross: sum((s) => s.subtotal), discount: sum((s) => s.discount), net: sum((s) => s.total), cancelled: 0,
      byMethod: [...byMethod.values()], topProducts: [...top.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
      week: previousDays(today, 7).map((date, i) => ({ date, amount: i === 6 ? sum((s) => s.total) : [120, 80, 150, 90, 200, 170][i] * 1000, count: i === 6 ? todays.length : 5 + i })),
    }
  },
  sendReceipt: () => ({ sent: true }),
}

export async function mockCaller(name: string, input: object) {
  await new Promise((r) => setTimeout(r, 150))
  const h = handlers[name]
  if (!h) throw new ApiError(`Unknown endpoint ${name}`, 'NOT_FOUND')
  return structuredClone(h(input))
}
