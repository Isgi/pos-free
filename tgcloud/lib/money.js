// Money math. Pure (no SDK import) and shared with the Mini App (src/lib/cart.ts),
// so the screen and the server always agree. Amounts are whole rupiah.

export function lineSubtotal(unitPrice, quantity) {
  return Math.round(unitPrice * quantity);
}

export function computeTotals(lines, discount = 0) {
  const subtotal = lines.reduce((sum, l) => sum + lineSubtotal(l.unitPrice, l.quantity), 0);
  const safeDiscount = Math.min(Math.max(0, Math.round(discount || 0)), subtotal);
  return { subtotal, discount: safeDiscount, tax: 0, total: subtotal - safeDiscount };
}

export function changeDue(total, paid) {
  return Math.max(0, paid - total);
}

// "Rp 12.500" without relying on Intl (not guaranteed in every runtime).
export function formatMoney(amount, currency = 'IDR') {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(Math.round(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return currency === 'IDR' ? `${sign}Rp ${digits}` : `${sign}${currency} ${digits}`;
}

export function formatQty(quantity) {
  return Number.isInteger(quantity) ? String(quantity) : String(Math.round(quantity * 1000) / 1000);
}
