import { CheckCircle2 } from 'lucide-react'
import { ErrorBox, Loading, TOP_INSET } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useLoad } from '@/lib/useLoad'
import { ReceiptButtons } from './ReceiptButtons'

const METHOD = { cash: 'payment.cash', transfer: 'payment.transfer', qris: 'payment.qris' } as const

// Design: 12-success.png
export default function Success({ saleId }: { saleId: number }) {
  const { money, replace } = useApp()
  const { data: sale, error, reload } = useLoad(() => api.getSale(saleId), [saleId])

  return (
    <div className="min-h-dvh bg-success-gradient px-6 pt-10 pb-8" style={{ paddingTop: `calc(2.5rem + ${TOP_INSET})` }}>
      <div className="mx-auto flex max-w-[432px] flex-col gap-4">
        <div className="rounded-lg bg-surface p-6 text-center shadow-card">
          <div className="mx-auto flex size-28 items-center justify-center rounded-full bg-primary/10">
            <div className="flex size-20 items-center justify-center rounded-full bg-brand-gradient text-white"><CheckCircle2 className="size-10" /></div>
          </div>
          <h1 className="mt-4 text-[22px] font-medium text-primary">{t('success.title')}</h1>
          <p className="mt-1 text-xs">{t('success.note')}</p>
          {!sale ? (error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />) : (
            <div className="mx-auto mt-5 max-w-[228px] rounded-sm bg-brand-gradient p-3 text-base font-medium text-white shadow-card">
              <p>{t('success.method')}: {sale.payments.map((p) => t(METHOD[p.method])).join(', ')}</p>
              <div className="my-2 border-t border-white/30" />
              <p>{t('payment.change')}: {money(sale.change)}</p>
              <p className="mt-2 text-xs font-normal opacity-80">{sale.receiptNumber}</p>
            </div>
          )}
        </div>
        {sale && <ReceiptButtons sale={sale} onDark />}
        <Button size="xl" className="bg-surface bg-none text-primary hover:bg-surface/90" onClick={() => replace({ name: 'cashier' })}>
          {t('success.next')}
        </Button>
      </div>
    </div>
  )
}
