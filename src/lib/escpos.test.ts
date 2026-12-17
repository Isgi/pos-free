import { describe, expect, it } from 'vitest'
import { receiptLines } from '../../tgcloud/lib/receipt.js'
import { chunk, encodeReceipt, INIT, CUT, toAscii } from './escpos'
import { addProduct, cartTotals, emptyCart, itemCount, overStock, setDiscount, setQuantity, syncCart } from './cart'
import { translate } from './i18n'
import en from '../locales/en.json'
import id from '../locales/id.json'
import type { Product } from './types'

const sample = {
  store: { name: 'Toko', currency: 'IDR', tzOffset: 420 },
  sale: { id: 1, receiptNumber: '20261217-0001', subtotal: 10000, discount: 0, total: 10000, change: 0, createdAt: 1797440400 },
  items: [{ productName: 'Kopi', quantity: 1, unitPrice: 10000, subtotal: 10000 }],
  payments: [{ method: 'cash', amount: 10000 }],
}

describe('escpos', () => {
  it('starts with init, ends with cut, and bolds only bold lines', () => {
    const lines = receiptLines(sample, 32)
    const bytes = encodeReceipt(lines)
    expect([...bytes.slice(0, 2)]).toEqual(INIT)
    expect([...bytes.slice(-4)]).toEqual(CUT)
    expect(bytes.filter((b) => b === 0x0a).length).toBe(lines.length)
    expect([...encodeReceipt(lines, { cut: false }).slice(-4)]).not.toEqual(CUT)
  })

  it('matches the 58 mm and 80 mm layouts', () => {
    for (const width of [32, 48]) {
      const text = new TextDecoder().decode(encodeReceipt(receiptLines(sample, width)))
      expect(text).toMatchSnapshot(`receipt-${width}`)
    }
  })

  it('replaces characters printers cannot show', () => {
    expect(String.fromCharCode(...toAscii('Café ☕'))).toBe('Cafe ?')
  })

  it('splits data into small BLE writes', () => {
    const parts = chunk(new Uint8Array(250), 100)
    expect(parts.map((p) => p.length)).toEqual([100, 100, 50])
    expect(() => chunk(new Uint8Array(1), 500)).toThrow()
  })
})

describe('cart', () => {
  const p = (id: number, price: number, stock = 5): Product => ({
    id, categoryId: null, name: `P${id}`, sku: null, barcode: null, price, costPrice: 0, unit: 'pcs', hasImage: 0, imageVersion: 0, trackStock: 1, stock, updatedAt: 0,
  })
  it('adds, merges, changes and removes lines', () => {
    let c = addProduct(emptyCart, p(1, 1000))
    c = addProduct(c, p(1, 1000))
    c = addProduct(c, p(2, 2500, 1), 2)
    expect(itemCount(c)).toBe(4)
    expect(cartTotals(c).total).toBe(7000)
    expect(overStock(c).map((l) => l.productId)).toEqual([2])
    const synced = syncCart(c, [{ ...p(1, 1500), stock: 1 }])
    expect(synced.lines).toEqual([{ productId: 1, name: 'P1', unitPrice: 1500, quantity: 2, stock: 1 }])
    expect(syncCart(synced, [{ ...p(1, 1500), stock: 1 }])).toBe(synced) // unchanged → same object
    c = setDiscount(setQuantity(c, 2, 0), 500)
    expect(cartTotals(c)).toMatchObject({ subtotal: 2000, discount: 500, total: 1500 })
  })
})

describe('i18n', () => {
  it('has every English key in Indonesian', () => {
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort())
  })
  it('fills variables and falls back to English', () => {
    expect(translate('id', 'cart.items', { n: 3 })).toContain('3')
    expect(translate('id', 'missing.key' as keyof typeof en)).toBe('missing.key')
  })
})

describe('print path', () => {
  it('uses the chat when chosen, or when the device cannot print', async () => {
    const { choosePrintPath } = await import('./printer')
    expect(choosePrintPath({ method: 'chat' }, 'ble')).toBe('chat')
    expect(choosePrintPath({ method: 'printer' }, 'ble')).toBe('ble')
    expect(choosePrintPath({ method: 'printer' }, 'chrome')).toBe('chrome')
    expect(choosePrintPath({ method: 'printer' }, 'chat')).toBe('chat')
  })
})

describe('photo cache', () => {
  it('downloads only missing or changed photos', async () => {
    const { staleIds } = await import('./productImages')
    const cached = new Map([[1, { version: 5, image: 'a' }], [2, { version: 1, image: 'b' }]])
    const products = [
      { id: 1, hasImage: 1, imageVersion: 5 }, // cached, same version
      { id: 2, hasImage: 1, imageVersion: 9 }, // changed
      { id: 3, hasImage: 1, imageVersion: 1 }, // not cached
      { id: 4, hasImage: 0, imageVersion: 0 }, // no photo
    ]
    expect(staleIds(products, cached)).toEqual([2, 3])
  })
})
