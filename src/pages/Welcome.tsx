import { Lock } from 'lucide-react'
import { Page, TOP_INSET } from '@/components/Layout'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { telegramUser } from '@/lib/telegram'
import { StoreForm } from './StoreForm'

// Design: 01-hello.png. Shown once to the owner to name the store.
export function StoreSetup() {
  const { me, setMe } = useApp()
  return (
    <Page className="pt-10">
      <div style={{ height: TOP_INSET }} />
      <div className="mb-6 flex items-center justify-center gap-2">
        <img src="/logo.svg" alt="" className="size-9" />
        <span className="text-2xl font-medium text-primary">POS</span>
      </div>
      <h1 className="text-center text-[22px] font-medium">{t('welcome.title')}</h1>
      <p className="mt-2 mb-6 text-center text-sm text-muted-foreground">{t('welcome.subtitle')}</p>
      <StoreForm store={null} submitLabel={t('welcome.start')} onSaved={(store) => setMe({ ...me, store, needsSetup: false })} />
    </Page>
  )
}

// For someone who opened the app but is not part of the store.
export function NoAccess({ message }: { message?: string }) {
  return (
    <Page className="flex min-h-dvh flex-col items-center justify-center text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-primary/10 text-primary"><Lock className="size-9" /></div>
      <h1 className="mt-5 text-[22px] font-medium">{t('noAccess.title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message ?? t('noAccess.body')}</p>
      {telegramUser && <p className="mt-6 text-xs text-muted-foreground">{t('noAccess.yourId', { id: telegramUser.id })}</p>}
    </Page>
  )
}
