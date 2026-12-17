import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { int, num, oneOf, text } from '../lib/validate.js';
import { changeStock } from '../lib/stock.js';
import { getStore } from '../lib/store.js';

// mode "add"    → goods received (purchase, +quantity)
// mode "remove" → damaged/lost/used (adjustment, -quantity)
// mode "set"    → stock count: set stock to exactly `quantity`
export default endpoint('stock.adjust', async (input, { user }) => {
  const productId = int(input, 'productId', { required: true, min: 1 });
  const mode = oneOf(input, 'mode', ['add', 'remove', 'set']);
  const quantity = num(input, 'quantity', { required: true, min: 0, max: 1e7 });
  const note = text(input, 'note', { max: 200 });
  if ((await getStore())?.stockEnabled === 0) throw fail('STOCK_OFF', 'Stock counting is switched off for this store');
  const product = await db.get(sql`SELECT stock, track_stock AS trackStock FROM products WHERE id = ${productId} AND is_active = 1`);
  if (!product) throw fail('NOT_FOUND', 'Product not found');

  const raw = mode === 'add' ? quantity : mode === 'remove' ? -quantity : quantity - product.stock;
  const delta = Math.round(raw * 1000) / 1000;
  if (delta === 0) return { productId, stock: product.stock };
  const type = mode === 'add' ? 'purchase' : 'adjustment';
  const stock = await changeStock({ productId, delta, type, userId: user.id, note });
  if (stock === null) throw fail('OUT_OF_STOCK', 'Stock cannot go below zero', { available: product.stock });
  return { productId, stock };
});
