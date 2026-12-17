import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ApiError, needsNewSaleKey } from '../src/lib/api.ts'
import en from '../src/locales/en.json'

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? walk(new URL(`${d.name}/`, dir)) : d.name.endsWith('.js') ? [readFileSync(new URL(d.name, dir), 'utf8')] : [])

describe('checkout retry key', () => {
  it('keeps the same key unless the server clearly refused', () => {
    expect(needsNewSaleKey(new ApiError('x', 'OUT_OF_STOCK', {}, true))).toBe(true)
    expect(needsNewSaleKey(new ApiError('x', 'IN_PROGRESS', {}, true))).toBe(false)
    expect(needsNewSaleKey(new ApiError('x', 'NETWORK'))).toBe(false)
    expect(needsNewSaleKey(new ApiError('x', 'INTERNAL'))).toBe(false)
    expect(needsNewSaleKey(new Error('boom'))).toBe(false)
  })
})

describe('error codes', () => {
  it('every code the back-end sends has a message in the app', () => {
    const source = walk(new URL('../tgcloud/', import.meta.url)).join('\n')
    const codes = new Set([
      ...[...source.matchAll(/fail\(\s*'([A-Z_]+)'/g)].map((m) => m[1]),
      ...[...source.matchAll(/code:\s*'([A-Z_]+)'/g)].map((m) => m[1]),
    ])
    expect(codes.size).toBeGreaterThan(5)
    // Codes the platform / Worker / front-end produce themselves.
    for (const c of ['INTERNAL', 'UNAUTHORIZED', 'NETWORK', 'UNSUPPORTED', 'NOT_CONFIGURED', 'BAD_REQUEST']) codes.add(c)
    const missing = [...codes].filter((c) => !(`error.${c}` in en))
    expect(missing).toEqual([])
  })
})

describe('docs stay in sync', () => {
  it('docs/spec/BACKEND.md lists every endpoint', () => {
    const doc = readFileSync(new URL('../docs/spec/BACKEND.md', import.meta.url), 'utf8')
    const names = readdirSync(new URL('../tgcloud/endpoints/', import.meta.url)).map((f) => f.replace(/\.js$/, ''))
    expect(names.filter((n) => !doc.includes(`| \`${n}\` |`))).toEqual([])
  })
})
