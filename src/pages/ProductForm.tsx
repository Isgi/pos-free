import { formatQty } from '../../tgcloud/lib/money.js'
import { ImageIcon, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DecimalField, Field, MoneyField, Choice } from '@/components/Field'
import { Card, ErrorBox, Header, Loading, Page, SectionTitle } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t, type MessageKey } from '@/lib/i18n'
import { resizeImage } from '@/lib/image'
import { confirmDialog } from '@/lib/telegram'
import { useLoad } from '@/lib/useLoad'
import { refreshCatalog, useCatalog } from '@/lib/catalog'
import { primeImage, useProductImage } from '@/lib/productImages'
import type { Category, Product, ProductInput } from '@/lib/types'

// Design: 24-product-add.png
export default function ProductForm({ productId }: { productId?: number }) {
  const { data, error, reload } = useCatalog()
  const existing = data?.products.find((p) => p.id === productId)
  if (!data) return <><Header title={t('products.add')} /><Page>{error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />}</Page></>
  if (productId && !existing) return <><Header title={t('products.edit')} /><Page><ErrorBox error={null} /></Page></>
  return <Editor productId={productId} existing={existing} categories={data.categories} reload={reload} />
}

function Editor({ productId, existing, categories, reload }: { productId?: number; existing?: Product; categories: Category[]; reload(): void }) {
  const { back, toast, showError, me } = useApp()
  const stockOn = me.store?.stockEnabled !== 0 // the store counts stock at all
  // Initialised once; later catalog reloads (after a stock change) don't wipe edits.
  const [form, setForm] = useState<ProductInput & { image?: string | null }>(() =>
    existing ? { ...existing, trackStock: !!existing.trackStock, image: undefined } : { name: '', price: 0, unit: 'pcs', trackStock: true, initialStock: 0 })
  const [busy, setBusy] = useState(false)

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const cachedImage = useProductImage(existing)
  const preview = form.image === undefined ? cachedImage : form.image

  async function save() {
    if (busy) return
    setBusy(true)
    try {
      // With stock counting off the form says nothing about stock, so each product's own choice stays.
      const { trackStock, initialStock, ...rest } = form
      const saved = await api.saveProduct({ ...rest, ...(stockOn ? { trackStock, initialStock } : {}), id: productId, price: form.price ?? 0 })
      if (form.image !== undefined) primeImage(saved.id, saved.imageVersion, form.image)
      void refreshCatalog(true)
      toast(t('common.saved'))
      back()
    } catch (e) { showError(e) } finally { setBusy(false) }
  }

  return (
    <>
      <Header title={productId ? t('products.edit') : t('products.add')} />
      <Page>
        <h2 className="mb-3 text-[22px] font-medium">{t('product.details')}</h2>
        <Field label={t('product.name')} value={form.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder={t('product.namePlaceholder')} />
        <MoneyField label={t('product.price')} value={form.price || null} onChange={(v) => set({ price: v ?? 0 })} placeholder="15.000" />
        {stockOn && existing && form.trackStock && <StockSection product={existing} onChanged={reload} />}
        <h2 className="mt-6 mb-3 text-[22px] font-medium">{t('product.optional')}</h2>
        <div className="mb-4 flex h-[71px] items-center gap-3 rounded-sm border border-ink p-1">
          {preview ? <img src={preview} alt="" className="size-16 rounded-sm object-cover" /> : <div className="flex size-16 items-center justify-center rounded-sm bg-field"><ImageIcon /></div>}
          {preview && <button className="text-xs text-danger" onClick={() => set({ image: null })}>{t('common.remove')}</button>}
          <label className="ml-auto cursor-pointer rounded-sm bg-ink px-5 py-2 text-sm text-white">
            {t('product.choosePhoto')}
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try { set({ image: await resizeImage(file) }) } catch { toast(t('product.photoTooLarge'), 'error') }
            }} />
          </label>
        </div>
        <div className="mb-4">
          <Label className="mb-2 block text-base font-normal" htmlFor="category">{t('product.category')}</Label>
          <Select value={form.categoryId ? String(form.categoryId) : 'none'} onValueChange={(v) => set({ categoryId: v === 'none' ? null : Number(v) })}>
            <SelectTrigger id="category" className="h-14! w-full rounded-lg border-0 bg-field px-6 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="none">{t('products.noCategory')}</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <MoneyField label={t('product.costPrice')} value={form.costPrice || null} onChange={(v) => set({ costPrice: v ?? 0 })} placeholder="0" />
        <Field label={t('product.sku')} value={form.sku ?? ''} maxLength={40} onChange={(e) => set({ sku: e.target.value })} />
        <Field label={t('product.barcode')} value={form.barcode ?? ''} maxLength={40} inputMode="numeric" onChange={(e) => set({ barcode: e.target.value })} />
        <Field label={t('product.unit')} value={form.unit ?? ''} maxLength={12} onChange={(e) => set({ unit: e.target.value })} placeholder="pcs" />
        {stockOn && (
          <div className="mb-4 flex items-center justify-between">
            <Label htmlFor="track" className="text-base font-medium">{t('product.trackStock')}</Label>
            <Switch id="track" checked={!!form.trackStock} onCheckedChange={(v) => set({ trackStock: v })} />
          </div>
        )}
        {stockOn && !productId && form.trackStock && (
          <DecimalField label={t('product.initialStock')} value={form.initialStock || null} onChange={(v) => set({ initialStock: v ?? 0 })} />
        )}
        <Button size="xl" className="mt-4" disabled={busy || !form.name.trim()} onClick={save}>{productId ? t('common.save') : t('products.add')}</Button>
        {existing && (
          <button className="mx-auto mt-4 flex items-center gap-1.5 text-sm text-danger" onClick={async () => {
            if (busy || !(await confirmDialog(t('product.deleteConfirm', { name: existing.name })))) return
            setBusy(true)
            try { await api.deleteProduct(existing.id); void refreshCatalog(true); back() } catch (e) { showError(e); setBusy(false) }
          }}>
            <Trash2 className="size-4" /> {t('product.delete')}
          </button>
        )}
      </Page>
    </>
  )
}

