import * as sdk from 'sdk';
import { api, db, kv } from 'sdk';
import { sql } from 'sdk/db';
import { getStore } from './store.js';
import { bt, esc } from './botText.js';
import { localDateTime } from './time.js';
import { now } from './util.js';

// /sistem: health and usage of the app's environment (server, database, storage, jobs).
// Store data (sales, stock) is in botCommands.js; nothing here reads sales amounts.

// Present only on Cloudflare (cloudflare/sdk/index.js); a namespace import keeps
// Telegram Serverless, whose sdk has no `platform`, from failing to load.
const platform = sdk.platform ?? null;

export const CRON_KEY = (name) => `health:cron:${name}`;
export const BACKUP_KEY = 'health:backup';

// Background tasks call this so /sistem can tell whether the schedule runs.
export async function heartbeat(name) {
  await kv.set(CRON_KEY(name), now()).catch(() => {});
}

const OK = '✅', WARN = '⚠️', BAD = '❌', OFF = '➖';

export function formatBytes(n) {
  if (n === null || n === undefined) return '?';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
const pct = (used, limit) => (used !== null && used !== undefined && limit ? ` (${Math.max(used / limit * 100, 0).toFixed(used / limit < 0.01 ? 2 : 0)}% / ${formatBytes(limit)})` : '');

async function timed(fn) {
  const start = Date.now();
  try {
    const value = await fn();
    return { ok: true, ms: Date.now() - start, value };
  } catch (e) {
    return { ok: false, ms: Date.now() - start, error: e.description ?? e.message ?? String(e) };
  }
}

function ago(seconds, t) {
  if (seconds < 90) return t.agoMin(1);
  if (seconds < 5400) return t.agoMin(Math.round(seconds / 60));
  if (seconds < 172800) return t.agoHour(Math.round(seconds / 3600));
  return t.agoDay(Math.round(seconds / 86400));
}

export function systemKeyboard(lang) {
  const t = bt(lang);
  return { inline_keyboard: [[{ text: t.sysHealthBtn, callback_data: 'sys:health' }, { text: t.sysUsageBtn, callback_data: 'sys:usage' }]] };
}

const platformName = () => (platform?.name === 'cloudflare' ? 'Cloudflare Workers + D1' : 'Telegram Serverless');

// Free-plan meters: [label, used, limit, format]. Only Cloudflare, only with the analytics secrets.
function meters(u, t) {
  const L = platform.limits;
  // No Intl: not guaranteed in every runtime (same reason as formatMoney).
  const n = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, t.thousands);
  return [
    [t.limRequests, u.requests, L.requestsPerDay, n],
    [t.limCpu, u.cpuP99Ms, L.cpuMsPerRequest, (v) => `${v.toFixed(1)} ms`],
    [t.limRowsRead, u.rowsRead, L.d1RowsReadPerDay, n],
    [t.limRowsWritten, u.rowsWritten, L.d1RowsWrittenPerDay, n],
    [t.limR2A, u.r2ClassA, L.r2ClassAPerMonth, n],
    [t.limR2B, u.r2ClassB, L.r2ClassBPerMonth, n],
  ].filter(([, used]) => used !== null && used !== undefined);
}
const markFor = (ratio) => (ratio >= 1 ? BAD : ratio >= 0.8 ? WARN : OK);

// The usage numbers, or null when this platform/setup can't provide them.
async function accountUsage() {
  if (!platform?.usage) return null;
  return platform.usage().catch((e) => ({ error: e.message }));
}

// For the daily summary: (lang) => warning text when a free-plan meter is at 80% or more, else ''.
// Fetches the usage once.
export async function limitWarnings() {
  const u = await accountUsage();
  return (lang) => {
    if (!u || u.error) return '';
    const t = bt(lang);
    const high = meters(u, t).filter(([, used, limit]) => used / limit >= 0.8);
    if (!high.length) return '';
    return [`<b>${t.limAlert}</b>`, ...high.map(([label, used, limit, f]) => `${markFor(used / limit)} ${label}: ${f(used)} / ${f(limit)}`), t.limAlertHint].join('\n');
  };
}

