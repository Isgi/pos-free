import { api, kv, InputFile } from 'sdk';
import { getStore, ownerIds } from '../lib/store.js';
import { buildDailyReport, lowStockProducts } from '../lib/report.js';
import { exportBackup, utf8 } from '../lib/backup.js';
import { notifyOwners } from '../lib/notify.js';
import { bt, langOf, lowStockMessage, reportMessage } from '../lib/botText.js';
import { localDate, localDateTime } from '../lib/time.js';
import { now } from '../lib/util.js';
import { db } from 'sdk';
import { sql } from 'sdk/db';

// Runs every 10 minutes (same schedule as reconcilePending). Once the store's
// local time reaches store.report_hour it sends, once per day and one job per run
// (to stay under 50 queries/subrequests on Cloudflare Free):
//   1. the daily summary to the owners, 2. the backup file to the owners.
export default async function () {
  const store = await getStore();
  if (!store || store.reportHour === null || store.reportHour === undefined) return 'off';
  const t = now();
  const tz = store.tzOffset ?? 420;
  const date = localDate(t, tz);
  if (Number(localDateTime(t, tz).slice(11, 13)) < store.reportHour) return 'not yet';
  const ttl = 3 * 86400;

  if (await kv.add(`daily:summary:${date}`, 1, { ttl })) {
    const report = await buildDailyReport(date, tz);
    const low = store.lowStockAt > 0 ? await lowStockProducts(store.lowStockAt, 15) : [];
    await notifyOwners((lang) => {
      const parts = [reportMessage(report, store, lang, bt(lang).summary)];
      if (low.length) parts.push(lowStockMessage(low, lang, bt(lang).lowAlert));
      return parts.join('\n\n');
    });
    return 'summary';
  }

  if (store.backupEnabled && await kv.add(`daily:backup:${date}`, 1, { ttl })) {
    const bytes = utf8(JSON.stringify(await exportBackup()));
    for (const id of await ownerIds()) {
      try {
        const user = await db.get(sql`SELECT lang FROM users WHERE id = ${id}`);
        await api.sendDocument({
          chat_id: id,
          document: new InputFile(bytes, `pos-backup-${date}.json`, { type: 'application/json' }),
          caption: bt(langOf(user?.lang)).backup,
          disable_notification: true,
        });
      } catch (e) {
        console.warn(`backup to owner ${id} failed: ${e.description ?? e.message}`);
      }
    }
    return 'backup';
  }
  return 'done';
}
