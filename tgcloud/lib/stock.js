import { db } from 'sdk';
import { sql } from 'sdk/db';
import { now } from './util.js';

// Changes a product's stock by `delta` and records the movement.
// The UPDATE is one statement, so concurrent sales can't push stock below zero.
// Returns the new stock, or null when there is not enough stock.
export async function changeStock({ productId, delta, type, referenceType = null, referenceId = null, userId = null, note = null, allowNegative = false }) {
  const res = allowNegative || delta >= 0
    ? await db.run(sql`UPDATE products SET stock = round(stock + ${delta}, 3), updated_at = ${now()} WHERE id = ${productId} RETURNING stock`)
    : await db.run(sql`UPDATE products SET stock = round(stock + ${delta}, 3), updated_at = ${now()} WHERE id = ${productId} AND stock >= ${-delta} RETURNING stock`);
  if (!res.rowsAffected) return null;
  await db.run(sql`
    INSERT INTO stock_movements (product_id, type, quantity, reference_type, reference_id, user_id, note, created_at)
    VALUES (${productId}, ${type}, ${delta}, ${referenceType}, ${referenceId}, ${userId}, ${note}, ${now()})`);
  return res.rows[0].stock;
}
