// Receipt layout as plain lines. Pure (no SDK import), shared by:
// - the bot message (endpoints/sendReceipt.js), and
// - the BLE printer (src/lib/escpos.ts) in the Mini App.

import { formatMoney, formatQty } from './money.js';
import { localDateTime } from './time.js';

export const PAPER_COLUMNS = { 58: 32, 80: 48 };

const METHOD_LABEL = { cash: 'Cash', transfer: 'Transfer', qris: 'QRIS' };

function pad(left, right, width) {
  const space = width - left.length - right.length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  // Too long: put the right part on its own line.
  return `${left}\n${' '.repeat(Math.max(0, width - right.length))}${right}`;
}

function wrap(text, width) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (!word) continue;
    if ((line + ' ' + word).trim().length > width) {
      if (line) out.push(line);
      line = word.length > width ? word.slice(0, width) : word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}

/**
 * Returns [{ text, align: 'left'|'center', bold }]
 * @param {{ store: any, sale: any, items: any[], payments: any[], cashierName?: string | null }} data
 * @param {number} [width]
 * @returns {{ text: string, align: 'left' | 'center', bold: boolean }[]}
 */
export function receiptLines({ store, sale, items, payments, cashierName }, width = 32) {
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
  add(pad('No', sale.receiptNumber || `#${sale.id}`, width));
  add(pad('Date', localDateTime(sale.completedAt || sale.createdAt, store?.tzOffset ?? 420), width));
  if (cashierName) add(pad('Cashier', cashierName.slice(0, width - 9), width));
  divider();
  for (const item of items) {
    for (const t of wrap(item.productName, width)) add(t);
    add(pad(`  ${formatQty(item.quantity)} x ${money(item.unitPrice)}`, money(item.subtotal), width));
  }
  divider();
  add(pad('Subtotal', money(sale.subtotal), width));
  if (sale.discount) add(pad('Discount', `-${money(sale.discount)}`, width));
  add(pad('TOTAL', money(sale.total), width), { bold: true });
  // Show the cash handed over (sales.paid) so the change adds up on paper.
  for (const p of payments) add(pad(METHOD_LABEL[p.method] || p.method, money(p.method === 'cash' && sale.paid ? sale.paid : p.amount), width));
  if (sale.change) add(pad('Change', money(sale.change), width));
  divider();
  for (const t of wrap(store?.receiptFooter || 'Thank you!', width)) add(t, { align: 'center' });
  return lines;
}

export function receiptText(lines, width = 32) {
  return lines
    .map((l) => (l.align === 'center' ? ' '.repeat(Math.max(0, Math.floor((width - l.text.length) / 2))) + l.text : l.text))
    .join('\n');
}
