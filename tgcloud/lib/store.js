import { db, kv } from 'sdk';
import { sql } from 'sdk/db';
import { now } from './util.js';
import { getMember } from './auth.js';

export async function getStore() {
  return db.get(sql`
    SELECT id, name, address, phone, currency, tz_offset AS tzOffset, logo,
           receipt_footer AS receiptFooter, report_hour AS reportHour, low_stock_at AS lowStockAt,
           backup_enabled AS backupEnabled, stock_enabled AS stockEnabled, created_at AS createdAt
    FROM store WHERE id = 1`);
}

// The first person to open the Mini App becomes the owner. kv.add is atomic, so
// two people opening at the same moment can't both win.
export async function claimOwnerIfFree(userId) {
  const won = await kv.add('store:owner', userId);
  const owner = won ? userId : await kv.get('store:owner', { consistent: true });
  if (owner !== userId) return null;
  await db.run(sql`
    INSERT INTO members (user_id, role, status, created_at)
    VALUES (${userId}, 'owner', 'active', ${now()})
    ON CONFLICT (user_id) DO NOTHING`);
  return getMember(userId);
}

// Active owners: who gets notifications, summaries and backups.
export async function ownerIds() {
  return (await db.all(sql`SELECT user_id AS id FROM members WHERE role = 'owner' AND status = 'active'`)).map((r) => r.id);
}

let botUsername = null;
// Tests start every case without the cached bot name.
export function clearBotUsername() { botUsername = null; }
export async function getBotUsername(api) {
  if (!botUsername) botUsername = (await api.getMe()).username;
  return botUsername;
}
