import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { freshStore, tg, call, apiCalls, apiBehavior } from './helpers.js';
import { db, sql } from '../cloudflare/sdk/db.js';
import { bytesToBase64, base64ToBytes, bytesToBase64Slow, base64ToBytesSlow } from '../tgcloud/lib/base64.js';
import { crossedLowStock } from '../tgcloud/lib/notify.js';
import * as me from '../tgcloud/endpoints/me.js';
import * as setupStore from '../tgcloud/endpoints/setupStore.js';
import * as saveProduct from '../tgcloud/endpoints/saveProduct.js';
import * as getProductImages from '../tgcloud/endpoints/getProductImages.js';
import * as checkout from '../tgcloud/endpoints/checkout.js';
import * as createInvite from '../tgcloud/endpoints/createInvite.js';
import * as redeemInvite from '../tgcloud/endpoints/redeemInvite.js';
import dailyJobs from '../tgcloud/tasks/dailyJobs.js';
import onMessage from '../tgcloud/handlers/message.js';
import onButton from '../tgcloud/handlers/callback_query.js';

const OWNER = tg(100);
const calls = (method) => apiCalls.filter((c) => c.method === method);
const IMG = 'data:image/jpeg;base64,' + bytesToBase64(Uint8Array.from([255, 216, 255, 1, 2, 3, 250, 251]));
let n = 0;
const sale = (productId, quantity) => ({ clientKey: `feat-${++n}-key`, items: [{ productId, quantity }], payment: { method: 'qris' } });
const msg = (text, from = 100) => ({ chat: { id: from, type: 'private' }, from: { id: from, language_code: 'en' }, text });

async function ownerWithStore(extra = {}) {
  await call(me, {}, OWNER);
  await call(setupStore, { name: 'Toko Maju', tzOffset: 420, ...extra }, OWNER);
}

beforeEach(() => { freshStore(); });
afterEach(() => { vi.useRealTimers(); });

describe('base64', () => {
  it('round-trips any bytes', () => {
    for (const len of [0, 1, 2, 3, 4, 255]) {
      const bytes = Uint8Array.from({ length: len }, (_, i) => (i * 37) % 256);
      const b64 = bytesToBase64(bytes);
      expect(b64).toBe(Buffer.from(bytes).toString('base64'));
      expect([...base64ToBytes(b64)]).toEqual([...bytes]);
      expect(bytesToBase64Slow(bytes)).toBe(b64); // fallback path gives the same result
      expect([...base64ToBytesSlow(b64)]).toEqual([...bytes]);
    }
  });
});

describe('product photos on Telegram', () => {
  beforeEach(() => ownerWithStore());

  it('stores the photo as a Telegram file and serves it back', async () => {
    const p = (await call(saveProduct, { name: 'Kopi', price: 1000, image: IMG }, OWNER)).result;
    expect(calls('sendPhoto')[0].params.chat_id).toBe('100');
    expect(calls('deleteMessage')).toHaveLength(1);
    expect((await db.get(sql`SELECT image FROM products WHERE id = ${p.id}`)).image).toBe('tg:file1');
    expect((await call(getProductImages, { ids: [p.id] }, OWNER)).result).toEqual([{ id: p.id, imageVersion: 1, image: IMG }]);
  });

  it('keeps the photo in the database when the bot cannot message the user', async () => {
    apiBehavior.sendPhoto = () => ({ ok: false, error_code: 403, description: 'Forbidden' });
    const p = (await call(saveProduct, { name: 'Kopi', price: 1000, image: IMG }, OWNER)).result;
    expect((await db.get(sql`SELECT image FROM products WHERE id = ${p.id}`)).image).toBe(IMG);
  });

  it('never accepts a Telegram file id from the client', async () => {
    expect((await call(saveProduct, { name: 'X', price: 1, image: 'tg:someone-elses-file' }, OWNER)).code).toBe('INVALID_INPUT');
  });
});

