import { db, kv } from 'sdk';
import { sql } from 'sdk/db';
import { joinSql, inList, chunkRows } from './sqlUtil.js';
import { fail } from './auth.js';
import { computeTotals, changeDue, lineSubtotal } from './money.js';
import { localDate } from './time.js';
import { text, int, num, oneOf } from './validate.js';
import { getStore } from './store.js';
import { now } from './util.js';

export const PAYMENT_METHODS = ['cash', 'transfer', 'qris'];
export const MAX_LINES = 25;
const PENDING_TIMEOUT = 600; // seconds before reconcilePending rolls a sale back

const SALE_COLUMNS = sql`
  id, client_key AS clientKey, receipt_number AS receiptNumber, cashier_id AS cashierId,
  subtotal, discount, tax, total, paid, change_due AS change, status, note,
  created_at AS createdAt, completed_at AS completedAt`;

export async function getSaleDetail(saleId) {
  const sale = await db.get(sql`SELECT ${SALE_COLUMNS} FROM sales WHERE id = ${saleId}`);
  if (!sale) return null;
  const items = await db.all(sql`
    SELECT id, product_id AS productId, product_name AS productName, quantity, unit_price AS unitPrice, subtotal
    FROM sale_items WHERE sale_id = ${saleId} ORDER BY id`);
  const payments = await db.all(sql`
    SELECT method, amount, reference_number AS referenceNumber FROM payments WHERE sale_id = ${saleId} ORDER BY id`);
  const cashier = await db.get(sql`SELECT name FROM users WHERE id = ${sale.cashierId}`);
  return { ...sale, items, payments, cashierName: cashier?.name ?? null };
}

function parseCheckout(input) {
  const clientKey = text(input, 'clientKey', { required: true, max: 64 });
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientKey)) throw fail('INVALID_INPUT', 'clientKey is invalid', { field: 'clientKey' });
  if (!Array.isArray(input.items) || input.items.length === 0) throw fail('EMPTY_CART', 'The cart is empty');
  if (input.items.length > 100) throw fail('INVALID_INPUT', 'Too many items', { field: 'items' });
  const merged = new Map();
  for (const raw of input.items) {
    const productId = int(raw, 'productId', { required: true, min: 1 });
    const quantity = num(raw, 'quantity', { required: true, min: 0.001, max: 100000 });
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }
  // Each tracked product costs one query; Cloudflare D1 Free allows 50 per request.
  if (merged.size > MAX_LINES) throw fail('TOO_MANY_LINES', `At most ${MAX_LINES} different products per sale`, { max: MAX_LINES });
  const payment = input.payment ?? {};
  return {
    clientKey,
    items: [...merged].map(([productId, quantity]) => ({ productId, quantity })),
    discount: int(input, 'discount', { min: 0 }) ?? 0,
    method: oneOf(payment, 'method', PAYMENT_METHODS),
    paid: int(payment, 'amount', { min: 0 }),
    reference: text(payment, 'reference', { max: 64 }),
    note: text(input, 'note', { max: 200 }),
  };
}