function StockSection({ product, onChanged }: { product: Product; onChanged(): void }) {
  const { dateTime, showError, toast } = useApp()
  const [mode, setMode] = useState<'add' | 'remove' | 'set'>('add')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const { data: moves, reload } = useLoad(() => api.listStockMovements(product.id), [product.id, product.stock])

  const [busy, setBusy] = useState(false)
  async function apply() {
    if (busy) return
    setBusy(true)
    try {
      await api.adjustStock({ productId: product.id, mode, quantity: Number(qty.replace(',', '.')), note: note || undefined })
      setQty(''); setNote('')
      toast(t('common.saved'))
      onChanged(); reload()
    } catch (e) { showError(e) } finally { setBusy(false) }
  }

  return (
    <section className="mt-6 rounded-xl bg-surface p-4 shadow-card">
      <SectionTitle>{t('stock.title')}: {formatQty(product.stock)} {product.unit}</SectionTitle>
      <Choice<'add' | 'remove' | 'set'> value={mode} onChange={setMode} options={[
        { value: 'add', label: t('stock.add') }, { value: 'remove', label: t('stock.remove') }, { value: 'set', label: t('stock.set') },
      ]} />
      <Field label={t('stock.quantity')} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
      <Field label={t('stock.note')} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      <Button variant="brandOutline" size="xl" disabled={busy || !qty || Number.isNaN(Number(qty.replace(',', '.')))} onClick={apply}>{t('stock.apply')}</Button>
      <SectionTitle>{t('stock.history')}</SectionTitle>
      <Card className="rounded-sm px-4">
        {moves?.length === 0 && <p className="py-3 text-sm text-muted-foreground">{t('stock.noHistory')}</p>}
        {moves?.map((m) => (
          <div key={m.id} className="flex justify-between border-b border-line py-2.5 text-sm last:border-0">
            <div>
              <p>{t(`stock.type.${m.type}` as MessageKey)}{m.note ? ` · ${m.note}` : ''}</p>
              <p className="text-xs text-muted-foreground">{dateTime(m.createdAt)} · {m.userName}</p>
            </div>
            <span className={m.quantity < 0 ? 'text-danger' : 'text-primary'}>{m.quantity > 0 ? '+' : ''}{m.quantity}</span>
          </div>
        ))}
      </Card>
    </section>
  )
}
