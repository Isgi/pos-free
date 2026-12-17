import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { inList } from '../lib/sqlUtil.js';
import { displayable } from '../lib/photos.js';

// Photos for up to 10 products: [{ id, imageVersion, image }]. Each Telegram-stored
// photo costs 2 Bot API calls (Cloudflare Free: 50 subrequests per request).
// The Mini App asks only for photos it doesn't have cached yet.
export default endpoint('catalog.read', async (input) => {
  const ids = input.ids;
  if (!Array.isArray(ids) || ids.length > 10 || !ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
    throw fail('INVALID_INPUT', 'ids must be a list of up to 10 product ids', { field: 'ids' });
  }
  if (ids.length === 0) return [];
  const rows = await db.all(sql`
    SELECT id, image_version AS imageVersion, image FROM products
    WHERE id IN ${inList(ids)} AND image IS NOT NULL`);
  const out = [];
  for (const r of rows) {
    const image = await displayable(r.image);
    if (image) out.push({ ...r, image });
  }
  return out;
});
