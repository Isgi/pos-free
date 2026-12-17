// Product photo cache. Photos are downloaded once per version and kept in
// IndexedDB, so opening the cashier screen doesn't re-download them.
// If IndexedDB is unavailable (some WebViews), photos are kept in memory only.

import { useSyncExternalStore } from 'react'
import { api } from './api'
import type { Product } from './types'

interface Entry { version: number; image: string }
const memory = new Map<number, Entry>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

let dbPromise: Promise<IDBDatabase | null> | null = null
function openDb() {
  dbPromise ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open('pos-images', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('images')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

let loaded: Promise<void> | null = null
function loadFromDb() {
  loaded ??= openDb().then((db) => new Promise<void>((resolve) => {
    if (!db) return resolve()
    const req = db.transaction('images').objectStore('images').openCursor()
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) { notify(); return resolve() }
      if (!memory.has(cur.key as number)) memory.set(cur.key as number, cur.value as Entry)
      cur.continue()
    }
    req.onerror = () => resolve()
  }))
  return loaded
}

async function store(id: number, entry: Entry | null) {
  if (entry) memory.set(id, entry)
  else memory.delete(id)
  const db = await openDb()
  if (!db) return
  const os = db.transaction('images', 'readwrite').objectStore('images')
  if (entry) os.put(entry, id)
  else os.delete(id)
}

// Which products need a (new) photo download. Pure, unit-tested.
export function staleIds(products: Pick<Product, 'id' | 'hasImage' | 'imageVersion'>[], cached: Map<number, Entry>) {
  return products.filter((p) => p.hasImage && cached.get(p.id)?.version !== p.imageVersion).map((p) => p.id)
}

let running: Promise<void> | null = null
// Photos the server could not deliver (file gone): don't ask again until the app restarts
// or the photo's version changes. Key: "<id>:<version>".
const undelivered = new Set<string>()

export function ensureImages(products: Product[]): Promise<void> {
  const run = async () => {
    await loadFromDb()
    for (const p of products) if (!p.hasImage && memory.has(p.id)) await store(p.id, null)
    const versionOf = new Map(products.map((p) => [p.id, p.imageVersion]))
    const ids = staleIds(products, memory).filter((id) => !undelivered.has(`${id}:${versionOf.get(id)}`))
    for (let i = 0; i < ids.length; i += 10) { // server limit (Telegram-stored photos are downloaded one by one)
      const batch = ids.slice(i, i + 10)
      const rows = await api.getProductImages(batch)
      for (const r of rows) await store(r.id, { version: r.imageVersion, image: r.image })
      for (const id of batch) if (!rows.some((r) => r.id === id)) undelivered.add(`${id}:${versionOf.get(id)}`)
      notify()
    }
  }
  // One download at a time; a later call waits and re-checks.
  running = (running ?? Promise.resolve()).then(run).catch(() => {})
  return running
}

// Put a photo we already have (just uploaded) straight into the cache.
export function primeImage(id: number, version: number, image: string | null) {
  void store(id, image ? { version, image } : null).then(notify)
}

// Shows the cached photo; an older version is shown while the new one loads.
export function useProductImage(p: Pick<Product, 'id' | 'hasImage'> | undefined): string | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    () => (p?.hasImage ? memory.get(p.id)?.image ?? null : null),
  )
}
