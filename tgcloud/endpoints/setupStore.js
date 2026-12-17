import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { text, int, image } from '../lib/validate.js';
import { getStore } from '../lib/store.js';
import { now } from '../lib/util.js';

// Creates or updates the store profile (owner only).
export default endpoint('store.update', async (input) => {
  const name = text(input, 'name', { required: true, max: 80 });
  const address = text(input, 'address', { max: 200 });
  const phone = text(input, 'phone', { max: 30 });
  const tzOffset = int(input, 'tzOffset', { min: -720, max: 840 }) ?? 420;
  const receiptFooter = text(input, 'receiptFooter', { max: 200 });
  const logo = image(input, 'logo');
  const keepLogo = input.logo === undefined;
  await db.run(sql`
    INSERT INTO store (id, name, address, phone, currency, tz_offset, logo, receipt_footer, created_at)
    VALUES (1, ${name}, ${address}, ${phone}, 'IDR', ${tzOffset}, ${logo}, ${receiptFooter}, ${now()})
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name, address = excluded.address, phone = excluded.phone,
      tz_offset = excluded.tz_offset, receipt_footer = excluded.receipt_footer,
      logo = CASE WHEN ${keepLogo ? 1 : 0} = 1 THEN store.logo ELSE excluded.logo END`);
  return getStore();
});