export async function healthReport(lang) {
  const t = bt(lang);
  const time = now();
  const lines = [`<b>${t.sysHealth}</b>`, `${t.sysPlatform}: ${platformName()}`, ''];
  // Details can be error texts from Telegram/Cloudflare: escape them for parse_mode HTML.
  const row = (mark, label, detail) => lines.push(`${mark} ${label}${detail ? `: ${esc(detail)}` : ''}`);

  const database = await timed(() => db.get(sql`SELECT COUNT(*) AS n FROM store`));
  row(database.ok ? OK : BAD, t.sysDatabase, database.ok ? `${database.ms} ms` : database.error);
  const store = database.ok ? await getStore().catch(() => null) : null;
  if (database.ok && !store) row(WARN, t.sysStore, t.sysStoreMissing);

  const bot = await timed(() => api.getMe());
  row(bot.ok ? OK : BAD, t.sysBotApi, bot.ok ? `@${bot.value.username} · ${bot.ms} ms` : bot.error);

  if (platform?.hasWebhook) {
    const hook = await timed(() => api.getWebhookInfo());
    if (!hook.ok) row(BAD, t.sysWebhook, hook.error);
    else if (!hook.value.url) row(BAD, t.sysWebhook, t.sysWebhookMissing);
    else if (hook.value.last_error_date && time - hook.value.last_error_date < 3600) row(WARN, t.sysWebhook, hook.value.last_error_message ?? '?');
    else row(hook.value.pending_update_count > 20 ? WARN : OK, t.sysWebhook, t.sysWebhookPending(hook.value.pending_update_count ?? 0));
  }

  if (platform?.hasBucket?.()) {
    const r2 = await timed(() => platform.bucketPing());
    row(r2.ok ? OK : BAD, t.sysR2, r2.ok ? `${r2.ms} ms` : r2.error);
  }
  if (database.ok) {
    const tgPhoto = await db.get(sql`SELECT image FROM products WHERE image LIKE 'tg:%' LIMIT 1`).catch(() => null);
    if (tgPhoto) {
      const file = await timed(() => api.getFile({ file_id: tgPhoto.image.slice(3) }));
      row(file.ok ? OK : BAD, t.sysTgFiles, file.ok ? `${file.ms} ms` : file.error);
    } else row(OFF, t.sysTgFiles, t.sysNotUsed);
  }

  const cron = await kv.get(CRON_KEY('reconcilePending')).catch(() => null);
  if (!cron) row(WARN, t.sysJobs, t.sysNever);
  else row(time - cron < 1500 ? OK : WARN, t.sysJobs, t.sysLastRun(ago(time - cron, t)));

  if (database.ok) {
    const stuck = await db.get(sql`SELECT COUNT(*) AS n FROM sales WHERE status = 'pending' AND created_at < ${time - 900}`).catch(() => null);
    if (stuck) row(stuck.n ? WARN : OK, t.sysPending, String(stuck.n));
  }

  if (store && !store.backupEnabled) row(OFF, t.sysBackup, t.sysOff);
  else if (store) {
    const last = await kv.get(BACKUP_KEY).catch(() => null);
    if (!last) row(WARN, t.sysBackup, t.sysNever);
    else row(time - last.at < 26 * 3600 ? OK : WARN, t.sysBackup, `${localDateTime(last.at, store.tzOffset ?? 420)} · ${formatBytes(last.bytes)}`);
  }

  const u = await accountUsage();
  if (u?.error) row(WARN, t.limTitle, u.error);
  else if (u) {
    const worst = meters(u, t).sort((a, b) => b[1] / b[2] - a[1] / a[2])[0];
    if (worst) row(markFor(worst[1] / worst[2]), t.limTitle, `${worst[0]} ${Math.round(worst[1] / worst[2] * 100)}%`);
  } else if (platform?.usage) row(OFF, t.limTitle, t.limNoToken);

  lines.push('', t.sysCheckedAt(localDateTime(time, store?.tzOffset ?? 420)));
  return { text: lines.join('\n'), parse_mode: 'HTML', reply_markup: systemKeyboard(lang) };
}

