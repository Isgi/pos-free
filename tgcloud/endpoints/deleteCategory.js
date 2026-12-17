import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { int } from '../lib/validate.js';

// Hides the category. Its products stay, shown as "No category".
export default endpoint('catalog.write', async (input) => {
  const id = int(input, 'id', { required: true, min: 1 });
  await db.run(sql`UPDATE categories SET is_active = 0 WHERE id = ${id}`);
  await db.run(sql`UPDATE products SET category_id = NULL WHERE category_id = ${id}`);
  return { id };
});
