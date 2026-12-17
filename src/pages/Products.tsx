import { formatQty } from '../../tgcloud/lib/money.js'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { BottomBar, Empty, ErrorBox, Header, Loading, Page } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useCatalog } from '@/lib/catalog'

// Design: 22-product-list.png
export default function Products() {
  const { go, money } = useApp()
  const { data, error, loading, reload } = useCatalog()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const list = (data?.products ?? []).filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.sku?.toLowerCase().includes(needle) || p.barcode?.toLowerCase().includes(needle))
  const catName = (id: number | null) => data?.categories.find((c) => c.id === id)?.name ?? t('products.noCategory')
  return (
    <>
      <Header title={t('products.title')} />
      <div className="sticky top-16 z-20 border-t border-line bg-surface px-6 py-3 shadow-header">
        <label className="flex h-10 items-center rounded-sm border border-track px-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('products.search')} className="flex-1 bg-transparent text-sm outline-none" />
          <Search className="size-5" />
        </label>
      </div>
      <Page className="flex flex-col gap-3">
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : list.length === 0 ? <Empty text={t('cashier.noProducts')} /> : list.map((p) => (
          <button key={p.id} onClick={() => go({ name: 'product', productId: p.id })} className="flex items-start justify-between rounded-xl bg-surface px-5 py-4 text-left shadow-card">
            <div>
              <p className="text-base font-medium">{p.name}</p>
              <p className="text-xs">{catName(p.categoryId)}{p.trackStock ? ` · ${t('product.stockLeft', { n: formatQty(p.stock) })}` : ''}</p>
            </div>
            <span className="text-base">{money(p.price)}</span>
          </button>
        ))}
      </Page>
      <BottomBar><Button size="xl" onClick={() => go({ name: 'product' })}>{t('products.add')}</Button></BottomBar>
    </>
  )
}