async function databaseBytes() {
  if (platform?.dbBytes) return platform.dbBytes().catch(() => null);
  try {
    const count = await db.get(sql`PRAGMA page_count`);
    const size = await db.get(sql`PRAGMA page_size`);
    return Number(Object.values(count)[0]) * Number(Object.values(size)[0]) || null;
  } catch {
    return null; // not allowed on this platform
  }
}

export async function usageReport(lang) {
  const t = bt(lang);
  const store = await getStore().catch(() => null);
  const lines = [`<b>${t.sysUsage}</b>`, `${t.sysPlatform}: ${platformName()}`, ''];

  const bytes = await databaseBytes();
  lines.push(`<b>${t.sysDatabase}</b>`, `• ${t.sysSize}: ${formatBytes(bytes)}${pct(bytes, platform?.limits?.d1BytesPerDatabase)}`);
  const rows = await db.get(sql`SELECT
      (SELECT COUNT(*) FROM products) AS products,
      (SELECT COUNT(*) FROM categories) AS categories,
      (SELECT COUNT(*) FROM sales) AS sales,
      (SELECT COUNT(*) FROM sale_items) AS saleItems,
      (SELECT COUNT(*) FROM stock_movements) AS movements,
      (SELECT COUNT(*) FROM members) AS members`);
  lines.push(`• ${t.sysRows}: ${t.sysRowList(rows)}`, '');

  const photos = await db.get(sql`SELECT
      SUM(CASE WHEN image LIKE 'data:%' THEN 1 ELSE 0 END) AS inDb,
      SUM(CASE WHEN image LIKE 'data:%' THEN LENGTH(image) ELSE 0 END) AS inDbBytes,
      SUM(CASE WHEN image LIKE 'tg:%' THEN 1 ELSE 0 END) AS onTelegram,
      SUM(CASE WHEN image LIKE '/img/%' THEN 1 ELSE 0 END) AS onR2
    FROM products`);
  lines.push(`<b>${t.sysPhotos}</b>`,
    `• ${t.sysPhotosDb}: ${photos?.inDb ?? 0} (${formatBytes(photos?.inDbBytes ?? 0)})`,
    `• ${t.sysTgFiles}: ${photos?.onTelegram ?? 0}`);
  if (platform?.hasBucket?.()) {
    const r2 = await platform.bucketUsage().catch(() => null);
    lines.push(`• ${t.sysR2}: ${photos?.onR2 ?? 0} · ${r2 ? `${r2.objects}${r2.more ? '+' : ''} ${t.sysFiles}, ${formatBytes(r2.bytes)}${pct(r2.bytes, platform.limits.r2Bytes)}` : '?'}`);
  } else if (platform) lines.push(`• ${t.sysR2}: ${t.sysNotConnected}`);
  lines.push('');

  const last = await kv.get(BACKUP_KEY).catch(() => null);
  lines.push(`<b>${t.sysBackup}</b>`);
  if (!store?.backupEnabled) lines.push(`• ${t.sysOff}`);
  if (last) lines.push(`• ${t.sysLastBackup}: ${localDateTime(last.at, store?.tzOffset ?? 420)} · ${formatBytes(last.bytes)}${pct(last.bytes, 50_000_000)}`);
  else lines.push(`• ${t.sysLastBackup}: ${t.sysNever}`);

  if (platform?.usage) {
    const u = await accountUsage();
    lines.push('', `<b>${t.limTitle}</b> ${t.limScope}`);
    if (!u) lines.push(t.limNoToken);
    else if (u.error && !meters(u, t).length) lines.push(`${WARN} ${esc(u.error)}`);
    else {
      for (const [label, used, limit, f] of meters(u, t)) lines.push(`${markFor(used / limit)} ${label}: ${f(used)} / ${f(limit)}`);
      if (u.errors) lines.push(`• ${t.limErrors}: ${u.errors}`);
    }
  }
  return { text: lines.join('\n'), parse_mode: 'HTML', reply_markup: systemKeyboard(lang) };
}
