// App-wide state: who is signed in, the store, screen navigation and toasts.

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { localDateTime } from '../../tgcloud/lib/time.js'
import { formatMoney } from '../../tgcloud/lib/money.js'
import { ApiError } from './api'
import { t } from './i18n'
import { onBackButton, startParam } from './telegram'
import type { Me } from './types'

export type Screen =
  | { name: 'cashier' } | { name: 'cart' } | { name: 'payment' } | { name: 'success'; saleId: number }
  | { name: 'history' } | { name: 'sale'; saleId: number } | { name: 'report' }
  | { name: 'manage' } | { name: 'products' } | { name: 'product'; productId?: number } | { name: 'categories' }
  | { name: 'staff' } | { name: 'printer' } | { name: 'store' } | { name: 'account' }

interface AppState {
  me: Me
  setMe(me: Me): void
  screen: Screen
  go(s: Screen): void
  replace(s: Screen): void
  back(): void
  canBack: boolean
  can(action: string): boolean
  money(n: number): string
  dateTime(unix: number): string
  toast(message: string, kind?: 'info' | 'error'): void
  showError(e: unknown): void
}

const Ctx = createContext<AppState | null>(null)
export const useApp = () => useContext(Ctx)!

export function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    const known = `error.${e.code}` as Parameters<typeof t>[0]
    const vars = Object.fromEntries(Object.entries({ field: '-', ...e.parameters }).filter(([, v]) => typeof v === 'string' || typeof v === 'number')) as Record<string, string | number>
    const translated = t(known, vars)
    return translated === known ? e.message : translated
  }
  return t('error.generic')
}

export function AppProvider({ initial, children }: { initial: Me; children: ReactNode }) {
  const [me, setMe] = useState(initial)
  // t.me/<bot>?startapp=report (button under /laporan) opens the Report screen for owners/admins.
  const [stack, setStack] = useState<Screen[]>(() => [{ name: 'cashier' }, ...(startParam === 'report' && initial.permissions.includes('report.read') ? [{ name: 'report' } as Screen] : [])])
  const [toastState, setToast] = useState<{ message: string; kind: 'info' | 'error' } | null>(null)

  const screen = stack[stack.length - 1]
  const go = useCallback((s: Screen) => { setStack((st) => [...st, s]); window.scrollTo(0, 0) }, [])
  const replace = useCallback((s: Screen) => { setStack([{ name: 'cashier' }, ...(s.name === 'cashier' ? [] : [s])]); window.scrollTo(0, 0) }, [])
  const back = useCallback(() => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)), [])
  const toast = useCallback((message: string, kind: 'info' | 'error' = 'info') => setToast({ message, kind }), [])

  useEffect(() => onBackButton(stack.length > 1, back), [stack.length, back])
  useEffect(() => {
    if (!toastState) return
    const id = setTimeout(() => setToast(null), toastState.kind === 'error' ? 7000 : 3500) // errors are longer to read
    return () => clearTimeout(id)
  }, [toastState])

  const state: AppState = {
    me, setMe, screen, go, replace, back, canBack: stack.length > 1,
    can: (action) => me.permissions.includes(action),
    money: (n) => formatMoney(n, me.store?.currency ?? 'IDR'),
    dateTime: (unix) => localDateTime(unix, me.store?.tzOffset ?? 420),
    toast,
    showError: (e) => toast(errorMessage(e), 'error'),
  }

  return (
    <Ctx.Provider value={state}>
      {children}
      {toastState && (
        <div role="status" className="fixed inset-x-4 top-4 z-[60] mx-auto max-w-[440px]">
          <div className={`rounded-sm px-4 py-3 text-sm text-white shadow-card ${toastState.kind === 'error' ? 'bg-danger' : 'bg-ink'}`}>
            {toastState.message}
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}
