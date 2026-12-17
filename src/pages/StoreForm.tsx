import { useState } from 'react'
import { Choice, Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { resizeImage } from '@/lib/image'
import type { Store } from '@/lib/types'

// Store profile form, used for first-time setup and in Settings.
export function StoreForm({ store, onSaved, submitLabel }: { store: Store | null; onSaved(s: Store): void; submitLabel: string }) {
  const { showError, toast } = useApp()
  const [f, setF] = useState({
    name: store?.name ?? '', address: store?.address ?? '', phone: store?.phone ?? '',
    tzOffset: store?.tzOffset ?? 420, receiptFooter: store?.receiptFooter ?? '',
  })
  const [logo, setLogo] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))
  const shownLogo = logo === undefined ? store?.logo : logo

  async function save() {
    setBusy(true)
    try { onSaved(await api.setupStore({ ...f, ...(logo !== undefined ? { logo } : {}) })) } catch (e) { showError(e) } finally { setBusy(false) }
  }

  return (
    <>
      <Field label={t('store.name')} value={f.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder={t('store.namePlaceholder')} />
      <Field label={t('store.address')} value={f.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} />
      <Field label={t('store.phone')} value={f.phone} maxLength={30} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} />
      <p className="mb-2 text-base">{t('store.timezone')}</p>
      <Choice value={String(f.tzOffset)} onChange={(v) => set({ tzOffset: Number(v) })} options={[
        { value: '420', label: 'WIB' }, { value: '480', label: 'WITA' }, { value: '540', label: 'WIT' },
      ]} />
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
      <Button size="xl" disabled={busy || !f.name.trim()} onClick={save}>{submitLabel}</Button>
    </>
  )
}