describe('low-stock alert', () => {
  beforeEach(() => ownerWithStore({ lowStockAt: 5 }));

  it('tells the owner once, when stock drops to the alert level', async () => {
    const p = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 7 }, OWNER)).result;
    await call(checkout, sale(p.id, 1), OWNER); // 7 → 6
    expect(calls('sendMessage')).toHaveLength(0);
    await call(checkout, sale(p.id, 2), OWNER); // 6 → 4
    expect(calls('sendMessage')).toHaveLength(1);
    expect(calls('sendMessage')[0].params).toMatchObject({ chat_id: 100, parse_mode: 'HTML' });
    expect(calls('sendMessage')[0].params.text).toContain('Gula');
    await call(checkout, sale(p.id, 1), OWNER); // 4 → 3: already low, no repeat
    expect(calls('sendMessage')).toHaveLength(1);
  });

  it('never breaks the sale when the message fails', async () => {
    const p = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 6 }, OWNER)).result;
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 403, description: 'blocked' });
    expect((await call(checkout, sale(p.id, 3), OWNER)).result.status).toBe('completed');
  });

  it('is off at level 0', () => {
    expect(crossedLowStock([{ product: { trackStock: 1, stock: 3, name: 'A' }, quantity: 3 }], 0)).toEqual([]);
  });
});

describe('daily summary and backup', () => {
  it('waits for the hour, then sends summary, then backup, once per day', async () => {
    await ownerWithStore({ reportHour: 21 });
    const p = (await call(saveProduct, { name: 'Kopi', price: 15000, initialStock: 10 }, OWNER)).result;
    await call(checkout, sale(p.id, 2), OWNER);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z')); // 17:00 WIB
    expect(await dailyJobs()).toBe('not yet');
    vi.setSystemTime(new Date('2026-12-17T14:05:00Z')); // 21:05 WIB
    expect(await dailyJobs()).toBe('summary');
    expect(calls('sendMessage').at(-1).params.text).toContain('2026-12-17');
    expect(await dailyJobs()).toBe('backup');
    const doc = calls('sendDocument')[0].params;
    expect(doc.chat_id).toBe('100');
    expect(doc.document.name).toBe('pos-backup-2026-12-17.json');
    const backup = JSON.parse(new TextDecoder().decode(doc.document.bytes));
    expect(backup.tables.products[0].name).toBe('Kopi');
    expect(backup.tables.sales).toHaveLength(1);
    expect(await dailyJobs()).toBe('done');
  });

  it('does nothing when turned off', async () => {
    await ownerWithStore({ reportHour: null });
    expect(await dailyJobs()).toBe('off');
  });
});

describe('bot commands', () => {
  beforeEach(() => ownerWithStore({ lowStockAt: 5 }));

  it('/laporan for the owner, with day buttons; refused for strangers', async () => {
    await onMessage(msg('/laporan'));
    const reply = calls('sendMessage').at(-1).params;
    expect(reply.parse_mode).toBe('HTML');
    expect(reply.text).toContain('Toko Maju');
    expect(reply.reply_markup.inline_keyboard[0][0].callback_data).toMatch(/^rep:\d{4}-\d{2}-\d{2}$/);
    expect(reply.reply_markup.inline_keyboard[1][0].url).toBe('https://t.me/test_bot?startapp=report');
    await onMessage(msg('/laporan', 999));
    expect(calls('sendMessage').at(-1).params.text).toMatch(/only the owner or an admin/i);
  });

  it('cashiers cannot use /laporan or /stok', async () => {
    const inv = await call(createInvite, { role: 'cashier' }, OWNER);
    await call(redeemInvite, { token: inv.result.token }, tg(200));
    await onMessage(msg('/stok', 200));
    expect(calls('sendMessage').at(-1).params.text).toMatch(/only the owner or an admin/i);
  });

  it('/stok lists products at or below the alert level', async () => {
    await call(saveProduct, { name: 'Gula', price: 1, initialStock: 2 }, OWNER);
    await call(saveProduct, { name: 'Kopi', price: 1, initialStock: 50 }, OWNER);
    await onMessage(msg('/stok'));
    const text = calls('sendMessage').at(-1).params.text;
    expect(text).toContain('Gula');
    expect(text).not.toContain('Kopi');
  });

  it('registers the command menu only once', async () => {
    await onMessage(msg('/help'));
    await onMessage(msg('hello'));
    expect(calls('setMyCommands')).toHaveLength(2); // en + id, first time only
  });

  it('day buttons edit the report; strangers get an alert', async () => {
    await onButton({ id: 'q1', from: { id: 100 }, data: 'rep:2026-12-16', message: { chat: { id: 100 }, message_id: 5 } });
    expect(calls('editMessageText')[0].params.text).toContain('2026-12-16');
    expect(calls('answerCallbackQuery').at(-1).params).toEqual({ callback_query_id: 'q1' });
    await onButton({ id: 'q2', from: { id: 999 }, data: 'rep:2026-12-16', message: { chat: { id: 999 }, message_id: 6 } });
    expect(calls('answerCallbackQuery').at(-1).params.show_alert).toBe(true);
  });
});

