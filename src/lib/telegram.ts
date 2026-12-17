// Thin typed wrapper around window.Telegram.WebApp (loaded by index.html).
// Outside Telegram (npm run dev in a browser) everything degrades gracefully.

type ServerlessCallback = (err: { message: string; type: string; parameters?: Record<string, unknown> } | null, result?: unknown) => void

interface WebApp {
  initData: string
  initDataUnsafe: { user?: { id: number; first_name: string; last_name?: string; username?: string; language_code?: string }; start_param?: string }
  platform: string
  version: string
  ready(): void
  expand(): void
  isVersionAtLeast?(v: string): boolean
  setHeaderColor?(color: string): void
  setBackgroundColor?(color: string): void
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void }
  HapticFeedback?: { impactOccurred(style: 'light' | 'medium' | 'heavy'): void; notificationOccurred(type: 'error' | 'success' | 'warning'): void }
  requestWriteAccess?(cb?: (granted: boolean) => void): void
  showConfirm?(message: string, cb: (ok: boolean) => void): void
  openLink?(url: string, options?: { try_instant_view?: boolean }): void
  openTelegramLink?(url: string): void
  addToHomeScreen?(): void
  checkHomeScreenStatus?(cb: (status: 'unsupported' | 'unknown' | 'added' | 'missed') => void): void
  Serverless?: { call(name: string, input: object, cb: ServerlessCallback): void }
}

declare global {
  interface Window { Telegram?: { WebApp?: WebApp } }
}

export const webApp: WebApp | undefined = typeof window === 'undefined' ? undefined : window.Telegram?.WebApp

// True only when opened inside Telegram (init data present).
export const inTelegram = !!webApp?.initData

export const telegramUser = webApp?.initDataUnsafe?.user
export const startParam = webApp?.initDataUnsafe?.start_param
export const platform = webApp?.platform ?? 'web'
export const isIOS = platform === 'ios' || (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent))

export function initTelegram() {
  if (!webApp) return
  webApp.ready()
  webApp.expand()
  try {
    const css = getComputedStyle(document.documentElement)
    webApp.setHeaderColor?.(css.getPropertyValue('--surface').trim() || '#ffffff')
    webApp.setBackgroundColor?.(css.getPropertyValue('--page').trim() || '#f7f8fa')
  } catch {
    // Older Telegram clients: colors are optional.
  }
}

export function haptic(kind: 'tap' | 'success' | 'error') {
  const h = webApp?.HapticFeedback
  if (!h) return
  if (kind === 'tap') h.impactOccurred('light')
  else h.notificationOccurred(kind)
}

export function onBackButton(show: boolean, cb: () => void) {
  const bb = webApp?.BackButton
  if (!bb) return () => {}
  if (show) {
    bb.show()
    bb.onClick(cb)
  } else bb.hide()
  return () => bb.offClick(cb)
}

export function requestWriteAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    // Before Telegram 6.9 the method exists but never calls back.
    if (!webApp?.requestWriteAccess || !webApp.isVersionAtLeast?.('6.9')) return resolve(false)
    webApp.requestWriteAccess((granted) => resolve(granted))
  })
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (webApp?.showConfirm) webApp.showConfirm(message, resolve)
    else resolve(window.confirm(message))
  })
}

export function openLink(url: string) {
  if (webApp?.openLink) webApp.openLink(url, { try_instant_view: false })
  else window.open(url, '_blank', 'noopener')
}

export function shareLink(url: string, text: string) {
  const share = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
  if (webApp?.openTelegramLink) webApp.openTelegramLink(share)
  else window.open(share, '_blank', 'noopener')
}

// "Add to Home Screen" (Telegram 8.0+): an app icon on the phone's home screen.
export type HomeScreenStatus = 'unsupported' | 'unknown' | 'added' | 'missed'
export function homeScreenStatus(): Promise<HomeScreenStatus> {
  return new Promise((resolve) => {
    if (!webApp?.checkHomeScreenStatus || !webApp.isVersionAtLeast?.('8.0')) return resolve('unsupported')
    webApp.checkHomeScreenStatus(resolve)
  })
}
export function addToHomeScreen() {
  webApp?.addToHomeScreen?.()
}
