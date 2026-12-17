import { formatQty } from '../../tgcloud/lib/money.js'
import { ImageIcon, Plus } from 'lucide-react'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useProductImage } from '@/lib/productImages'
import type { Product } from '@/lib/types'

function Thumb({ p, className }: { p: Product; className: string }) {
  const image = useProductImage(p)
  return image
    ? <img src={image} alt="" className={`object-cover shadow-image ${className}`} />
    : <div className={`flex items-center justify-center bg-field text-ink/30 ${className}`}><ImageIcon className="size-8" /></div>
}

function stockHint(p: Product) {
  if (!p.trackStock) return null
  return p.stock <= 0 ? t('product.soldOut') : t('product.stockLeft', { n: formatQty(p.stock) })
}

// Design "Card 1" (grid) and "List menu" (list).
export function ProductCard({ p, layout, onAdd, inCart }: { p: Product; layout: 'grid' | 'list'; onAdd(): void; inCart: number }) {
  const { money } = useApp()
  const soldOut = !!p.trackStock && p.stock <= 0
  const add = (
    <button
      aria-label={t('cashier.add', { name: p.name })}
      onClick={onAdd}
      disabled={soldOut}
      className="relative flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-gradient text-white disabled:bg-disabled disabled:bg-none"
    >
      <Plus className="size-5" />
      {inCart > 0 && <span className="absolute -top-2 -right-2 min-w-5 rounded-full bg-ink px-1 text-xs leading-5">{inCart}</span>}
    </button>
  )
  if (layout === 'list') {
    return (
      <div className={`flex h-[86px] items-center gap-3 overflow-hidden rounded-xl bg-surface pr-4 shadow-card ${soldOut ? 'opacity-60' : ''}`}>
        <Thumb p={p} className="h-full w-[106px] rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{p.name}</p>
          <p className="text-xs text-muted-foreground">{stockHint(p)}</p>
          <p className="text-base font-medium text-primary">{money(p.price)}</p>
        </div>
        {add}
      </div>
    )
  }
  return (
    <div className={`flex flex-col overflow-hidden rounded-xl bg-surface shadow-card ${soldOut ? 'opacity-60' : ''}`}>
      <Thumb p={p} className="h-[94px] w-full rounded-xl" />
      <div className="flex flex-1 flex-col px-2.5 pt-2 pb-2.5">
        <p className="line-clamp-2 text-sm font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">{stockHint(p)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 max-[360px]:flex-col max-[360px]:items-start max-[360px]:gap-1">
          <p className="truncate text-base font-medium text-primary">{money(p.price)}</p>
          {add}
        </div>
      </div>
    </div>
  )
}
