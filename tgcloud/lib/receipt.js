// Receipt layout as plain lines. Pure (no SDK import), shared by:
// - the bot message (endpoints/sendReceipt.js), and
// - the BLE printer (src/lib/escpos.ts) in the Mini App.

import { formatMoney, formatQty } from './money.js';
import { localDateTime } from './time.js';

export const PAPER_COLUMNS = { 58: 32, 80: 48 };

// Receipt wording follows the language of whoever prints/sends it (their Telegram language).
const LABELS = {
  en: { no: 'No', date: 'Date', cashier: 'Cashier', subtotal: 'Subtotal', discount: 'Discount', total: 'TOTAL', change: 'Change', thanks: 'Thank you!', cash: 'Cash', transfer: 'Transfer', qris: 'QRIS' },
  id: { no: 'No', date: 'Tanggal', cashier: 'Kasir', subtotal: 'Subtotal', discount: 'Diskon', total: 'TOTAL', change: 'Kembalian', thanks: 'Terima kasih!', cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' },
};
export const receiptLabels = (lang) => LABELS[lang] ?? LABELS.en;

// Thermal printers only know plain ASCII. For them: drop accents (é → e) and everything else
// they cannot print (emoji, symbols) BEFORE the layout, so the price column stays aligned.
export function toPrintable(text) {
  const plain = String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
  return plain || '-';
}

// Text length in characters as people count them (an emoji is one, not two UTF-16 units).
const chars = (text) => Array.from(String(text));
const cut = (text, max) => chars(text).slice(0, Math.max(0, max)).join('');

function pad(left, right, width) {
  const space = width - chars(left).length - chars(right).length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  // Too long: put the right part on its own line.
  return `${left}\n${' '.repeat(Math.max(0, width - chars(right).length))}${right}`;
}

function wrap(text, width) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (!word) continue;
    if (chars(line + ' ' + word).length <= width && line) {
      line = `${line} ${word}`;
    } else if (!line && chars(word).length <= width) {
      line = word;
    } else {
      if (line) out.push(line);
      line = '';
      // A word longer than the paper: split it, never drop the rest.
      let rest = chars(word);
      while (rest.length > width) { out.push(rest.slice(0, width).join('')); rest = rest.slice(width); }
      line = rest.join('');
    }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}

/**
 * Returns [{ text, align: 'left'|'center', bold }]
 * @param {{ store: any, sale: any, items: any[], payments: any[], cashierName?: string | null, lang?: string, ascii?: boolean }} data
 * @param {number} [width]
 * @returns {{ text: string, align: 'left' | 'center', bold: boolean }[]}
 */
export function receiptLines(data, width = 32) {
  const { sale, payments, lang = 'en', ascii = false } = data;
  const L = receiptLabels(lang);
  const clean = (s) => (ascii && s ? toPrintable(s) : s);
  const store = data.store && ascii ? { ...data.store, name: clean(data.store.name), address: clean(data.store.address), phone: clean(data.store.phone), receiptFooter: clean(data.store.receiptFooter) } : data.store;
  const items = ascii ? data.items.map((i) => ({ ...i, productName: clean(i.productName) })) : data.items;
  const cashierName = clean(data.cashierName);
  const currency = store?.currency || 'IDR';
  const money = (n) => formatMoney(n, currency);
  const lines = [];
  const add = (text, opts = {}) => {
    for (const t of String(text).split('\n')) lines.push({ text: t, align: opts.align || 'left', bold: !!opts.bold });
  };
  const divider = () => add('-'.repeat(width));

  for (const t of wrap(store?.name || 'Store', width)) add(t, { align: 'center', bold: true });
  if (store?.address) for (const t of wrap(store.address, width)) add(t, { align: 'center' });
  if (store?.phone) add(store.phone, { align: 'center' });
  divider();
  add(pad(L.no, sale.receiptNumber || `#${sale.id}`, width));
  add(pad(L.date, localDateTime(sale.completedAt || sale.createdAt, store?.tzOffset ?? 420), width));
  if (cashierName) add(pad(L.cashier, cut(cashierName, width - 9), width));
  divider();
  for (const item of items) {
    for (const t of wrap(item.productName, width)) add(t);
    add(pad(`  ${formatQty(item.quantity)} x ${money(item.unitPrice)}`, money(item.subtotal), width));
  }
  divider();
  add(pad(L.subtotal, money(sale.subtotal), width));
  if (sale.discount) add(pad(L.discount, `-${money(sale.discount)}`, width));
  add(pad(L.total, money(sale.total), width), { bold: true });
  // Show the cash handed over (sales.paid) so the change adds up on paper.
  for (const p of payments) add(pad(L[p.method] || p.method, money(p.method === 'cash' && sale.paid ? sale.paid : p.amount), width));
  if (sale.change) add(pad(L.change, money(sale.change), width));
  divider();
  for (const t of wrap(store?.receiptFooter || L.thanks, width)) add(t, { align: 'center' });
  return lines;
}

export function receiptText(lines, width = 32) {
  return lines
    .map((l) => (l.align === 'center' ? ' '.repeat(Math.max(0, Math.floor((width - chars(l.text).length) / 2))) + l.text : l.text))
    .join('\n');
}
