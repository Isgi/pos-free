// Turns receipt lines (tgcloud/lib/receipt.js) into ESC/POS bytes for thermal printers.
// Pure functions: tested in src/lib/escpos.test.ts.

export interface ReceiptLine { text: string; align: 'left' | 'center'; bold: boolean }

const ESC = 0x1b
const GS = 0x1d
export const INIT = [ESC, 0x40]
export const CUT = [GS, 0x56, 0x42, 0x00] // feed + partial cut (ignored by printers without a cutter)
const align = (a: 'left' | 'center') => [ESC, 0x61, a === 'center' ? 1 : 0]
const bold = (on: boolean) => [ESC, 0x45, on ? 1 : 0]
const feed = (n: number) => [ESC, 0x64, n]

// Printers use a single-byte code page; keep to ASCII so every printer shows the text.
export function toAscii(text: string): number[] {
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return Array.from(plain, (ch) => {
    const c = ch.charCodeAt(0)
    return c >= 0x20 && c < 0x7f ? c : 0x3f // '?'
  })
}

export function encodeReceipt(lines: ReceiptLine[], { cut = true } = {}): Uint8Array {
  const out: number[] = [...INIT]
  let curAlign: string | null = null
  let curBold: boolean | null = null
  for (const l of lines) {
    if (l.align !== curAlign) { out.push(...align(l.align)); curAlign = l.align }
    if (l.bold !== curBold) { out.push(...bold(l.bold)); curBold = l.bold }
    out.push(...toAscii(l.text), 0x0a)
  }
  out.push(...bold(false), ...align('left'), ...feed(4))
  if (cut) out.push(...CUT)
  return Uint8Array.from(out)
}

// BLE writes must be small. 100 bytes works with most cheap printers.
export function chunk(bytes: Uint8Array, size = 100): Uint8Array<ArrayBuffer>[] {
  if (size < 1 || size > 180) throw new Error('chunk size must be 1..180')
  const parts: Uint8Array<ArrayBuffer>[] = []
  for (let i = 0; i < bytes.length; i += size) parts.push(Uint8Array.from(bytes.subarray(i, i + size)))
  return parts
}
