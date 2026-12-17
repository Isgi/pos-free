import { formatQty } from '../../tgcloud/lib/money.js'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { BottomBar, Empty, Header, Page } from '@/components/Layout'
import { MoneyField } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/app'
import { cartStore, cartTotals, emptyCart, overStock, setDiscount, setQuantity, useCart } from '@/lib/cart'
import { t } from '@/lib/i18n'
import { confirmDialog } from '@/lib/telegram'

// Design: 14-place-order.png ("Order Details")
export default function Cart() {
  const { go, back, money } = useApp()
  const cart = useCart()
  const totals = cartTotals(cart)
  const tooMany = overStock(cart)

  if (cart.lines.length === 0) {
    return (
      <>
        <Header title={t('cart.title')} />
        <Page><Empty text={t('cart.empty')}><Button variant="brandOutline" onClick={back}>{t('cart.addProducts')}</Button></Empty></Page>
      </>
    )
  }

  return (
    <>
      <Header title={t('cart.title')} />
      <Page>
        {cart.lines.map((l) => (
          <div key={l.productId} className="flex items-center gap-3 border-b border-line py-3 max-[360px]:flex-wrap">
            <QuantityBox quantity={l.quantity} onChange={(q) => cartStore.set(setQuantity(cart, l.productId, q))} label={t('cart.quantity', { name: l.name })} />
            <div className="min-w-0 flex-1 max-[360px]:basis-[calc(100%-3rem)]">
              <p className="truncate text-base">{l.name}</p>
              <p className="text-xs text-muted-foreground">{money(l.unitPrice)}</p>
              {l.stock !== null && l.quantity > l.stock && <p className="text-xs text-danger">{t('cart.onlyLeft', { n: formatQty(l.stock) })}</p>}
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={t('cart.less')} className="rounded-md bg-field p-3" onClick={() => cartStore.set(setQuantity(cart, l.productId, l.quantity - 1))}><Minus className="size-4" /></button>
              <button aria-label={t('cart.more')} className="rounded-md bg-field p-3" onClick={() => cartStore.set(setQuantity(cart, l.productId, l.quantity + 1))}><Plus className="size-4" /></button>
            </div>
            <span className="ml-auto shrink-0 text-right text-base">{money(l.unitPrice * l.quantity)}</span>
          </div>
        ))}
        <div className="mt-4">
          <MoneyField label={t('cart.discount')} value={cart.discount || null} onChange={(v) => cartStore.set(setDiscount(cart, v ?? 0))} placeholder="0" />
        </div>
        <div className="flex justify-between border-b border-line py-3 text-base font-medium">
          <span>{t('cart.subtotal')}</span><span>{money(totals.subtotal)}</span>
        </div>
        <button
          className="mx-auto mt-5 flex items-center gap-1.5 text-sm text-danger"
          onClick={async () => { if (await confirmDialog(t('cart.clearConfirm'))) { cartStore.set(emptyCart); back() } }}
        >
          <Trash2 className="size-4" /> {t('cart.clear')}
        </button>
      </Page>
      <BottomBar>
        <div className="flex justify-between text-base font-medium"><span>{t('cart.total')}</span><span>{money(totals.total)}</span></div>
        <Button size="xl" disabled={tooMany.length > 0} onClick={() => go({ name: 'payment' })}>{t('cart.pay')}</Button>
      </BottomBar>
    </>
  )
}

// Quantity badge you can tap and type into (kg, litres: 0.5, 1.25). Shows the typed text
// while editing and the stored number otherwise.
function QuantityBox({ quantity, onChange, label }: { quantity: number; onChange(q: number): void; label: string }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={text ?? formatQty(quantity)}
      onFocus={(e) => { setText(formatQty(quantity)); e.target.select() }}
      onChange={(e) => {
        const cleaned = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '').replace(/^(\d*\.\d*)\..*$/, '$1')
        setText(cleaned)
        const n = Number(cleaned)
        if (cleaned !== '' && n > 0 && n <= 100000) onChange(n)
      }}
      onBlur={() => setText(null)}
      className="h-8 w-12 shrink-0 rounded-sm bg-brand-gradient text-center text-white outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  )
}
