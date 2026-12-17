import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { inList } from '../lib/sqlUtil.js';

// Photos for up to 50 products: [{ id, imageVersion, image }].
// The Mini App asks only for photos it doesn't have cached yet.
export default endpoint('catalog.read', async (input) => {
  const ids = input.ids;
  if (!Array.isArray(ids) || ids.length > 50 || !ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
    throw fail('INVALID_INPUT', 'ids must be a list of up to 50 product ids', { field: 'ids' });
  }
  if (ids.length === 0) return [];
  return db.all(sql`
    SELECT id, image_version AS imageVersion, image FROM products
    WHERE id IN ${inList(ids)} AND image IS NOT NULL`);
});
