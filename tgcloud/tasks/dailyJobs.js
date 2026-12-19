import { api, kv, InputFile } from 'sdk';
import { getStore, ownerIds } from '../lib/store.js';
import { buildDailyReport, lowStockProducts } from '../lib/report.js';
import { exportBackup, utf8 } from '../lib/backup.js';
import { notifyOwners } from '../lib/notify.js';
import { bt, langOf, lowStockMessage, reportMessage } from '../lib/botText.js';
import { localDate, localDateTime } from '../lib/time.js';
import { now } from '../lib/util.js';
import { BACKUP_KEY, limitWarnings } from '../lib/system.js';
import { db } from 'sdk';
import { sql } from 'sdk/db';

const MAX_BACKUP_BYTES = 45_000_000; // Bot API limit for sendDocument is 50 MB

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
  // At 00:xx today has barely started: report the day that just ended instead.
  const reportDate = store.reportHour === 0 ? localDate(t - 86400, tz) : date;

  // Each job claims its day first (so two cron runs can't both send), and gives the
  // claim back when it failed for a temporary reason, so the next run (10 min later) retries.
  const summaryKey = `daily:summary:${date}`;
  if (await kv.add(summaryKey, 1, { ttl })) {
    try {
      const report = await buildDailyReport(reportDate, tz);
      const low = store.stockEnabled && store.lowStockAt > 0 ? await lowStockProducts(store.lowStockAt, 15) : [];
      // Cloudflare with the analytics secrets: warn at 80% of a free-plan limit (one subrequest).
      const limits = await limitWarnings();
      const { retry } = await notifyOwners((lang) => {
        const parts = [reportMessage(report, store, lang, bt(lang).summary)];
        if (low.length) parts.push(lowStockMessage(low, lang, bt(lang).lowAlert));
        const warn = limits(lang);
        if (warn) parts.push(warn);
        return parts.join('\n\n');
      });
      if (retry) await kv.delete(summaryKey);
    } catch (e) {
      await kv.delete(summaryKey);
      throw e;
    }
    return 'summary';
  }

  const backupKey = `daily:backup:${date}`;
  if (store.backupEnabled && await kv.add(backupKey, 1, { ttl })) {
    try {
      const bytes = utf8(JSON.stringify(await exportBackup()));
      if (bytes.length > MAX_BACKUP_BYTES) {
        // Telegram bots can send files up to 50 MB: tell the owner instead of failing silently.
        await notifyOwners((lang) => bt(lang).backupTooLarge);
        return 'backup too large';
      }
      let delivered = 0;
      let transient = false;
      for (const id of await ownerIds()) {
        try {
          const user = await db.get(sql`SELECT lang FROM users WHERE id = ${id}`);
          await api.sendDocument({
            chat_id: id,
            document: new InputFile(bytes, `pos-backup-${date}.json`, { type: 'application/json' }),
            caption: bt(langOf(user?.lang)).backup,
            disable_notification: true,
          });
          delivered++;
        } catch (e) {
          if (![400, 403].includes(e.code)) transient = true;
          console.warn(`backup to owner ${id} failed: ${e.description ?? e.message}`);
        }
      }
      if (delivered > 0) await kv.set(BACKUP_KEY, { at: t, bytes: bytes.length, delivered }).catch(() => {});
      if (delivered === 0 && transient) await kv.delete(backupKey);
    } catch (e) {
      await kv.delete(backupKey);
      throw e;
    }
    return 'backup';
  }
  return 'done';
}
