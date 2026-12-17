// Calls tgcloud/endpoints/<name>.js through Telegram.WebApp.Serverless.call.
// Outside Telegram it uses an in-memory demo backend (src/lib/mock.ts) so the
// screens can be previewed with `npm run dev`.

import { inTelegram, webApp } from './telegram'
import type * as T from './types'

export class ApiError extends Error {
  code: string
  parameters: Record<string, unknown>
  constructor(message: string, code: string, parameters: Record<string, unknown> = {}) {
    super(message)
    this.code = code
    this.parameters = parameters
  }
}

type Caller = (name: string, input: object) => Promise<unknown>

export const serverlessCaller: Caller = (name, input) =>
  new Promise((resolve, reject) => {
    const serverless = webApp?.Serverless
    if (!serverless) return reject(new ApiError('Please update Telegram to use this app', 'UNSUPPORTED'))
    serverless.call(name, input, (err, result) => {
      if (!err) return resolve(result)
      const params = err.parameters ?? {}
      const code = err.type === 'ENDPOINT_ERROR' ? String(params.code ?? 'ERROR') : err.type || 'ERROR'
      reject(new ApiError(err.message || 'Something went wrong', code, params))
    })
  })

// Cloudflare (or any HTTP host): POST /api/<name> on the same origin, with the raw
// init data for the Worker to verify (cloudflare/initData.js).
export const httpCaller: Caller = async (name, input) => {
  let res: Response
  try {
    res = await fetch(`/api/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `tma ${webApp?.initData ?? ''}` },
      body: JSON.stringify(input),
    })
  } catch {
    throw new ApiError('No internet connection', 'NETWORK')
  }
  const body = await res.json().catch(() => null)
  if (body?.ok) return body.result
  const params = body?.parameters ?? {}
  const code = body?.error_type === 'ENDPOINT_ERROR' ? String(params.code ?? 'ERROR') : body?.error_type ?? 'ERROR'
  throw new ApiError(body?.description ?? 'Something went wrong', code, params)
}

// Telegram Serverless hosts the app on *.tgcloud.ai; anywhere else we use HTTP.
// Outside Telegram (npm run dev) the in-memory demo backend is used.
const onTgcloud = typeof location !== 'undefined' && location.hostname.endsWith('.tgcloud.ai')
let caller: Caller | null = inTelegram ? (onTgcloud ? serverlessCaller : httpCaller) : null

async function getCaller(): Promise<Caller> {
  if (!caller) caller = (await import('./mock')).mockCaller
  return caller
}

export function setCaller(c: Caller) {
  caller = c
}

export async function call<R>(name: string, input: object = {}): Promise<R> {
  return (await getCaller())(name, input) as Promise<R>
}

export const api = {
  me: () => call<T.Me>('me'),
  setupStore: (input: Partial<T.Store>) => call<T.Store>('setupStore', input),
  redeemInvite: (token?: string) => call<T.Member>('redeemInvite', token ? { token } : {}),
  createInvite: (role: T.Role) => call<{ link: string; expiresAt: number; role: T.Role }>('createInvite', { role }),
  listMembers: () => call<T.StaffMember[]>('listMembers'),
  updateMember: (input: { userId: number; role?: T.Role; status?: 'active' | 'inactive' }) => call<T.Member>('updateMember', input),
  listCatalog: () => call<T.Catalog>('listCatalog'),
  getProductImages: (ids: number[]) => call<{ id: number; imageVersion: number; image: string }[]>('getProductImages', { ids }),
  saveCategory: (input: { id?: number; name: string }) => call<T.Category>('saveCategory', input),
  deleteCategory: (id: number) => call('deleteCategory', { id }),
  saveProduct: (input: T.ProductInput) => call<T.Product>('saveProduct', input),
  deleteProduct: (id: number) => call('deleteProduct', { id }),
  adjustStock: (input: { productId: number; mode: 'add' | 'remove' | 'set'; quantity: number; note?: string }) =>
    call<{ productId: number; stock: number }>('adjustStock', input),
  listStockMovements: (productId: number) => call<T.StockMovement[]>('listStockMovements', { productId }),
  checkout: (input: T.CheckoutInput) => call<T.SaleDetail>('checkout', input),
  listSales: (input: { from?: number; to?: number; before?: number } = {}) => call<T.SaleSummary[]>('listSales', input),
  getSale: (id: number) => call<T.SaleDetail>('getSale', { id }),
  dailyReport: (date?: string) => call<T.DailyReport>('dailyReport', date ? { date } : {}),
  sendReceipt: (id: number) => call<{ sent: boolean }>('sendReceipt', { id }),
}