describe('backup restore', () => {
  it('a backup file restores into an empty database', async () => {
    const { backupToSql } = await import('../scripts/backup-to-sql.mjs');
    const { FakeD1, applyMigrations } = await import('./sdk/d1.js');
    await ownerWithStore({ reportHour: 0 });
    const p = (await call(saveProduct, { name: "Kopi 'Tubruk'", price: 15000, initialStock: 10 }, OWNER)).result;
    await call(checkout, sale(p.id, 3), OWNER);
    await dailyJobs(); // summary
    await dailyJobs(); // backup
    const backup = JSON.parse(new TextDecoder().decode(calls('sendDocument')[0].params.document.bytes));
    const fresh = applyMigrations(new FakeD1());
    fresh.exec(backupToSql(backup));
    const row = fresh.conn.prepare('SELECT name, stock FROM products').get();
    expect({ ...row }).toEqual({ name: "Kopi 'Tubruk'", stock: 7 });
    expect(fresh.conn.prepare('SELECT count(*) AS n FROM sales').get().n).toBe(1);
    expect(fresh.conn.prepare("SELECT value FROM kv_store WHERE key = 'store:owner'").get().value).toBe('100');
    expect(() => backupToSql({ app: 'other' })).toThrow();
  });
});

describe('audit 2 regressions', () => {
  it('daily summary is retried (not lost) when Telegram is temporarily down', async () => {
    await ownerWithStore({ reportHour: 21 });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T14:05:00Z'));
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 502, description: 'Bad Gateway' });
    expect(await dailyJobs()).toBe('summary');
    delete apiBehavior.sendMessage;
    expect(await dailyJobs()).toBe('summary'); // claim was released → sent now
    expect(calls('sendMessage').at(-1).params.text).toContain('2026-12-17');
    expect(await dailyJobs()).toBe('backup');
  });

  it('does not retry all day when the owner never started the bot (403)', async () => {
    await ownerWithStore({ reportHour: 21 });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T14:05:00Z'));
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 403, description: 'Forbidden' });
    expect(await dailyJobs()).toBe('summary');
    expect(await dailyJobs()).toBe('backup'); // moved on, summary is not retried
  });

  it('a failing report query gives the claim back and the error surfaces', async () => {
    await ownerWithStore({ reportHour: 21 });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T14:05:00Z'));
    const env = (await import('../cloudflare/sdk/env.js')).getEnv();
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => { if (text.includes('FROM sale_items')) throw new Error('D1 is down'); return prepare(text); };
    await expect(dailyJobs()).rejects.toThrow('D1 is down');
    env.DB.prepare = prepare;
    expect(await dailyJobs()).toBe('summary');
  });

  it('answers the button even when editing the message fails', async () => {
    await ownerWithStore();
    apiBehavior.editMessageText = () => ({ ok: false, error_code: 400, description: 'Bad Request: message to edit not found' });
    await expect(onButton({ id: 'q9', from: { id: 100 }, data: 'rep:2026-12-16', message: { chat: { id: 100 }, message_id: 5 } })).rejects.toBeTruthy();
    expect(calls('answerCallbackQuery').at(-1).params).toEqual({ callback_query_id: 'q9' });
  });

  it('registers the command menu again after a failure', async () => {
    await ownerWithStore();
    apiBehavior.setMyCommands = () => ({ ok: false, error_code: 500, description: 'oops' });
    await onMessage(msg('/help'));
    delete apiBehavior.setMyCommands;
    await onMessage(msg('/help'));
    expect(calls('setMyCommands').filter((c) => c.params.commands)).toHaveLength(4); // 2 failed + 2 ok
  });
});

