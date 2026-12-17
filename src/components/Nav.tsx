import { BarChart3, History, LayoutGrid, LifeBuoy, Printer, Store, User, Users, type LucideIcon } from 'lucide-react'
import { useApp, type Screen } from '@/lib/app'
import { t, type MessageKey } from '@/lib/i18n'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'

interface Item { screen: Screen; icon: LucideIcon; label: MessageKey; action?: string }
const ITEMS: Item[] = [
  { screen: { name: 'cashier' }, icon: LayoutGrid, label: 'nav.cashier' },
  { screen: { name: 'history' }, icon: History, label: 'nav.history' },
  { screen: { name: 'report' }, icon: BarChart3, label: 'nav.report', action: 'report.read' },
  { screen: { name: 'manage' }, icon: Store, label: 'nav.manage', action: 'catalog.write' },
  { screen: { name: 'staff' }, icon: Users, label: 'nav.staff', action: 'staff.read' },
  { screen: { name: 'printer' }, icon: Printer, label: 'nav.printer' },
  { screen: { name: 'account' }, icon: User, label: 'nav.account' },
]

// Design "Home - Slide Menu": blue drawer with store name and menu items.
export function Drawer({ open, onOpenChange }: { open: boolean; onOpenChange(v: boolean): void }) {
  const { me, can, go, replace } = useApp()
  const items = ITEMS.filter((i) => !i.action || can(i.action))
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[264px] border-0 bg-brand-gradient p-0 text-white" showCloseButton={false}>
        <div className="flex items-center gap-2 px-6 pt-8">
          {me.store?.logo ? <img src={me.store.logo} alt="" className="size-7 rounded-md bg-white object-cover" /> : <img src="/logo.svg" alt="" className="size-7 rounded-md bg-white" />}
          <span className="text-sm text-white/80">{t(`role.${me.member!.role}` as MessageKey)}</span>
        </div>
        <SheetTitle className="px-6 pt-3 text-[22px] font-medium text-white">{me.store?.name}</SheetTitle>
        <SheetDescription className="sr-only">{t('nav.menu')}</SheetDescription>
        <nav className="mt-4 border-t border-white/20 px-3 pt-3">
          {items.map((i) => (
            <button
              key={i.label}
              className="flex w-full items-center gap-4 rounded-md px-3 py-3 text-left text-base hover:bg-white/10"
              onClick={() => { onOpenChange(false); if (i.screen.name === 'cashier') replace(i.screen); else go(i.screen) }}
            >
              <i.icon className="size-6" /> {t(i.label)}
            </button>
          ))}
          <a className="flex items-center gap-4 rounded-md px-3 py-3 text-base hover:bg-white/10" href="https://github.com/Isgi/pos-telegram/tree/main/docs/guide" target="_blank" rel="noreferrer">
            <LifeBuoy className="size-6" /> {t('nav.help')}
          </a>
        </nav>
      </SheetContent>
    </Sheet>
  )
}

// Design bottom nav: white, rounded top, 3 icons.
export function BottomNav({ active }: { active: 'cashier' | 'history' | 'report' | 'account' }) {
  const { can, replace } = useApp()
  const tabs: { key: typeof active; icon: LucideIcon; label: MessageKey }[] = [
    { key: 'cashier', icon: LayoutGrid, label: 'nav.cashier' },
    { key: 'history', icon: History, label: 'nav.history' },
    can('report.read') ? { key: 'report', icon: BarChart3, label: 'nav.report' } : { key: 'account', icon: User, label: 'nav.account' },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex h-[72px] max-w-[480px] items-center justify-around rounded-t-2xl border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-nav">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          aria-label={t(tab.label)}
          aria-current={active === tab.key}
          onClick={() => replace({ name: tab.key })}
          className={`flex flex-col items-center gap-1 px-6 py-2 text-[11px] ${active === tab.key ? 'text-primary' : 'text-ink/30'}`}
        >
          <tab.icon className="size-7" />
          {t(tab.label)}
        </button>
      ))}
    </nav>
  )
}
