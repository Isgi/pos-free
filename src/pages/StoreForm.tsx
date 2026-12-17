import { useState } from 'react'
import { Choice, Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { resizeImage } from '@/lib/image'
import { deviceTzOffset, zoneLabel } from '../../tgcloud/lib/time.js'
import { requestWriteAccess } from '@/lib/telegram'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Store } from '@/lib/types'

// Store profile form, used for first-time setup and in Settings.
export function StoreForm({ store, onSaved, submitLabel }: { store: Store | null; onSaved(s: Store): void; submitLabel: string }) {
  const { showError, toast } = useApp()
  const [f, setF] = useState({
    name: store?.name ?? '', address: store?.address ?? '', phone: store?.phone ?? '',
    // New store: take the time zone from this phone; it can be changed under Advanced.
    tzOffset: store?.tzOffset ?? deviceTzOffset(), receiptFooter: store?.receiptFooter ?? '',
    reportHour: store ? store.reportHour : 21, lowStockAt: store?.lowStockAt ?? 5,
    backupEnabled: store ? !!store.backupEnabled : true,
  })
  const [logo, setLogo] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))
  const shownLogo = logo === undefined ? store?.logo : logo

  async function save() {
    setBusy(true)
    try {
      const saved = await api.setupStore({ ...f, ...(logo !== undefined ? { logo } : {}) })
      // Summaries, alerts and backups arrive as bot messages: ask once for permission.
      if (f.reportHour !== null || f.lowStockAt > 0) await requestWriteAccess()
      onSaved(saved)
    } catch (e) { showError(e) } finally { setBusy(false) }
  }

  return (
    <>
      <Field label={t('store.name')} value={f.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder={t('store.namePlaceholder')} />
      <Field label={t('store.address')} value={f.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} />
      <Field label={t('store.phone')} value={f.phone} maxLength={30} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} />
      <Field label={t('store.receiptFooter')} value={f.receiptFooter} maxLength={200} onChange={(e) => set({ receiptFooter: e.target.value })} placeholder={t('store.receiptFooterPlaceholder')} />
      <div className="mb-6 flex items-center gap-3">
        <img src={shownLogo || '/logo.svg'} alt="" className="size-14 rounded-md bg-field object-cover" />
        <label className="cursor-pointer rounded-sm bg-ink px-4 py-2 text-sm text-white">
          {t('store.logo')}
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            try { setLogo(await resizeImage(file, 160)) } catch { toast(t('product.photoTooLarge'), 'error') }
          }} />
        </label>
        {shownLogo && <button className="text-xs text-danger" onClick={() => setLogo(null)}>{t('common.remove')}</button>}
      </div>
      <h2 className="mt-2 mb-1 text-base font-medium">{t('notify.title')}</h2>
      <p className="mb-3 text-xs text-muted-foreground">{t('notify.hint')}</p>
      <div className="mb-4">
        <Label htmlFor="reportHour" className="mb-2 block text-base font-normal">{t('notify.reportHour')}</Label>
        <Select value={f.reportHour === null ? 'off' : String(f.reportHour)} onValueChange={(v) => set({ reportHour: v === 'off' ? null : Number(v) })}>
          <SelectTrigger id="reportHour" className="h-14! w-full rounded-lg border-0 bg-field px-6 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="off">{t('notify.off')}</SelectItem>
            {Array.from({ length: 24 }, (_, h) => <SelectItem key={h} value={String(h)}>{`${String(h).padStart(2, '0')}:00`}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Field label={t('notify.lowStockAt')} hint={t('notify.lowStockHint')} inputMode="decimal" value={String(f.lowStockAt)} onChange={(e) => set({ lowStockAt: Math.max(0, Number(e.target.value.replace(',', '.')) || 0) })} />
      <div className="mb-6 flex items-center justify-between gap-4">
        <Label htmlFor="backup" className="text-base font-normal">{t('notify.backup')}</Label>
        <Switch id="backup" checked={f.backupEnabled} disabled={f.reportHour === null} onCheckedChange={(v) => set({ backupEnabled: v })} />
      </div>
      <details className="mb-6 text-sm">
        <summary className="cursor-pointer">{t('store.advanced')} · {t('store.timezone')}: {zoneLabel(f.tzOffset)}</summary>
        <p className="mt-3 mb-2 text-xs text-muted-foreground">{t('store.timezoneHint')}</p>
        <Choice value={String(f.tzOffset)} onChange={(v) => set({ tzOffset: Number(v) })} options={[
          ...[420, 480, 540].map((o) => ({ value: String(o), label: zoneLabel(o) })),
          ...([420, 480, 540].includes(f.tzOffset) ? [] : [{ value: String(f.tzOffset), label: zoneLabel(f.tzOffset) }]),
        ]} />
      </details>
      <Button size="xl" disabled={busy || !f.name.trim()} onClick={save}>{submitLabel}</Button>
    </>
  )
}
