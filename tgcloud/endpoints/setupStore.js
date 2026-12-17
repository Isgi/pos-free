import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { text, int, num, bool, image } from '../lib/validate.js';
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
  // Notifications (owner's Telegram chat). reportHour null = no daily summary/backup.
  const reportHour = input.reportHour === null ? null : int(input, 'reportHour', { min: 0, max: 23 }) ?? 21;
  const lowStockAt = num(input, 'lowStockAt', { min: 0, max: 1e6 }) ?? 5;
  const backupEnabled = bool(input, 'backupEnabled', true) ? 1 : 0;
  const keepLogo = input.logo === undefined;
  await db.run(sql`
    INSERT INTO store (id, name, address, phone, currency, tz_offset, logo, receipt_footer, report_hour, low_stock_at, backup_enabled, created_at)
    VALUES (1, ${name}, ${address}, ${phone}, 'IDR', ${tzOffset}, ${logo}, ${receiptFooter}, ${reportHour}, ${lowStockAt}, ${backupEnabled}, ${now()})
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name, address = excluded.address, phone = excluded.phone,
      tz_offset = excluded.tz_offset, receipt_footer = excluded.receipt_footer,
      report_hour = excluded.report_hour, low_stock_at = excluded.low_stock_at, backup_enabled = excluded.backup_enabled,
      logo = CASE WHEN ${keepLogo ? 1 : 0} = 1 THEN store.logo ELSE excluded.logo END`);
  return getStore();
});
