import { Banknote, QrCode, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Header } from '@/components/Layout'
import { Field } from '@/components/Field'
import { Keypad } from '@/components/Keypad'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, ApiError, needsNewSaleKey } from '@/lib/api'
import { useApp } from '@/lib/app'
import { refreshCatalog } from '@/lib/catalog'
import { cartStore, cartTotals, emptyCart, useCart } from '@/lib/cart'
import { t } from '@/lib/i18n'
import { haptic } from '@/lib/telegram'
import type { PaymentMethod } from '@/lib/types'

const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/[^A-Za-z0-9-]/g, '').slice(0, 64)

// Design: 10-payment-cash.png / 11-payment-non-cash.png
export default function Payment() {
  const { money, replace, back, showError } = useApp()
  const cart = useCart()
  const total = cartTotals(cart).total
  // Same key for every retry of this payment, so a double tap can't sell twice.
  const [clientKey, setClientKey] = useState(newKey)
  const [cash, setCash] = useState('')
  const [method, setMethod] = useState<Exclude<PaymentMethod, 'cash'>>('qris')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)

  async function pay(m: PaymentMethod, amount?: number) {
    setBusy(true)
    try {
      const sale = await api.checkout({
        clientKey,
        items: cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        discount: cart.discount,
        expectedTotal: total,
        payment: { method: m, amount, reference: m === 'cash' ? undefined : reference.trim() || undefined },
      })
      haptic('success')
      cartStore.set(emptyCart)
      void refreshCatalog(true) // stock changed
      replace({ name: 'success', saleId: sale.id })
    } catch (e) {
      haptic('error')
      showError(e)
      if (needsNewSaleKey(e)) setClientKey(newKey())
      if (e instanceof ApiError && (e.code === 'OUT_OF_STOCK' || e.code === 'PRICE_CHANGED' || e.code === 'PRODUCT_UNAVAILABLE')) {
        await refreshCatalog(true).catch(() => {})
        back() // show the updated cart
      }
    } finally {
      setBusy(false)
    }
  }

  const cashValue = Number(cash || 0)
  return (
    <div className="flex min-h-dvh flex-col">
      <Header title={t('payment.title')} />
      <Tabs defaultValue="cash" className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-0 bg-surface/0">
        <div className="flex items-center justify-between bg-surface px-6 py-4">
          <span className="text-base">{t('payment.totalBill')}</span>
          <span className="text-[22px] font-medium text-primary">{money(total)}</span>
        </div>
        <TabsList variant="line" className="h-16 w-full rounded-none border-t border-line bg-surface p-0">
          <TabsTrigger value="cash" className="text-[22px] font-medium">{t('payment.cash')}</TabsTrigger>
          <TabsTrigger value="noncash" className="text-[22px] font-medium">{t('payment.nonCash')}</TabsTrigger>
        </TabsList>
        <TabsContent value="cash" className="flex flex-1 flex-col gap-1 p-2.5">
          <button className="flex h-[60px] items-center justify-center gap-2 rounded-sm bg-surface text-base font-medium" disabled={busy} onClick={() => pay('cash', total)}>
            <Wallet className="size-6" /> {t('payment.exact')}
          </button>
          <div className="flex-1 rounded-sm bg-surface p-4 shadow-card">
            <p className="text-base">{t('payment.cashReceived')}</p>
            <p className={`text-2xl font-medium text-primary ${cash ? '' : 'opacity-20'}`}>{money(cashValue)}</p>
            {cashValue >= total && cash && <p className="mt-2 text-base">{t('payment.change')}: <b>{money(cashValue - total)}</b></p>}
            {cash && cashValue < total && <p className="mt-2 text-sm text-danger">{t('payment.notEnough')}</p>}
          </div>
          <Keypad onChange={setCash} onEnter={() => pay('cash', cashValue)} enterDisabled={busy || cashValue < total} />
        </TabsContent>
        <TabsContent value="noncash" className="flex flex-1 flex-col p-6">
          <div className="rounded-xl bg-field p-4">
            <div className="grid grid-cols-2 gap-3">
              {([['qris', QrCode, 'payment.qris'], ['transfer', Banknote, 'payment.transfer']] as const).map(([m, Icon, label]) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  aria-pressed={method === m}
                  className={`flex h-[72px] flex-col items-center justify-center gap-1 rounded-sm bg-surface text-sm font-medium shadow-card ${method === m ? 'ring-2 ring-primary' : ''}`}
                >
                  <Icon className="size-6 text-primary" /> {t(label)}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <Field label={t('payment.reference')} hint={t('payment.referenceHint')} value={reference} maxLength={64} onChange={(e) => setReference(e.target.value)} />
          </div>
          <Button size="xl" className="mt-auto" disabled={busy} onClick={() => pay(method)}>{t('payment.confirmPaid', { amount: money(total) })}</Button>
        </TabsContent>
      </Tabs>
    </div>
  )
}
