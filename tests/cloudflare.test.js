import { describe, it, expect, beforeEach } from 'vitest';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { freshStore, BOT_TOKEN, apiCalls, apiBehavior } from './helpers.js';
import { FakeD1, applyMigrations } from './sdk/d1.js';
import { verifyInitData, signInitData } from '../cloudflare/initData.js';
import { endpoints } from '../cloudflare/endpoints.js';
import { ddl } from '../cloudflare/sdk/sql.js';
import { KV_TABLE } from '../cloudflare/schema-extra.js';
import { MAX_LINES } from '../tgcloud/lib/sales.js';
import * as schema from '../tgcloud/schema.js';
import worker from '../cloudflare/worker.js';

const now = () => Math.floor(Date.now() / 1000);
const userFields = (id) => ({ auth_date: now(), query_id: 'Q', user: { id, first_name: `U${id}`, language_code: 'en' } });

class FakeR2 {
  objects = new Map();
  async put(key, bytes, opts) { this.objects.set(key, { bytes, httpMetadata: opts.httpMetadata }); }
  async get(key) { const o = this.objects.get(key); return o ? { body: o.bytes, httpMetadata: o.httpMetadata } : null; }
}

let env;
const ctx = { waitUntil: (p) => p };
async function apiCall(name, input, id = 100, initData) {
  const auth = initData ?? (await signInitData(userFields(id), BOT_TOKEN));
  const res = await worker.fetch(new Request(`https://pos.example.workers.dev/api/${name}`, {
    method: 'POST', headers: { Authorization: `tma ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  }), env, ctx);
  return { status: res.status, body: await res.json() };
}

beforeEach(() => {
  env = freshStore({ WEBHOOK_SECRET: 's3cret', ASSETS: { fetch: () => new Response('<html>app</html>') } });
});

describe('initData verification', () => {
  it('accepts genuine, rejects forged, other-bot and expired data', async () => {
    const good = await signInitData(userFields(7), BOT_TOKEN);
    expect((await verifyInitData(good, BOT_TOKEN)).user.id).toBe(7);
    expect(await verifyInitData(good.replace('U7', 'U8'), BOT_TOKEN)).toBeNull();
    expect(await verifyInitData(good, '999:OTHER')).toBeNull();
    const old = await signInitData({ ...userFields(7), auth_date: now() - 2 * 86400 }, BOT_TOKEN);
    expect(await verifyInitData(old, BOT_TOKEN)).toBeNull();
    expect(await verifyInitData('', BOT_TOKEN)).toBeNull();
  });
});

describe('worker', () => {
  it('runs endpoints with verified users and Telegram-style responses', async () => {
    expect((await apiCall('me', {}, 100, 'hash=bad')).status).toBe(401);
    const me = await apiCall('me', {});
    expect(me.body).toMatchObject({ ok: true, result: { member: { role: 'owner' }, needsSetup: true } });
    expect((await apiCall('setupStore', { name: 'Toko' }, 200)).body).toMatchObject({ ok: false, error_type: 'ENDPOINT_ERROR', parameters: { code: 'NOT_MEMBER' } });
    expect((await apiCall('nope', {})).status).toBe(404);
    expect((await apiCall('me', [])).status).toBe(400);
  });

  it('never uploads to R2 for callers who may not save the photo, or for big photos', async () => {
    env.IMAGES = new FakeR2();
    const img = 'data:image/jpeg;base64,' + btoa('x'.repeat(100));
    await apiCall('me', {}); // 100 = owner
    expect((await apiCall('saveProduct', { name: 'A', price: 1, image: img }, 555)).body.parameters.code).toBe('NOT_MEMBER');
    expect(env.IMAGES.objects.size).toBe(0);
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(70_000);
    expect((await apiCall('saveProduct', { name: 'A', price: 1, image: big })).body.parameters.code).toBe('INVALID_INPUT');
    expect(env.IMAGES.objects.size).toBe(0);
  });

  it('keeps photos in D1 without R2, and moves them to R2 when bound', async () => {
    const img = 'data:image/jpeg;base64,' + btoa('fake-jpeg-bytes');
    await apiCall('me', {});
    apiBehavior.sendPhoto = () => ({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked' }); // can't use Telegram storage
    const inD1 = await apiCall('saveProduct', { name: 'Kopi', price: 1000, image: img });
    let photos = await apiCall('getProductImages', { ids: [inD1.body.result.id] });
    expect(photos.body.result[0].image).toBe(img);

    env.IMAGES = new FakeR2();
    const inR2 = await apiCall('saveProduct', { name: 'Teh', price: 1000, image: img });
    photos = await apiCall('getProductImages', { ids: [inR2.body.result.id] });
    const path = photos.body.result[0].image;
    expect(path).toMatch(/^\/img\/[a-f0-9]{64}\.jpg$/);
    const served = await worker.fetch(new Request(`https://pos.example.workers.dev${path}`), env, ctx);
    expect(served.status).toBe(200);
    expect(served.headers.get('Cache-Control')).toContain('immutable');
    expect((await worker.fetch(new Request('https://pos.example.workers.dev/img/not-a-hash.jpg'), env, ctx)).status).toBe(404);
  });

  it('fits the biggest allowed sale into the 50-query budget of D1 Free', async () => {
    await apiCall('me', {});
    const ids = [];
    for (let i = 0; i < MAX_LINES; i++) ids.push((await apiCall('saveProduct', { name: `P${i}`, price: 100, initialStock: 5 })).body.result.id);
    let queries = 0;
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => { queries++; return prepare(text); };
    const sale = await apiCall('checkout', { clientKey: 'budget-test-1', items: ids.map((productId) => ({ productId, quantity: 1 })), payment: { method: 'qris' } });
    expect(sale.body.result.status).toBe('completed');
    console.info(`checkout with ${MAX_LINES} lines used ${queries} D1 queries`)
    expect(queries).toBeLessThanOrEqual(50);
    const tooMany = await apiCall('checkout', { clientKey: 'budget-test-2', items: [...ids, 9999].map((productId) => ({ productId, quantity: 1 })), payment: { method: 'qris' } });
    expect(tooMany.body.parameters.code).toBe('TOO_MANY_LINES');
  });

  it('accepts bot updates only with the webhook secret', async () => {
    const update = { update_id: 1, message: { chat: { id: 5, type: 'private' }, from: { id: 5, language_code: 'en' }, text: 'hi' } };
    const send = (secret) => worker.fetch(new Request('https://pos.example.workers.dev/telegram', {
      method: 'POST', headers: secret ? { 'X-Telegram-Bot-Api-Secret-Token': secret } : {}, body: JSON.stringify(update),
    }), env, ctx);
    expect((await send('wrong')).status).toBe(403);
    expect((await send('s3cret')).status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    expect(apiCalls.find((c) => c.method === 'sendMessage').params.chat_id).toBe(5);
  });

  it('registers the webhook and menu button with the setup secret', async () => {
    const setup = (secret) => worker.fetch(new Request('https://pos.example.workers.dev/telegram/setup', { method: 'POST', headers: { 'X-Setup-Secret': secret } }), env, ctx);
    expect((await setup('nope')).status).toBe(403);
    const res = await (await setup('s3cret')).json();
    expect(res).toMatchObject({ ok: true, bot: 'test_bot', miniAppUrl: 'https://pos.example.workers.dev/' });
    expect(apiCalls.find((c) => c.method === 'setWebhook').params).toMatchObject({ url: 'https://pos.example.workers.dev/telegram', secret_token: 's3cret' });
  });

  it('serves the Mini App for every other path', async () => {
    const res = await worker.fetch(new Request('https://pos.example.workers.dev/history'), env, ctx);
    expect(await res.text()).toContain('app');
  });
});

describe('consistency', () => {
  it('registers every tgcloud endpoint', () => {
    const files = readdirSync(new URL('../tgcloud/endpoints/', import.meta.url)).map((f) => f.replace(/\.js$/, '')).sort();
    expect(Object.keys(endpoints).sort()).toEqual(files);
  });

  it('D1 migrations produce the same tables as tgcloud/schema.js', () => {
    const columns = (conn) => Object.fromEntries(
      conn.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()
        .map(({ name }) => [name, conn.prepare(`PRAGMA table_info(${name})`).all().map((c) => `${c.name}:${c.type}:${c.notnull}`).sort()])
    );
    const fromSchema = new DatabaseSync(':memory:');
    fromSchema.exec(`${ddl(schema)}\n${KV_TABLE}`);
    const fromMigrations = applyMigrations(new FakeD1()).conn;
    expect(columns(fromMigrations)).toEqual(columns(fromSchema));
  });
});

describe('checkout failure within budget', () => {
  it('rolls back a sale that runs out of stock on the last line, under 50 queries', async () => {
    await apiCall('me', {});
    const ids = [];
    for (let i = 0; i < MAX_LINES; i++) ids.push((await apiCall('saveProduct', { name: `P${i}`, price: 100, initialStock: 5 })).body.result.id);
    // Someone else sells the last product's stock between the check and the update.
    const prepare = env.DB.prepare.bind(env.DB);
    let queries = 0;
    let sabotaged = false;
    env.DB.prepare = (text) => {
      queries++;
      if (!sabotaged && text.includes('WITH want(id, q)')) {
        sabotaged = true;
        env.DB.conn.exec(`UPDATE products SET stock = 0 WHERE id = ${ids[ids.length - 1]}`);
      }
      return prepare(text);
    };
    const res = await apiCall('checkout', { clientKey: 'fail-key-1', items: ids.map((productId) => ({ productId, quantity: 1 })), payment: { method: 'qris' } });
    expect(res.body.parameters.code).toBe('OUT_OF_STOCK');
    console.info(`failed checkout used ${queries} D1 queries`);
    expect(queries).toBeLessThanOrEqual(50);
    env.DB.prepare = prepare;
    const stocks = env.DB.conn.prepare('SELECT stock FROM products ORDER BY id').all().map((r) => r.stock);
    expect(stocks).toEqual([...Array(MAX_LINES - 1).fill(5), 0]);
  });
});

describe('checkout stock safety', () => {
  async function setup(n) {
    await apiCall('me', {});
    const ids = [];
    for (let i = 0; i < n; i++) ids.push((await apiCall('saveProduct', { name: `P${i}`, price: 100, initialStock: 5 })).body.result.id);
    return ids;
  }
  const stocks = () => env.DB.conn.prepare('SELECT stock FROM products ORDER BY id').all().map((r) => r.stock);

  it('gives stock back if saving the stock history fails after stock was taken', async () => {
    const ids = await setup(3);
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => {
      if (text.includes('INSERT INTO stock_movements') && text.includes("'sale'")) throw new Error('D1 is down');
      return prepare(text);
    };
    const res = await apiCall('checkout', { clientKey: 'history-fails-1', items: ids.map((productId) => ({ productId, quantity: 2 })), payment: { method: 'qris' } });
    env.DB.prepare = prepare;
    expect(res.status).toBe(500);
    expect(stocks()).toEqual([5, 5, 5]);
    const sale = env.DB.conn.prepare("SELECT status FROM sales WHERE client_key = 'history-fails-1'").get();
    expect(sale.status).toBe('failed');
  });

  it('keeps decimal stock exact (kg products)', async () => {
    const [id] = await setup(1);
    for (const q of [0.1, 0.2, 0.3]) {
      await apiCall('checkout', { clientKey: `kg-${q * 10}-sale`, items: [{ productId: id, quantity: q }], payment: { method: 'qris' } });
    }
    expect(stocks()).toEqual([4.4]);
  });
});

describe('worker bot updates and cron', () => {
  it('routes inline-button presses and runs daily jobs from the cron', async () => {
    await apiCall('me', {});
    await apiCall('setupStore', { name: 'Toko', reportHour: 0 });
    const res = await worker.fetch(new Request('https://pos.example.workers.dev/telegram', {
      method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': 's3cret' },
      body: JSON.stringify({ update_id: 2, callback_query: { id: 'q', from: { id: 100 }, data: 'rep:2026-12-16', message: { chat: { id: 100 }, message_id: 1 } } }),
    }), env, ctx);
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    expect(apiCalls.some((c) => c.method === 'editMessageText')).toBe(true);

    let job;
    await worker.scheduled({}, env, { waitUntil: (p) => { job = p; } });
    await job;
    expect(apiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === 100)).toBe(true); // daily summary
  });
});

describe('cron isolation', () => {
  it('a failing rollback does not stop the daily summary', async () => {
    await apiCall('me', {});
    await apiCall('setupStore', { name: 'Toko', reportHour: 0 });
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => { if (text.includes("status = 'pending'") && text.includes('SELECT id FROM sales')) throw new Error('boom'); return prepare(text); };
    let job;
    await worker.scheduled({}, env, { waitUntil: (p) => { job = p; } });
    await job;
    expect(apiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === 100)).toBe(true);
  });
});

describe('cron budget', () => {
  it('worst cron run (5 rollbacks + daily summary) stays under 50 queries + subrequests', async () => {
    await apiCall('me', {});
    await apiCall('setupStore', { name: 'Toko', reportHour: 0, lowStockAt: 1000 });
    for (let i = 0; i < 6; i++) {
      env.DB.conn.exec(`INSERT INTO sales (client_key, cashier_id, subtotal, total, paid, status, created_at) VALUES ('stuck-${i}-key', 100, 1, 1, 1, 'pending', 1)`);
    }
    for (let i = 0; i < 20; i++) await apiCall('saveProduct', { name: `P${i}`, price: 1, initialStock: 1 });
    let queries = 0;
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (text) => { queries++; return prepare(text); };
    const before = apiCalls.length;
    let job;
    await worker.scheduled({}, env, { waitUntil: (p) => { job = p; } });
    await job;
    const total = queries + (apiCalls.length - before);
    console.info(`worst cron run: ${queries} queries + ${apiCalls.length - before} subrequests`);
    expect(total).toBeLessThanOrEqual(50);
    expect(env.DB.conn.prepare("SELECT count(*) AS n FROM sales WHERE status = 'failed'").get().n).toBe(5);
  });
});
