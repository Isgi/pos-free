// Shared, cached product catalog (categories + products, without photos).
// Screens show the cached copy at once and refresh it in the background
// (stale-while-revalidate). The cache survives reloads via localStorage.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { api } from './api'
import { cartStore, syncCart } from './cart'
import { ensureImages } from './productImages'
import type { Catalog } from './types'

const KEY = 'catalog:v2'
const FRESH_MS = 30_000 // don't refetch more than every 30 s when switching screens

function read(): Catalog | null {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

let cache: Catalog | null = read()
let fetchedAt = 0
let inflight: Promise<Catalog> | null = null
const listeners = new Set<() => void>()

function set(c: Catalog) {
  cache = c
  fetchedAt = Date.now()
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(c)) } catch { /* storage full: memory cache still works */ }
  listeners.forEach((l) => l())
  cartStore.set(syncCart(cartStore.get(), c.products)) // the cart always shows today's prices
  void ensureImages(c.products)
}

// force = true after a change (product saved, stock adjusted, sale made).
export function refreshCatalog(force = false): Promise<Catalog> {
  if (!force && cache && Date.now() - fetchedAt < FRESH_MS) return Promise.resolve(cache)
  inflight ??= api.listCatalog().then((c) => { set(c); return c }).finally(() => { inflight = null })
  return inflight
}

export function useCatalog() {
  const data = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => cache)
  const [error, setError] = useState<unknown>(null)
  const reload = useCallback((force = false) => {
    setError(null)
    return refreshCatalog(force).catch(setError)
  }, [])
  useEffect(() => {
    if (cache) void ensureImages(cache.products)
    refreshCatalog().catch(setError)
  }, [])
  return { data, error: data ? null : error, loading: !data && !error, reload: () => reload(true) }
}
