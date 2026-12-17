import { useState } from 'react'
import { BottomNav } from '@/components/Nav'
import { Card, ErrorBox, Header, Loading, Page } from '@/components/Layout'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useLoad } from '@/lib/useLoad'
import { formatQty } from '../../tgcloud/lib/money.js'
import type { DailyReport } from '@/lib/types'

const BAR = ['bg-chart-a', 'bg-chart-b', 'bg-chart-c', 'bg-chart-a/60', 'bg-chart-b/60']
const TEXT = ['text-chart-a', 'text-chart-b', 'text-chart-c']

function WeekChart({ week }: { week: DailyReport['week'] }) {
  const max = Math.max(1, ...week.map((d) => d.amount))
  const pts = week.map((d, i) => [10 + (i * 280) / 6, 110 - (d.amount / max) * 95])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')
  return (
    <svg viewBox="0 0 300 130" className="w-full" role="img" aria-label={t('report.week')}>
      <defs>
        <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--brand)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L290,110 L10,110 Z`} fill="url(#fill)" />
      <path d={line} fill="none" stroke="var(--brand)" strokeWidth="1.5" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 6 ? 4 : 0} fill="var(--brand)" />)}
      {week.map((d, i) => <text key={d.date} x={pts[i][0]} y="126" textAnchor="middle" fontSize="9" fill="var(--ink-muted)">{d.date.slice(8)}</text>)}
    </svg>
  )
}

// Design: 23-report-tab.png
export default function Report() {
  const { money } = useApp()
  const [date, setDate] = useState('')
  const { data: r, error, reload } = useLoad(() => api.dailyReport(date || undefined), [date])
  const stat = (label: string, value: string) => (
    <div><p className="text-xs">{label}</p><p className="text-base font-medium">{value}</p></div>
  )
  const methodTotal = r?.byMethod.reduce((a, m) => a + m.amount, 0) || 1
  const topMax = r?.topProducts.reduce((a, p) => Math.max(a, p.amount), 0) || 1

  return (
    <>
      <Header title={t('report.title')} />
      <Page className="flex flex-col gap-5">
        <label className="flex items-center justify-between rounded-sm bg-surface px-4 py-3 shadow-card">
          <span>{t('report.date')}</span>
          <input type="date" value={date || r?.date || ''} onChange={(e) => setDate(e.target.value)} className="bg-transparent text-sm" />
        </label>
        {!r ? (error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />) : (
          <>
            <Card className="rounded-sm">
              <h2 className="border-b border-line px-4 py-3 text-sm font-medium">{t('report.summary')}</h2>
              <div className="px-4 pt-3"><WeekChart week={r.week} /></div>
              <div className="grid grid-cols-2 gap-5 p-4">
                {stat(t('report.gross'), money(r.gross))}
                {stat(t('report.net'), money(r.net))}
                {stat(t('report.discount'), money(r.discount))}
                {stat(t('report.transactions'), String(r.count))}
              </div>
              {r.cancelled > 0 && <p className="px-4 pb-4 text-xs text-danger">{t('report.cancelled', { n: r.cancelled })}</p>}
            </Card>
            <Card className="rounded-sm">
              <h2 className="border-b border-line px-4 py-3 text-sm font-medium">{t('report.bestSelling')}</h2>
              <div className="flex flex-col gap-4 p-4">
                {r.topProducts.length === 0 && <p className="text-sm text-muted-foreground">{t('report.noSales')}</p>}
                {r.topProducts.map((p, i) => (
                  <div key={p.productId}>
                    <div className="flex justify-between text-base font-medium"><span>{p.name}</span><span>{money(p.amount)}</span></div>
                    <div className="flex justify-between text-xs"><span className={TEXT[i % 3]}>{Math.round((p.amount / (r.gross || 1)) * 100)}%</span><span>{t('report.sold', { n: formatQty(p.quantity) })}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-track"><div className={`h-full rounded-full ${BAR[i]}`} style={{ width: `${(p.amount / topMax) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="rounded-sm">
              <h2 className="border-b border-line px-4 py-3 text-sm font-medium">{t('report.paymentMethods')}</h2>
              <div className="flex flex-col gap-3 p-4">
                {r.byMethod.length === 0 && <p className="text-sm text-muted-foreground">{t('report.noSales')}</p>}
                {r.byMethod.map((m, i) => (
                  <div key={m.method} className="flex items-center justify-between">
                    <div><p className="text-base font-medium">{t(`payment.${m.method}`)} - {money(m.amount)}</p><p className="text-xs">{t('report.salesCount', { n: m.count })}</p></div>
                    <span className={`text-[22px] font-medium ${TEXT[i % 3]}`}>{Math.round((m.amount / methodTotal) * 100)}%</span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}
      </Page>
      <BottomNav active="report" />
    </>
  )
}
