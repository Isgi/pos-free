// App UI text in English and Indonesian. Language follows Telegram's
// language_code (or the browser), can be changed in Account, and falls back to English.

import { useSyncExternalStore } from 'react'
import en from '../locales/en.json'
import id from '../locales/id.json'
import { telegramUser } from './telegram'

export type Lang = 'en' | 'id'
export type MessageKey = keyof typeof en
const dictionaries: Record<Lang, Partial<Record<MessageKey, string>>> = { en, id }

export function detectLang(code = telegramUser?.language_code ?? globalThis.navigator?.language): Lang {
  return code?.toLowerCase().startsWith('id') || code?.toLowerCase().startsWith('in') ? 'id' : 'en'
}

const saved = globalThis.localStorage?.getItem('lang')
let current: Lang = saved === 'en' || saved === 'id' ? saved : detectLang()
if (typeof document !== 'undefined') document.documentElement.lang = current // not only after a manual switch
const listeners = new Set<() => void>()

export const currentLang = () => current

export function setLang(lang: Lang) {
  current = lang
  globalThis.localStorage?.setItem('lang', lang)
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  listeners.forEach((l) => l())
}

export function translate(lang: Lang, key: MessageKey, vars?: Record<string, string | number>) {
  const one = vars?.n === 1 ? (`${key}.one` as MessageKey) : null
  let text = (one && (dictionaries[lang][one] ?? dictionaries.en[one])) || dictionaries[lang][key] || dictionaries.en[key] || key
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v))
  return text
}

export function t(key: MessageKey, vars?: Record<string, string | number>) {
  return translate(current, key, vars)
}

// Re-renders the calling component when the language changes.
export function useLang() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => current)
}
