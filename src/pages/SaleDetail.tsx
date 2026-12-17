import { BottomBar, ErrorBox, Header, Loading, Page } from '@/components/Layout'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useLoad } from '@/lib/useLoad'
import { formatQty } from '../../tgcloud/lib/money.js'
import { ReceiptButtons } from './ReceiptButtons'

export default function SaleDetail({ saleId }: { saleId: number }) {
  const { money, dateTime } = useApp()
  const { data: sale, error, reload } = useLoad(() => api.getSale(saleId), [saleId])
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between border-b border-line py-3 text-base ${strong ? 'font-medium' : ''}`}><span>{label}</span><span>{value}</span></div>
  )
  return (
    <>
      <Header title={sale?.receiptNumber ? `#${sale.receiptNumber}` : t('history.title')} />
      <Page>
        {!sale ? (error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />) : (
          <>
            <p className="text-xs text-muted-foreground">{dateTime(sale.createdAt)} · {sale.cashierName}</p>
            {sale.items.map((i) => (
              <div key={i.id} className="flex items-center gap-3 border-b border-line py-3">
                <span className="flex size-8 items-center justify-center rounded-sm bg-brand-gradient text-sm text-white">{formatQty(i.quantity)}</span>
                <span className="flex-1">{i.productName}</span>
                <span>{money(i.subtotal)}</span>
              </div>
            ))}
            {row(t('cart.subtotal'), money(sale.subtotal))}
            {sale.discount > 0 && row(t('cart.discount'), `-${money(sale.discount)}`)}
            {row(t('cart.total'), money(sale.total), true)}
            {sale.payments.map((p, i) => <div key={i}>{row(`${t(`payment.${p.method}`)}${p.referenceNumber ? ` (${p.referenceNumber})` : ''}`, money(p.method === 'cash' && sale.paid ? sale.paid : p.amount))}</div>)}
            {sale.change > 0 && row(t('payment.change'), money(sale.change))}
          </>
        )}
      </Page>
      {sale && <BottomBar><ReceiptButtons sale={sale} /></BottomBar>}
    </>
  )
}