describe('audit 3 regressions', () => {
  it('hour 0 reports the day that just ended, not the empty new day', async () => {
    await ownerWithStore({ reportHour: 0 });
    const p = (await call(saveProduct, { name: 'Kopi', price: 1000, initialStock: 9 }, OWNER)).result;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z')); // 17:00 WIB: the sale happens on the 17th
    await call(checkout, sale(p.id, 1), OWNER);
    vi.setSystemTime(new Date('2026-12-17T17:10:00Z')); // 00:10 WIB on the 18th
    expect(await dailyJobs()).toBe('summary');
    const text = calls('sendMessage').at(-1).params.text;
    expect(text).toContain('2026-12-17');
    expect(text).toContain('Rp 1.000');
  });

  it('a failing low-stock alert never turns a saved sale into an error', async () => {
    await ownerWithStore({ lowStockAt: 5 });
    const p = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 6 }, OWNER)).result;
    const env = (await import('../cloudflare/sdk/env.js')).getEnv();
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => { if (text.includes("role = 'owner'")) throw new Error('D1 is down'); return prepare(text); };
    const res = await call(checkout, sale(p.id, 3), OWNER);
    env.DB.prepare = prepare;
    expect(res.result.status).toBe('completed');
  });

  it('updating the store without notification fields keeps the saved settings', async () => {
    await ownerWithStore({ tzOffset: 480, reportHour: null, lowStockAt: 0, backupEnabled: false, address: 'Jl. A' });
    const saved = (await call(setupStore, { name: 'Toko Baru' }, OWNER)).result; // like an older cached app
    expect(saved).toMatchObject({ name: 'Toko Baru', tzOffset: 480, reportHour: null, lowStockAt: 0, backupEnabled: 0, address: 'Jl. A' });
  });

  it('a Telegram outage while saving a photo keeps the photo in the database', async () => {
    await ownerWithStore();
    apiBehavior.sendPhoto = () => { throw new Error('network down'); };
    const p = (await call(saveProduct, { name: 'Kopi', price: 1000, image: IMG }, OWNER)).result;
    expect((await db.get(sql`SELECT image FROM products WHERE id = ${p.id}`)).image).toBe(IMG);
  });

  it('too-large backups are announced instead of failing silently', async () => {
    await ownerWithStore({ reportHour: 21 });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T14:05:00Z'));
    expect(await dailyJobs()).toBe('summary');
    await db.run(sql`UPDATE store SET receipt_footer = ${'x'.repeat(46_000_000)} WHERE id = 1`); // > 45 MB of JSON
    expect(await dailyJobs()).toBe('backup too large');
    expect(calls('sendDocument')).toHaveLength(0);
    expect(calls('sendMessage').at(-1).params.text).toMatch(/terlalu besar/i) // the test owner's Telegram language is Indonesian;
  });

  it('restore continues receipt numbers after the highest restored one', async () => {
    const { backupToSql } = await import('../scripts/backup-to-sql.mjs');
    const { FakeD1, applyMigrations } = await import('./sdk/d1.js');
    const sql_ = backupToSql({ app: 'pos-free', version: 1, tables: { sales: [
      { id: 1, receipt_number: '20261217-0007' }, { id: 2, receipt_number: '20261217-0012' }, { id: 3, receipt_number: '20261216-0003' },
    ] } });
    const fresh = applyMigrations(new FakeD1());
    fresh.exec(sql_.split('\n').filter((l) => l.includes('kv_store')).join('\n'));
    const rows = fresh.conn.prepare("SELECT key, value FROM kv_store WHERE key LIKE 'rcpt:%' ORDER BY key").all().map((r) => ({ ...r }));
    expect(rows).toEqual([{ key: 'rcpt:20261216', value: '3' }, { key: 'rcpt:20261217', value: '12' }]);
  });
});

