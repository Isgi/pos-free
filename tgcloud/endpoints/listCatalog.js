import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { PRODUCT_COLUMNS } from '../lib/catalog.js';

// Categories + active products (with images and stock) for the cashier screen.
// shortcut: returns the whole catalog in one call; add paging if a store has >500 products.
export default endpoint('catalog.read', async () => {
  const categories = await db.all(sql`
    SELECT id, name, sort FROM categories WHERE is_active = 1 ORDER BY sort, name`);
  const products = await db.all(sql`
    SELECT ${PRODUCT_COLUMNS} FROM products WHERE is_active = 1 ORDER BY name`);
  return { categories, products };
});
