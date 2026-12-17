import { LayoutGrid, List, Search, ShoppingCart, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BottomNav, Drawer } from '@/components/Nav'
import { Empty, ErrorBox, Header, Loading, Page } from '@/components/Layout'
import { ProductCard } from '@/components/ProductCard'
import { HomeScreenBanner } from '@/components/HomeScreen'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useApp } from '@/lib/app'
import { addProduct, cartStore, cartTotals, itemCount, useCart } from '@/lib/cart'
import { t } from '@/lib/i18n'
import { haptic } from '@/lib/telegram'
import { useCatalog } from '@/lib/catalog'

// Design: 06-home-cashier-grid.png / 07-home-cashier-list.png
export default function Cashier() {
  const { go, money, can } = useApp()
  const cart = useCart()
  const { data, error, loading, reload } = useCatalog()
  const [menuOpen, setMenuOpen] = useState(false)
  const [category, setCategory] = useState<number | 'all'>('all')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [layout, setLayout] = useState<'grid' | 'list'>(() => (localStorage.getItem('layout') as 'list') ?? 'grid')

  const products = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.products ?? []).filter((p) =>
      (category === 'all' || p.categoryId === category) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q)))
  }, [data, category, query])

  const toggleLayout = () => {
    const next = layout === 'grid' ? 'list' : 'grid'
    setLayout(next)
    localStorage.setItem('layout', next)
  }
  const count = itemCount(cart)

  return (
    <>
      <Header title={t('nav.cashier')} onMenu={() => setMenuOpen(true)} />
      <Drawer open={menuOpen} onOpenChange={setMenuOpen} />
      <div className="sticky top-16 z-20 flex h-14 items-stretch border-t border-line bg-surface shadow-header">
        {searching ? (
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('cashier.searchPlaceholder')}
            className="flex-1 bg-transparent px-6 text-base outline-none"
          />
        ) : (
          <Select value={String(category)} onValueChange={(v) => setCategory(v === 'all' ? 'all' : Number(v))}>
            <SelectTrigger aria-label={t('cashier.category')} className="h-full! flex-1 rounded-none border-0 px-6 text-base shadow-none focus-visible:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all">{t('cashier.allProducts')}</SelectItem>
              {data?.categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <button aria-label={t('cashier.search')} className="border-l border-line px-4" onClick={() => { setSearching(!searching); setQuery('') }}>
          {searching ? <X className="size-6" /> : <Search className="size-6" />}
        </button>
        <button aria-label={t('cashier.toggleLayout')} className="border-l border-line px-4" onClick={toggleLayout}>
          {layout === 'grid' ? <List className="size-6" /> : <LayoutGrid className="size-6" />}
        </button>
      </div>
      <Page>
        <HomeScreenBanner />
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : products.length === 0 ? (
          <Empty text={data?.products.length ? t('cashier.noMatch') : t('cashier.noProducts')}>
            {!data?.products.length && can('catalog.write') && (
              <Button variant="brandOutline" onClick={() => go({ name: 'product' })}>{t('products.add')}</Button>
            )}
          </Empty>
        ) : (
          <div className={layout === 'grid' ? 'grid grid-cols-2 gap-[23px]' : 'flex flex-col gap-4'}>
            {products.map((p) => (
              <ProductCard
                key={p.id}
                p={p}
                layout={layout}
                inCart={cart.lines.find((l) => l.productId === p.id)?.quantity ?? 0}
                onAdd={() => { haptic('tap'); cartStore.set(addProduct(cartStore.get(), p)) }}
              />
            ))}
          </div>
        )}
      </Page>
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-[84px] z-20 mx-auto max-w-[480px] px-6">
          <button onClick={() => go({ name: 'cart' })} className="flex h-[60px] w-full items-center gap-3 whitespace-nowrap rounded-sm bg-brand-gradient px-5 text-base font-medium text-white shadow-card max-[360px]:gap-2 max-[360px]:px-4 max-[360px]:text-sm">
            <ShoppingCart className="size-6 shrink-0" />
            <span>{t('cart.items', { n: count })}</span>
            <span className="ml-auto">{t('cart.total')}: {money(cartTotals(cart).total)}</span>
          </button>
        </div>
      )}
      <BottomNav active="cashier" />
    </>
  )
}
