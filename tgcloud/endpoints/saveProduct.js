import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { PRODUCT_COLUMNS, parseProduct } from '../lib/catalog.js';
import { num } from '../lib/validate.js';
import { changeStock } from '../lib/stock.js';
import { now } from '../lib/util.js';
import { getStore } from '../lib/store.js';
import { uploadToTelegram } from '../lib/photos.js';

// Creates (no id) or updates a product. Stock is changed only via adjustStock,
// except `initialStock` on create, which is recorded as a purchase movement.
export default endpoint('catalog.write', async (input, { user }) => {
  const p = parseProduct(input);
  // Prefer Telegram's file storage; keep the data URL if the bot can't message this user.
  if (p.image?.startsWith('data:')) p.image = (await uploadToTelegram(p.image, user.id)) ?? p.image;
  if (p.categoryId) {
    const cat = await db.get(sql`SELECT id FROM categories WHERE id = ${p.categoryId} AND is_active = 1`);
    if (!cat) throw fail('INVALID_INPUT', 'Category not found', { field: 'categoryId' });
  }
  const t = now();
  let id = p.id;
  // New products count stock only when the store does (and when asked, default yes).
  const stockOn = (await getStore())?.stockEnabled !== 0;
  const trackNew = stockOn && (p.trackStock ?? true);
  if (id) {
    const res = await db.run(sql`
      UPDATE products SET category_id = ${p.categoryId}, name = ${p.name}, sku = ${p.sku}, barcode = ${p.barcode},
        price = ${p.price}, cost_price = ${p.costPrice}, unit = ${p.unit}, track_stock = coalesce(${p.trackStock === null ? null : p.trackStock ? 1 : 0}, track_stock),
        image = CASE WHEN ${p.keepImage ? 1 : 0} = 1 THEN image ELSE ${p.image} END,
        image_version = CASE WHEN ${p.keepImage ? 1 : 0} = 1 THEN image_version ELSE image_version + 1 END, updated_at = ${t}
      WHERE id = ${id} AND is_active = 1`);
    if (!res.rowsAffected) throw fail('NOT_FOUND', 'Product not found');
  } else {
    const res = await db.run(sql`
      INSERT INTO products (category_id, name, sku, barcode, price, cost_price, unit, image, image_version, track_stock, stock, created_at, updated_at)
      VALUES (${p.categoryId}, ${p.name}, ${p.sku}, ${p.barcode}, ${p.price}, ${p.costPrice}, ${p.unit}, ${p.image}, ${p.image ? 1 : 0},
              ${trackNew ? 1 : 0}, 0, ${t}, ${t})
      RETURNING id`);
    id = res.rows[0].id;
    const initialStock = num(input, 'initialStock', { min: 0, max: 1e7 }) ?? 0;
    if (stockOn && trackNew && initialStock > 0) {
      await changeStock({ productId: id, delta: initialStock, type: 'purchase', userId: user.id, note: 'Initial stock' });
    }
  }
  return db.get(sql`SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ${id}`);
});