// Records a sale. There is no documented multi-statement transaction on this
// platform, so the sale is written as `pending` first; any failure (or a crash,
// via tasks/reconcilePending.js) rolls the stock back and marks it `failed`.
// `clientKey` makes a retried request return the same sale instead of a duplicate.
export async function checkout(input, userId) {
  const order = parseCheckout(input);

  const existing = await db.get(sql`SELECT id, status FROM sales WHERE client_key = ${order.clientKey}`);
  if (existing) return existingResult(existing);

  // Prices always come from the database, never from the Mini App (one query for all lines).
  const rows = await db.all(sql`
    SELECT id, name, price, track_stock AS trackStock, stock, is_active AS isActive
    FROM products WHERE id IN ${inList(order.items.map((i) => i.productId))}`);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const lines = [];
  for (const item of order.items) {
    const p = byId.get(item.productId);
    if (!p || !p.isActive) throw fail('PRODUCT_UNAVAILABLE', 'A product in the cart is no longer available', { productId: item.productId });
    if (p.trackStock && p.stock < item.quantity) {
      throw fail('OUT_OF_STOCK', `Not enough stock for ${p.name}`, { productId: p.id, available: p.stock });
    }
    lines.push({ product: p, quantity: item.quantity, unitPrice: p.price });
  }

  const totals = computeTotals(lines, order.discount);
  let paid = order.paid ?? totals.total;
  if (order.method === 'cash') {
    if (paid < totals.total) throw fail('UNDERPAID', 'The cash received is less than the total', { total: totals.total });
  } else {
    paid = totals.total; // transfer / QRIS: the exact amount is paid
  }

  const created = now();
  const inserted = await db.run(sql`
    INSERT INTO sales (client_key, cashier_id, subtotal, discount, tax, total, paid, change_due, status, note, created_at)
    VALUES (${order.clientKey}, ${userId}, ${totals.subtotal}, ${totals.discount}, ${totals.tax}, ${totals.total},
            ${paid}, ${changeDue(totals.total, paid)}, 'pending', ${order.note}, ${created})
    ON CONFLICT (client_key) DO NOTHING
    RETURNING id`);
  if (!inserted.rows.length) {
    // The same request arrived twice at the same moment.
    return existingResult(await db.get(sql`SELECT id, status FROM sales WHERE client_key = ${order.clientKey}`));
  }
  const saleId = inserted.rows[0].id;

  try {
    for (const part of chunkRows(lines, 6)) {
      await db.run(sql`
        INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit_price, subtotal)
        VALUES ${joinSql(part.map((l) => sql`(${saleId}, ${l.product.id}, ${l.product.name}, ${l.quantity}, ${l.unitPrice}, ${lineSubtotal(l.unitPrice, l.quantity)})`))}`);
    }
    // One conditional UPDATE per tracked line keeps stock from going below zero under concurrent sales.
    const taken = [];
    for (const l of lines) {
      if (!l.product.trackStock) continue;
      const res = await db.run(sql`
        UPDATE products SET stock = stock - ${l.quantity}, updated_at = ${created}
        WHERE id = ${l.product.id} AND stock >= ${l.quantity} RETURNING id`);
      if (!res.rowsAffected) {
        await recordSaleMovements(saleId, userId, taken, created); // so rollback can give these back
        throw fail('OUT_OF_STOCK', `Not enough stock for ${l.product.name}`, { productId: l.product.id });
      }
      taken.push(l);
    }
    await recordSaleMovements(saleId, userId, taken, created);
    await db.run(sql`
      INSERT INTO payments (sale_id, method, amount, reference_number, created_at)
      VALUES (${saleId}, ${order.method}, ${totals.total}, ${order.reference}, ${created})`); // amount applied to the sale; cash handed over is sales.paid

    const receiptNumber = await nextReceiptNumber(created);
    const done = await db.run(sql`
      UPDATE sales SET status = 'completed', receipt_number = ${receiptNumber}, completed_at = ${now()}
      WHERE id = ${saleId} AND status = 'pending'`);
    if (!done.rowsAffected) throw fail('SALE_FAILED', 'The sale took too long and was cancelled. Please try again.');
  } catch (e) {
    await rollbackSale(saleId, userId);
    throw e;
  }
  return getSaleDetail(saleId);
}

async function recordSaleMovements(saleId, userId, lines, created) {
  for (const part of chunkRows(lines, 7)) {
    await db.run(sql`
      INSERT INTO stock_movements (product_id, type, quantity, reference_type, reference_id, user_id, created_at)
      VALUES ${joinSql(part.map((l) => sql`(${l.product.id}, 'sale', ${-l.quantity}, 'sale', ${saleId}, ${userId}, ${created})`))}`);
  }
}

async function existingResult(existing) {
  if (existing.status === 'completed') return getSaleDetail(existing.id);
  if (existing.status === 'pending') throw fail('IN_PROGRESS', 'This sale is still being saved. Please wait a moment.');
  throw fail('SALE_FAILED', 'This sale was cancelled. Please start the payment again.');
}

// Receipt numbers restart every local day: 20261217-0001, 20261217-0002, …
async function nextReceiptNumber(unix) {
  const store = await getStore();
  const day = localDate(unix, store?.tzOffset ?? 420).replaceAll('-', '');
  const n = await kv.incr(`rcpt:${day}`, 1, { ttl: 3 * 86400 });
  return `${day}-${String(n).padStart(4, '0')}`;
}

// Gives stock back for a pending sale and marks it failed. Safe to call twice:
// only the call that flips pending → failed does the rollback. Three queries in
// total, whatever the number of lines (Cloudflare D1 Free: 50 queries per request).
export async function rollbackSale(saleId, userId = null) {
  const claimed = await db.run(sql`UPDATE sales SET status = 'failed' WHERE id = ${saleId} AND status = 'pending'`);
  if (!claimed.rowsAffected) return false;
  const taken = sql`SELECT product_id, quantity FROM stock_movements WHERE reference_type = 'sale' AND reference_id = ${saleId} AND type = 'sale'`;
  await db.run(sql`
    UPDATE products SET updated_at = ${now()},
      stock = stock - (SELECT sum(t.quantity) FROM (${taken}) t WHERE t.product_id = products.id)
    WHERE id IN (SELECT product_id FROM (${taken}))`);
  // The matching "return" movements keep the stock history explainable.
  await db.run(sql`
    INSERT INTO stock_movements (product_id, type, quantity, reference_type, reference_id, user_id, note, created_at)
    SELECT product_id, 'return', -quantity, 'sale', ${saleId}, ${userId}, 'Checkout cancelled', ${now()} FROM (${taken})`);
  return true;
}

export async function rollbackStalePending(limit = 10) {
  const stale = await db.all(sql`
    SELECT id FROM sales WHERE status = 'pending' AND created_at < ${now() - PENDING_TIMEOUT} ORDER BY id LIMIT ${limit}`);
  let count = 0;
  for (const s of stale) if (await rollbackSale(s.id)) count++;
  return count;
}
