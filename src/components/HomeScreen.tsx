import { Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'
import { addToHomeScreen, homeScreenStatus, type HomeScreenStatus } from '@/lib/telegram'

function useHomeScreenStatus() {
  const [status, setStatus] = useState<HomeScreenStatus>('unsupported')
  useEffect(() => { void homeScreenStatus().then(setStatus) }, [])
  return status
}

// Dismissible banner on the cashier screen until the app is on the home screen.
export function HomeScreenBanner() {
  const status = useHomeScreenStatus()
  // localStorage can throw in locked-down WebViews: then the banner simply stays until dismissed this session.
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('homeScreenBanner') === 'hidden' } catch { return false } })
  if (hidden || (status !== 'missed' && status !== 'unknown')) return null
  return (
    <div className="mb-5 flex items-center gap-3 rounded-xl bg-surface p-4 shadow-card">
      <Smartphone className="size-7 shrink-0 text-primary" />
      <p className="flex-1 text-sm">{t('home.bannerText')}</p>
      <Button className="h-9" onClick={addToHomeScreen}>{t('home.add')}</Button>
      <button aria-label={t('home.dismiss')} onClick={() => { try { localStorage.setItem('homeScreenBanner', 'hidden') } catch { /* keep going */ } setHidden(true) }}>
        <X className="size-5 text-ink/50" />
      </button>
    </div>
  )
}

// Row for the Account screen.
export function HomeScreenRow() {
  const status = useHomeScreenStatus()
  if (status === 'unsupported') return null
  return (
    <button onClick={addToHomeScreen} disabled={status === 'added'} className="flex min-h-[43px] w-full items-center gap-3 border-b border-line py-2.5 text-left text-base">
      <Smartphone className="size-5 text-primary" />
      <span className="flex-1">{status === 'added' ? t('home.added') : t('home.add')}</span>
    </button>
  )
}
