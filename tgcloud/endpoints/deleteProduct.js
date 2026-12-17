import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { int } from '../lib/validate.js';
import { now } from '../lib/util.js';

// Soft delete: old receipts and stock history keep working.
export default endpoint('catalog.write', async (input) => {
  const id = int(input, 'id', { required: true, min: 1 });
  await db.run(sql`UPDATE products SET is_active = 0, updated_at = ${now()} WHERE id = ${id}`);
  return { id };
});
