import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { text, int, num, bool, image } from '../lib/validate.js';
import { getStore } from '../lib/store.js';
import { now } from '../lib/util.js';

// Creates or updates the store profile (owner only).
export default endpoint('store.update', async (input) => {
  const name = text(input, 'name', { required: true, max: 80 });
  // Fields that are left out keep their saved value (an older cached Mini App must not reset
  // the time zone or turn the owner's notifications back on).
  const given = (k) => input[k] !== undefined;
  const address = text(input, 'address', { max: 200 });
  const phone = text(input, 'phone', { max: 30 });
  const tzOffset = int(input, 'tzOffset', { min: -720, max: 840 }) ?? 420;
  const receiptFooter = text(input, 'receiptFooter', { max: 200 });
  const logo = image(input, 'logo');
  // reportHour null = daily summary/backup off.
  const reportHour = input.reportHour === null ? null : int(input, 'reportHour', { min: 0, max: 23 }) ?? 21;
  const lowStockAt = num(input, 'lowStockAt', { min: 0, max: 1e6 }) ?? 5;
  const backupEnabled = bool(input, 'backupEnabled', true) ? 1 : 0;
  const stockEnabled = bool(input, 'stockEnabled', true) ? 1 : 0;
  const keep = (k) => (given(k) ? 0 : 1);
  await db.run(sql`
    INSERT INTO store (id, name, address, phone, currency, tz_offset, logo, receipt_footer, report_hour, low_stock_at, backup_enabled, stock_enabled, created_at)
    VALUES (1, ${name}, ${address}, ${phone}, 'IDR', ${tzOffset}, ${logo}, ${receiptFooter}, ${reportHour}, ${lowStockAt}, ${backupEnabled}, ${stockEnabled}, ${now()})
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name,
      address = CASE WHEN ${keep('address')} = 1 THEN store.address ELSE excluded.address END,
      phone = CASE WHEN ${keep('phone')} = 1 THEN store.phone ELSE excluded.phone END,
      tz_offset = CASE WHEN ${keep('tzOffset')} = 1 THEN store.tz_offset ELSE excluded.tz_offset END,
      receipt_footer = CASE WHEN ${keep('receiptFooter')} = 1 THEN store.receipt_footer ELSE excluded.receipt_footer END,
      report_hour = CASE WHEN ${keep('reportHour')} = 1 THEN store.report_hour ELSE excluded.report_hour END,
      low_stock_at = CASE WHEN ${keep('lowStockAt')} = 1 THEN store.low_stock_at ELSE excluded.low_stock_at END,
      backup_enabled = CASE WHEN ${keep('backupEnabled')} = 1 THEN store.backup_enabled ELSE excluded.backup_enabled END,
      stock_enabled = CASE WHEN ${keep('stockEnabled')} = 1 THEN store.stock_enabled ELSE excluded.stock_enabled END,
      logo = CASE WHEN ${keep('logo')} = 1 THEN store.logo ELSE excluded.logo END`);
  return getStore();
});
