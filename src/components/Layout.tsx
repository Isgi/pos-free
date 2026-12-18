import { ChevronLeft, ChevronRight, Loader2, Menu } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp, errorMessage } from '@/lib/app'
import { t } from '@/lib/i18n'
import { inTelegram } from '@/lib/telegram'
import { Button } from '@/components/ui/button'

// Telegram full screen: its Close/menu buttons overlay the top, so keep the header below them.
export const TOP_INSET = 'calc(max(env(safe-area-inset-top), var(--tg-safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px))'

// Screen header (design: white, shadow, centered brand-colored title).
export function Header({ title, onMenu, right }: { title: string; onMenu?: () => void; right?: ReactNode }) {
  const { canBack, back } = useApp()
  // Inside Telegram the native Back button is used; in a browser we show our own.
  const showBack = canBack && !inTelegram
  return (
    <header className="sticky top-0 z-30 bg-surface shadow-header" style={{ paddingTop: TOP_INSET }}>
      <div className="relative flex h-16 items-center justify-center px-4">
        {onMenu ? (
          <button aria-label={t('nav.menu')} onClick={onMenu} className="absolute left-4 rounded-md p-1.5 text-primary">
            <Menu className="size-6" />
          </button>
        ) : showBack ? (
          <button aria-label={t('nav.back')} onClick={back} className="absolute left-4 rounded-md p-1.5 text-primary">
            <ChevronLeft className="size-6" />
          </button>
        ) : null}
        <h1 className="truncate px-12 text-[22px] font-medium text-primary">{title}</h1>
        {right && <div className="absolute right-4">{right}</div>}
      </div>
    </header>
  )
}

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto w-full max-w-[480px] px-6 pt-5 pb-32 ${className}`}>{children}</main>
}

// Sticky action area at the bottom of a screen.
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-page via-page to-page/0 px-6 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-[432px] flex-col gap-3">{children}</div>
    </div>
  )
}

export function Loading() {
  return (
    <div className="flex justify-center py-16 text-primary" role="status" aria-label={t('common.loading')}>
      <Loader2 className="size-8 animate-spin" />
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-xl bg-surface p-5 text-center shadow-card">
      <p className="text-danger">{errorMessage(error)}</p>
      {onRetry && <Button variant="brandOutline" className="mt-4" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  )
}

export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="py-12 text-center text-muted-foreground">
      <p>{text}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-6 mb-1 text-base font-medium first:mt-0">{children}</h2>
}

// Design: 43px row, 16/400 text, chevron, divider.
export function ListRow({ label, meta, onClick, icon, danger }: { label: ReactNode; meta?: ReactNode; onClick?: () => void; icon?: ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={!onClick} className={`flex min-h-[43px] w-full items-center gap-3 border-b border-line py-2.5 text-left text-base ${danger ? 'text-danger' : ''}`}>
      {icon && <span className="text-primary">{icon}</span>}
      <span className="flex-1">{label}</span>
      {meta !== undefined && <span className="text-xs">{meta}</span>}
      {onClick && <ChevronRight className="size-5 text-ink" />}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-surface shadow-card ${className}`}>{children}</div>
}