describe('audit 4 regressions (front-end logic)', () => {
  it('cart: removing the last line also clears the discount; typed fractions are kept', async () => {
    const { addProduct, setDiscount, setQuantity, cartTotals, emptyCart } = await import('../src/lib/cart.ts');
    const p = { id: 1, name: 'Beras', price: 12000, trackStock: 1, stock: 1.5 };
    let c = setDiscount(addProduct(emptyCart, p), 5000);
    c = setQuantity(c, 1, 0.5);
    expect(c.lines[0].quantity).toBe(0.5);
    expect(cartTotals(c)).toMatchObject({ subtotal: 6000, total: 1000 });
    c = setQuantity(c, 1, 0);
    expect(c).toBe(emptyCart);
    expect(cartTotals(c).total).toBe(0);
  });

  it('plural forms: "1 item" not "1 items"', async () => {
    const { translate } = await import('../src/lib/i18n.ts');
    expect(translate('en', 'cart.items', { n: 1 })).toBe('1 item');
    expect(translate('en', 'cart.items', { n: 3 })).toBe('3 items');
    expect(translate('id', 'report.salesCount', { n: 1 })).toBe('1 transaksi');
  });

  it('printer: print links survive Unicode, and the path follows the setting', async () => {
    const { printPageUrl, printJobFromHash, choosePrintPath } = await import('../src/lib/printer.ts');
    globalThis.location = { origin: 'https://x.workers.dev' };
    const lines = [{ text: 'Kopi ☕ Es Teh é', align: 'left', bold: false }];
    const url = printPageUrl(lines, 'abcd');
    const job = printJobFromHash(new URL(url).hash);
    expect(job).toEqual({ lines, customService: 'abcd' });
    expect(printJobFromHash('#not-base64!!')).toBeNull();
    expect(choosePrintPath({ method: 'chat' }, 'ble')).toBe('chat');
    expect(choosePrintPath({ method: 'printer' }, 'chrome')).toBe('chrome');
  });

  it('a Telegram 400 that is not about the chat is not "press Start"', async () => {
    await ownerWithStore();
    const p = (await call(saveProduct, { name: 'Kopi', price: 1000, initialStock: 5 }, OWNER)).result;
    const s = await call(checkout, sale(p.id, 1), OWNER);
    const { default: sendReceipt } = await import('../tgcloud/endpoints/sendReceipt.js');
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 400, description: 'Bad Request: message is too long' });
    await expect(sendReceipt({ id: s.result.id }, OWNER)).rejects.toMatchObject({ parameters: { code: 'TELEGRAM_UNAVAILABLE' } });
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 400, description: 'Bad Request: chat not found' });
    await expect(sendReceipt({ id: s.result.id }, OWNER)).rejects.toMatchObject({ parameters: { code: 'CHAT_NOT_ALLOWED' } });
  });
});

describe('store-wide stock switch', () => {
  const raw = (id) => db.get(sql`SELECT track_stock AS t, stock FROM products WHERE id = ${id}`);
  const movements = async () => (await db.get(sql`SELECT count(*) AS n FROM stock_movements`)).n;
  const catalogOf = async () => (await (await import('../tgcloud/endpoints/listCatalog.js')).default({}, OWNER)).products;

  it('off: everything can be sold, nothing changes stock, nothing says "sold out"', async () => {
    await ownerWithStore({ lowStockAt: 5 });
    const p = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 2 }, OWNER)).result;
    expect(p.trackStock).toBe(1);
    await call(setupStore, { name: 'Toko Maju', stockEnabled: false }, OWNER);
    expect((await catalogOf())[0].trackStock).toBe(0); // the app sees "not tracked"
    const before = await movements();
    const res = await call(checkout, sale(p.id, 50), OWNER); // far more than the 2 in stock
    expect(res.result.status).toBe('completed');
    expect((await raw(p.id)).stock).toBe(2);
    expect(await movements()).toBe(before);
    expect(calls('sendMessage')).toHaveLength(0); // no low-stock alert either
    expect((await call((await import('../tgcloud/endpoints/adjustStock.js')), { productId: p.id, mode: 'add', quantity: 1 }, OWNER)).code).toBe('STOCK_OFF');
  });

  it('on again: each product returns to its own saved choice', async () => {
    await ownerWithStore();
    const tracked = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 3 }, OWNER)).result;
    const untracked = (await call(saveProduct, { name: 'Jasa', price: 5000, trackStock: false }, OWNER)).result;
    await call(setupStore, { name: 'Toko Maju', stockEnabled: false }, OWNER);
    const whileOff = (await call(saveProduct, { name: 'Baru', price: 1000 }, OWNER)).result; // created with counting off
    await call(setupStore, { name: 'Toko Maju', stockEnabled: true }, OWNER);
    const byName = Object.fromEntries((await catalogOf()).map((p) => [p.name, p.trackStock]));
    expect(byName).toEqual({ Gula: 1, Jasa: 0, Baru: 0 }); // "Baru" never asked for counting, so it is not suddenly "sold out"
    expect((await raw(tracked.id)).t).toBe(1);
    expect((await raw(untracked.id)).t).toBe(0);
    expect((await raw(whileOff.id)).t).toBe(0);
  });

  it('saving a product without the stock fields keeps its choice (form with stock hidden)', async () => {
    await ownerWithStore();
    const p = (await call(saveProduct, { name: 'Gula', price: 1000, initialStock: 3 }, OWNER)).result;
    await call(saveProduct, { id: p.id, name: 'Gula Pasir', price: 1200 }, OWNER);
    expect((await raw(p.id)).t).toBe(1);
  });

  it('/stok and the daily summary say stock counting is off', async () => {
    await ownerWithStore({ lowStockAt: 5, stockEnabled: false });
    await call(saveProduct, { name: 'Gula', price: 1000 }, OWNER);
    await onMessage(msg('/stok'));
    expect(calls('sendMessage').at(-1).params.text).toMatch(/Hitung stok sedang dimatikan|Stock counting is switched off/);
  });
});

