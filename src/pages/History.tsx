import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { BottomNav } from '@/components/Nav'
import { Empty, ErrorBox, Header, Loading, Page } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useLoad } from '@/lib/useLoad'
import { dayRange, localDate } from '../../tgcloud/lib/time.js'
import type { SaleSummary } from '@/lib/types'

// Design: 18-history.png, 17-history-filter.png
export default function History() {
  const { me, go, money, dateTime, showError } = useApp()
  const [busy, setBusy] = useState(false)
  const tz = me.store?.tzOffset ?? 420
  const [date, setDate] = useState('')
  const [more, setMore] = useState<SaleSummary[]>([])
  const [done, setDone] = useState(false)
  const range = date ? dayRange(date, tz) : null
  const { data, error, loading, reload } = useLoad(async () => {
    setMore([]); setDone(false)
    return api.listSales(range ? { from: range[0], to: range[1] } : {})
  }, [date])

  const sales = [...(data ?? []), ...more]
  const loadMore = async () => {
    if (busy) return
    setBusy(true)
    try {
      const next = await api.listSales({ ...(range ? { from: range[0], to: range[1] } : {}), before: sales[sales.length - 1].id })
      setMore((m) => [...m, ...next])
      if (next.length < 30) setDone(true)
    } catch (e) {
      showError(e)
    } finally {
      setBusy(false)
    }
  }
  const groups = new Map<string, SaleSummary[]>()
  for (const s of sales) {
    const d = localDate(s.createdAt, tz)
    groups.set(d, [...(groups.get(d) ?? []), s])
  }

  return (
    <>
      <Header title={t('history.title')} />
      <label className="sticky top-16 z-20 flex h-14 items-center gap-3 border-t border-line bg-surface px-6 shadow-header">
        <SlidersHorizontal className="size-6" />
        <span className="flex-1 text-base">{t('history.filter')}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-transparent text-sm" />
      </label>
      <Page>
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : sales.length === 0 ? <Empty text={t('history.empty')} /> : (
          <>
            {[...groups].map(([day, list], index, all) => (
              <section key={day} className="mb-4">
                <div className="mb-3 flex justify-between text-xs">
                  <span>{day}</span>
                  {/* The last day may continue on the next page: a partial total would look final. */}
                  {(done || sales.length < 30 || index < all.length - 1) && <b>{money(list.reduce((a, s) => a + s.total, 0))}</b>}
                </div>
                <div className="flex flex-col gap-3">
                  {list.map((s) => (
                    <button key={s.id} onClick={() => go({ name: 'sale', saleId: s.id })} className="flex h-[73px] items-center justify-between rounded-xl bg-surface px-5 text-left shadow-card">
                      <div>
                        <p className="text-base font-medium">{money(s.total)}</p>
                        <p className="text-xs">{dateTime(s.createdAt).slice(11)} - #{s.receiptNumber}</p>
                      </div>
                      <span className="rounded-sm bg-brand-gradient px-4 py-1.5 text-xs font-medium text-white uppercase">{s.methods?.split(',').map((m) => t(`payment.${m}` as 'payment.cash')).join(' + ') || t('history.paid')}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {!done && sales.length >= 30 && <Button variant="brandOutline" className="w-full" disabled={busy} onClick={loadMore}>{t('history.loadMore')}</Button>}
          </>
        )}
      </Page>
      <BottomNav active="history" />
    </>
  )
}