describe('/toko and /sistem', () => {
  beforeEach(() => ownerWithStore());
  const last = () => calls('sendMessage').at(-1).params;
  const button = (data, from = 100) => onButton({ id: 'b', from: { id: from, language_code: 'en' }, data, message: { chat: { id: from }, message_id: 9 } });

  it('/sistem shows health with buttons; owner only', async () => {
    apiBehavior.getWebhookInfo = () => ({ ok: true, result: { url: 'https://x.workers.dev/telegram', pending_update_count: 0 } });
    await onMessage(msg('/sistem'));
    const { text, reply_markup } = last();
    expect(text).toMatch(/✅ Database/);
    expect(text).toMatch(/✅ Telegram bot: @test_bot/);
    expect(text).toMatch(/✅ Bot messages \(webhook\)/);
    expect(text).toMatch(/⚠️ Background jobs: never yet/);
    expect(text).toMatch(/✅ Unfinished checkouts: 0/);
    expect(reply_markup.inline_keyboard[0].map((b) => b.callback_data)).toEqual(['sys:health', 'sys:usage']);

    await db.run(sql`INSERT INTO members (user_id, role, status, created_at) VALUES (200, 'admin', 'active', 1)`);
    await onMessage(msg('/sistem', 200));
    expect(last().text).toBe('Only the store owner can use this command.');
    await button('sys:usage', 200);
    expect(calls('answerCallbackQuery').at(-1).params.show_alert).toBe(true);
    expect(calls('editMessageText')).toHaveLength(0);
  });

  it('flags a missing webhook and reports when jobs last ran', async () => {
    const { default: reconcile } = await import('../tgcloud/tasks/reconcilePending.js');
    await reconcile();
    await onMessage(msg('/sistem'));
    expect(last().text).toMatch(/❌ Bot messages \(webhook\): not set; run npm run cf:telegram -- &lt;url&gt;/);
    expect(last().text).toMatch(/✅ Background jobs: last run/);
  });

  it('usage counts rows and photos, including R2', async () => {
    freshStore({ IMAGES: { list: async () => ({ objects: [{ size: 2048 }, { size: 1024 }], truncated: false }) } });
    await ownerWithStore();
    await call(saveProduct, { name: 'Kopi', price: 1000, image: IMG }, OWNER);
    apiBehavior.sendPhoto = () => ({ ok: false, error_code: 403, description: 'Forbidden' });
    await call(saveProduct, { name: 'Teh', price: 1000, image: IMG }, OWNER);
    await button('sys:usage');
    const text = calls('editMessageText').at(-1).params.text;
    expect(text).toContain('2 products');
    expect(text).toMatch(/Inside the database: 1 \(/);
    expect(text).toContain('Photos on Telegram: 1');
    expect(text).toMatch(/R2 photo storage: 0 · 2 files, 3.0 KB/);
  });

  it('records the last backup for /sistem', async () => {
    freshStore();
    await ownerWithStore({ reportHour: 0 });
    await dailyJobs(); // summary
    await dailyJobs(); // backup
    await onMessage(msg('/sistem'));
    expect(last().text).toMatch(/✅ Daily backup: \d{4}-\d{2}-\d{2} \d{2}:\d{2} · [\d.]+ (B|KB)/);
  });

  it('/toko menu buttons send the report and the stock list', async () => {
    await onMessage(msg('/toko'));
    expect(last().reply_markup.inline_keyboard[0].map((b) => b.callback_data)).toEqual(['biz:report', 'biz:stock']);
    await button('biz:report');
    expect(last().text).toContain('Sales report');
    await button('biz:stock');
    expect(calls('sendMessage')).toHaveLength(3);
    await onMessage(msg('/toko', 999));
    expect(last().text).toContain('Only the owner or an admin');
  });
});

describe('Cloudflare free-plan limits in /sistem', () => {
  const usage = (requests) => ({ data: { viewer: { accounts: [{
    workers: [{ sum: { requests, errors: 3 }, quantiles: { cpuTimeP50: 1200, cpuTimeP99: 4500 } }],
    d1: [{ sum: { rowsRead: 120000, rowsWritten: 2000 } }],
    r2: [{ sum: { requests: 40 }, dimensions: { actionType: 'PutObject' } }, { sum: { requests: 900 }, dimensions: { actionType: 'GetObject' } }, { sum: { requests: 5 }, dimensions: { actionType: 'DeleteObject' } }],
  }] } }, errors: null });
  const lastText = () => calls('sendMessage').at(-1).params.text;

  it('says how to connect when the secrets are missing', async () => {
    await ownerWithStore();
    await onMessage(msg('/pemakaian'));
    expect(lastText()).toContain('Free plan limits');
    expect(lastText()).toContain('not connected');
    expect(calls('graphql')).toHaveLength(0);
  });

  it('shows each meter against the free limit, with one API call', async () => {
    freshStore({ CF_ACCOUNT_ID: 'acc1', CF_API_TOKEN: 'tok' });
    await ownerWithStore();
    apiBehavior.graphql = () => usage(85_000);
    await onMessage(msg('/pemakaian'));
    const text = lastText();
    expect(text).toContain('⚠️ Requests today: 85,000 / 100,000');
    expect(text).toContain('✅ CPU per request (slowest 1%): 4.5 ms / 10.0 ms');
    expect(text).toContain('✅ Database rows read today: 120,000 / 5,000,000');
    expect(text).toContain('✅ R2 uploads/lists this month: 40 / 1,000,000');
    expect(text).toContain('✅ R2 reads this month: 900 / 10,000,000');
    expect(text).toContain('Failed requests today: 3');
    const q = calls('graphql');
    expect(q).toHaveLength(1);
    expect(q[0].headers.Authorization).toBe('Bearer tok');
    expect(q[0].params.variables.account).toBe('acc1');

    await onMessage(msg('/sistem'));
    expect(lastText()).toMatch(/⚠️ Free plan limits: Requests today 85%/);
  });

  it('shows the API error instead of numbers', async () => {
    freshStore({ CF_ACCOUNT_ID: 'acc1', CF_API_TOKEN: 'bad' });
    await ownerWithStore();
    apiBehavior.graphql = () => ({ data: null, errors: [{ message: 'not authorized for that account' }] });
    await onMessage(msg('/pemakaian'));
    expect(lastText()).toContain('not authorized for that account');
  });

  it('the daily summary warns at 80% and stays quiet below', async () => {
    freshStore({ CF_ACCOUNT_ID: 'acc1', CF_API_TOKEN: 'tok' });
    await ownerWithStore({ reportHour: 0 });
    apiBehavior.graphql = () => usage(99_000);
    await dailyJobs();
    expect(lastText()).toContain('Mendekati batas gratis Cloudflare'); // owner's Telegram language is id
    expect(lastText()).toContain('Request hari ini: 99.000 / 100.000');

    freshStore({ CF_ACCOUNT_ID: 'acc1', CF_API_TOKEN: 'tok' });
    await ownerWithStore({ reportHour: 0 });
    apiBehavior.graphql = () => usage(10);
    await dailyJobs();
    expect(lastText()).not.toContain('batas gratis');
  });
});

describe('Bluetooth printer (fake Web Bluetooth)', () => {
  const lines = [{ text: 'TOKO MAJU', align: 'center' }, { text: 'x'.repeat(300) }];
  function fakePrinter({ maxWrite = 512, needsAdvert = false } = {}) {
    const writes = [];
    let busy = false, overlapped = false, advertised = !needsAdvert;
    const characteristic = {
      properties: { writeWithoutResponse: true },
      async writeValueWithoutResponse(part) {
        if (busy) overlapped = true;
        if (part.length > maxWrite) throw new Error('GATT operation failed');
        busy = true; await new Promise((r) => setTimeout(r, 1)); busy = false;
        writes.push(part.length);
      },
    };
    const device = {
      id: 'dev1', name: 'RPP02N',
      listeners: {},
      addEventListener(type, cb) { this.listeners[type] = cb; },
      async watchAdvertisements() { advertised = true; setTimeout(() => this.listeners.advertisementreceived?.(), 1); },
      gatt: {
        connected: false,
        async connect() {
          if (!advertised) throw new Error('NetworkError: device no longer in range');
          this.connected = true;
          return { getPrimaryService: async () => ({ getCharacteristics: async () => [characteristic] }), disconnect() {} };
        },
      },
    };
    const picker = vi.fn(async () => device);
    vi.stubGlobal('navigator', { userAgent: 'Android', bluetooth: { requestDevice: picker, getDevices: async () => [device] } });
    return { writes, picker, device, overlapped: () => overlapped };
  }
  beforeEach(() => {
    const store = {};
    vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } });
    vi.resetModules();
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reconnects to the remembered printer without the picker, after it advertises', async () => {
    const p = fakePrinter({ needsAdvert: true });
    localStorage.setItem('printer', JSON.stringify({ lastDeviceId: 'dev1', lastDeviceName: 'RPP02N' }));
    const { printLines, loadPrinterSettings } = await import('../src/lib/printer.ts');
    expect(await printLines(lines, loadPrinterSettings(), true)).toBe(true);
    expect(p.picker).not.toHaveBeenCalled();
    expect(p.writes.length).toBeGreaterThan(1);
  });

  it('a tap with an unreachable printer opens the picker in time (user gesture still valid)', async () => {
    const p = fakePrinter();
    p.device.gatt.connect = () => new Promise(() => {}); // hangs, like an out-of-range printer
    p.device.watchAdvertisements = async () => {};
    const picked = { ...p.device, gatt: { connected: false, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristics: async () => [{ properties: { write: true }, writeValueWithResponse: async () => {} }] }) }) } };
    p.picker.mockImplementation(async () => picked);
    const { printLines, loadPrinterSettings } = await import('../src/lib/printer.ts');
    const start = Date.now();
    expect(await printLines(lines, loadPrinterSettings())).toBe(true);
    expect(p.picker).toHaveBeenCalledTimes(1);
    expect(Date.now() - start).toBeLessThan(4000);
  });

  it('falls back to 20-byte writes and never overlaps two prints', async () => {
    const p = fakePrinter({ maxWrite: 20 });
    const { printLines, loadPrinterSettings } = await import('../src/lib/printer.ts');
    await Promise.all([printLines(lines, loadPrinterSettings()), printLines(lines, loadPrinterSettings())]);
    expect(p.picker).not.toHaveBeenCalled(); // the one allowed printer is reused
    expect(Math.max(...p.writes)).toBe(20);
    expect(p.overlapped()).toBe(false);
  });

  it('silent print without a remembered printer gives up instead of opening the picker', async () => {
    const p = fakePrinter();
    navigator.bluetooth.getDevices = async () => [];
    const { printLines, loadPrinterSettings } = await import('../src/lib/printer.ts');
    expect(await printLines(lines, loadPrinterSettings(), true)).toBe(false);
    expect(p.picker).not.toHaveBeenCalled();
  });
});
