import { describe, it, expect, beforeEach } from 'vitest';
import { freshStore, tg, call, apiCalls, apiBehavior } from './helpers.js';
import { db, sql } from '../cloudflare/sdk/db.js';
import * as me from '../tgcloud/endpoints/me.js';
import * as setupStore from '../tgcloud/endpoints/setupStore.js';
import * as createInvite from '../tgcloud/endpoints/createInvite.js';
import * as redeemInvite from '../tgcloud/endpoints/redeemInvite.js';
import * as updateMember from '../tgcloud/endpoints/updateMember.js';
import * as saveProduct from '../tgcloud/endpoints/saveProduct.js';
import * as saveCategory from '../tgcloud/endpoints/saveCategory.js';
import * as listCatalog from '../tgcloud/endpoints/listCatalog.js';
import * as getProductImages from '../tgcloud/endpoints/getProductImages.js';
import * as adjustStock from '../tgcloud/endpoints/adjustStock.js';
import * as listStockMovements from '../tgcloud/endpoints/listStockMovements.js';
import * as checkout from '../tgcloud/endpoints/checkout.js';
import * as listSales from '../tgcloud/endpoints/listSales.js';
import * as getSale from '../tgcloud/endpoints/getSale.js';
import * as dailyReport from '../tgcloud/endpoints/dailyReport.js';
import * as sendReceipt from '../tgcloud/endpoints/sendReceipt.js';
import { rollbackStalePending } from '../tgcloud/lib/sales.js';
import { clearBotUsername } from '../tgcloud/lib/store.js';

const OWNER = tg(100);
const CASHIER = tg(200);
const STRANGER = tg(300);

async function ownerWithStore() {
  await call(me, {}, OWNER);
  await call(setupStore, { name: 'Toko Maju', tzOffset: 420 }, OWNER);
}

async function addCashier(ctx = CASHIER) {
  const inv = await call(createInvite, { role: 'cashier' }, OWNER);
  return call(redeemInvite, { token: inv.result.token }, ctx);
}

async function product(input) {
  const r = await call(saveProduct, { name: 'Kopi', price: 15000, ...input }, OWNER);
  expect(r.ok).toBe(true);
  return r.result;
}

const sale = (items, payment = { method: 'cash' }, extra = {}) => ({
  clientKey: `key-${Math.random().toString(36).slice(2, 12)}`, items, payment, ...extra,
});

beforeEach(() => { freshStore(); });

describe('owner bootstrap and staff', () => {
  it('makes the first visitor the owner and nobody else', async () => {
    const first = await call(me, {}, OWNER);
    expect(first.result.member.role).toBe('owner');
    expect(first.result.needsSetup).toBe(true);
    const second = await call(me, {}, STRANGER);
    expect(second.result.member).toBeNull();
    expect(second.result.permissions).toEqual([]);
  });

  it('blocks non-members and wrong roles on the server', async () => {
    await ownerWithStore();
    expect((await call(saveProduct, { name: 'X', price: 1 }, STRANGER)).code).toBe('NOT_MEMBER');
    await addCashier();
    expect((await call(saveProduct, { name: 'X', price: 1 }, CASHIER)).code).toBe('FORBIDDEN');
    expect((await call(setupStore, { name: 'Hacked' }, CASHIER)).code).toBe('FORBIDDEN');
  });

  it('invite links work once and expire', async () => {
    await ownerWithStore();
    const inv = await call(createInvite, { role: 'cashier' }, OWNER);
    expect(inv.result.link).toBe(`https://t.me/test_bot?startapp=inv_${inv.result.token}`);
    const joined = await call(redeemInvite, {}, { initData: { ...CASHIER.initData, start_param: `inv_${inv.result.token}` } });
    expect(joined.result.role).toBe('cashier');
    expect((await call(redeemInvite, { token: inv.result.token }, STRANGER)).code).toBe('INVITE_INVALID');

    const old = await call(createInvite, { role: 'admin' }, OWNER);
    await db.run(sql`UPDATE invites SET expires_at = 1 WHERE token = ${old.result.token}`);
    expect((await call(redeemInvite, { token: old.result.token }, STRANGER)).code).toBe('INVITE_INVALID');
  });

  it('an owner opening an invite stays owner', async () => {
    await ownerWithStore();
    const inv = await call(createInvite, { role: 'cashier' }, OWNER);
    const r = await call(redeemInvite, { token: inv.result.token }, OWNER);
    expect(r.result.role).toBe('owner');
  });

  it('admins can invite cashiers but not admins; owner can switch staff off', async () => {
    await ownerWithStore();
    const inv = await call(createInvite, { role: 'admin' }, OWNER);
    await call(redeemInvite, { token: inv.result.token }, STRANGER);
    expect((await call(createInvite, { role: 'admin' }, STRANGER)).code).toBe('FORBIDDEN');
    expect((await call(createInvite, { role: 'cashier' }, STRANGER)).ok).toBe(true);

    await addCashier();
    await call(updateMember, { userId: 200, status: 'inactive' }, OWNER);
    expect((await call(listCatalog, {}, CASHIER)).code).toBe('FORBIDDEN');
    expect((await call(updateMember, { userId: 100, role: 'cashier' }, OWNER)).code).toBe('FORBIDDEN');
  });
});

describe('audit regressions', () => {
  beforeEach(ownerWithStore);

  it('a turned-off member cannot switch back on with an old invite', async () => {
    const adminInvite = await call(createInvite, { role: 'admin' }, OWNER);
    await call(redeemInvite, { token: adminInvite.result.token }, STRANGER); // 300 = admin
    const kept = await call(createInvite, { role: 'cashier' }, STRANGER);
    await call(updateMember, { userId: 300, status: 'inactive' }, OWNER);
    expect((await call(redeemInvite, { token: kept.result.token }, STRANGER)).code).toBe('FORBIDDEN');
    // and links made by the turned-off admin no longer work for anyone
    expect((await call(redeemInvite, { token: kept.result.token }, CASHIER)).code).toBe('INVITE_INVALID');
  });

  it('refuses a sale when the price changed after it was put in the cart', async () => {
    const kopi = await product({ initialStock: 5 });
    await call(saveProduct, { id: kopi.id, name: 'Kopi', price: 18000 }, OWNER);
    const r = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }], { method: 'qris' }, { expectedTotal: 15000 }), OWNER);
    expect(r.code).toBe('PRICE_CHANGED');
    const ok = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }], { method: 'qris' }, { expectedTotal: 18000 }), OWNER);
    expect(ok.result.total).toBe(18000);
  });

  it('rejects impossible report dates as invalid input, not a crash', async () => {
    for (const date of ['2026-13-01', '2026-02-31']) {
      expect((await call(dailyReport, { date }, OWNER)).code).toBe('INVALID_INPUT');
    }
  });
});

describe('catalog and stock', () => {
  beforeEach(ownerWithStore);

  it('validates product input', async () => {
    expect((await call(saveProduct, { name: '', price: 1000 }, OWNER)).code).toBe('INVALID_INPUT');
    expect((await call(saveProduct, { name: 'A', price: -1 }, OWNER)).code).toBe('INVALID_INPUT');
    expect((await call(saveProduct, { name: 'A', price: 10.5 }, OWNER)).code).toBe('INVALID_INPUT');
    expect((await call(saveProduct, { name: 'A', price: 1, categoryId: 99 }, OWNER)).code).toBe('INVALID_INPUT');
  });

  it('keeps photos out of the catalog and versions them separately from stock', async () => {
    const img = 'data:image/jpeg;base64,AAAA';
    const p = await product({ image: img, initialStock: 5 });
    expect(p.hasImage).toBe(1);
    expect(p.image).toBeUndefined();
    const v1 = p.imageVersion;
    expect(v1).toBeGreaterThan(0);
    const again = await call(saveProduct, { id: p.id, name: 'Kopi', price: 15000, image: img }, OWNER);
    expect(again.result.imageVersion).toBe(v1 + 1); // same second, still a new version
    await call(adjustStock, { productId: p.id, mode: 'add', quantity: 1 }, OWNER);
    const listed = (await call(listCatalog, {}, OWNER)).result.products[0];
    expect(listed.imageVersion).toBe(v1 + 1); // stock change does not invalidate the photo
    expect((await call(getProductImages, { ids: [p.id, 999] }, OWNER)).result).toEqual([{ id: p.id, imageVersion: v1 + 1, image: img }]);
    expect((await call(getProductImages, { ids: ['x'] }, OWNER)).code).toBe('INVALID_INPUT');
    const noPhoto = await call(saveProduct, { id: p.id, name: 'Kopi', price: 1, image: null }, OWNER);
    expect(noPhoto.result.hasImage).toBe(0);
  });

  it('records a movement for every stock change', async () => {
    const cat = await call(saveCategory, { name: 'Drinks' }, OWNER);
    const p = await product({ initialStock: 10, categoryId: cat.result.id });
    expect(p.stock).toBe(10);
    expect((await call(adjustStock, { productId: p.id, mode: 'remove', quantity: 3 }, OWNER)).result.stock).toBe(7);
    expect((await call(adjustStock, { productId: p.id, mode: 'set', quantity: 20 }, OWNER)).result.stock).toBe(20);
    expect((await call(adjustStock, { productId: p.id, mode: 'remove', quantity: 100 }, OWNER)).code).toBe('OUT_OF_STOCK');
    const moves = await call(listStockMovements, { productId: p.id }, OWNER);
    expect(moves.result.map((m) => [m.type, m.quantity])).toEqual([['adjustment', 13], ['adjustment', -3], ['purchase', 10]]);
    const catalog = await call(listCatalog, {}, OWNER);
    expect(catalog.result.categories).toHaveLength(1);
    expect(catalog.result.products[0].stock).toBe(20);
  });
});

describe('checkout', () => {
  beforeEach(ownerWithStore);

  it('sells, takes stock, numbers the receipt and computes change', async () => {
    const kopi = await product({ initialStock: 5 });
    const teh = await product({ name: 'Teh', price: 8000, trackStock: false });
    const r = await call(checkout, sale([{ productId: kopi.id, quantity: 2 }, { productId: teh.id, quantity: 1 }], { method: 'cash', amount: 50000 }), OWNER);
    expect(r.ok).toBe(true);
    expect(r.result).toMatchObject({ status: 'completed', subtotal: 38000, total: 38000, paid: 50000, change: 12000 });
    expect(r.result.receiptNumber).toMatch(/^\d{8}-0001$/);
    expect(r.result.items.map((i) => i.productName)).toEqual(['Kopi', 'Teh']);
    expect(r.result.payments).toEqual([{ method: 'cash', amount: 38000, referenceNumber: null }]);
    const report = (await call(dailyReport, {}, OWNER)).result;
    expect(report.byMethod).toEqual([{ method: 'cash', count: 1, amount: 38000 }]); // change is not revenue
    const catalog = await call(listCatalog, {}, OWNER);
    expect(catalog.result.products.find((p) => p.id === kopi.id).stock).toBe(3);
  });

  it('a repeated request returns the same sale (no double stock-out)', async () => {
    const kopi = await product({ initialStock: 5 });
    const req = sale([{ productId: kopi.id, quantity: 1 }]);
    const a = await call(checkout, req, OWNER);
    const b = await call(checkout, req, OWNER);
    expect(b.result.id).toBe(a.result.id);
    const catalog = await call(listCatalog, {}, OWNER);
    expect(catalog.result.products[0].stock).toBe(4);
  });

  it('refuses when stock is short, underpaid, or the cart is empty', async () => {
    const kopi = await product({ initialStock: 1 });
    expect((await call(checkout, sale([{ productId: kopi.id, quantity: 2 }]), OWNER)).code).toBe('OUT_OF_STOCK');
    expect((await call(checkout, sale([{ productId: kopi.id, quantity: 1 }], { method: 'cash', amount: 100 }), OWNER)).code).toBe('UNDERPAID');
    expect((await call(checkout, sale([]), OWNER)).code).toBe('EMPTY_CART');
    expect((await call(checkout, sale([{ productId: kopi.id, quantity: 1 }], { method: 'card' }), OWNER)).code).toBe('INVALID_INPUT');
  });

  it('uses database prices and applies a capped discount; non-cash pays exact', async () => {
    const kopi = await product({ initialStock: 5 });
    const r = await call(checkout, { ...sale([{ productId: kopi.id, quantity: 1, unitPrice: 1 }], { method: 'qris', amount: 1 }), discount: 5000 }, OWNER);
    expect(r.result).toMatchObject({ subtotal: 15000, discount: 5000, total: 10000, paid: 10000, change: 0 });
  });

  it('rolls back a checkout that crashed half-way, only once', async () => {
    const kopi = await product({ initialStock: 5 });
    await db.run(sql`INSERT INTO sales (client_key, cashier_id, subtotal, total, paid, status, created_at)
                     VALUES ('crashed-key', 100, 30000, 30000, 30000, 'pending', 1)`);
    const { id: saleId } = await db.get(sql`SELECT id FROM sales WHERE client_key = 'crashed-key'`);
    await db.run(sql`UPDATE products SET stock = stock - 2 WHERE id = ${kopi.id}`);
    await db.run(sql`INSERT INTO stock_movements (product_id, type, quantity, reference_type, reference_id, created_at)
                     VALUES (${kopi.id}, 'sale', -2, 'sale', ${saleId}, 1)`);
    expect(await rollbackStalePending()).toBe(1);
    expect(await rollbackStalePending()).toBe(0);
    const p = await db.get(sql`SELECT stock FROM products WHERE id = ${kopi.id}`);
    expect(p.stock).toBe(5);
    expect((await db.get(sql`SELECT status FROM sales WHERE id = ${saleId}`)).status).toBe('failed');
  });
});

describe('history, report, receipt', () => {
  beforeEach(ownerWithStore);

  it('cashiers only see their own sales', async () => {
    await addCashier();
    const kopi = await product({ initialStock: 10 });
    const own = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }]), CASHIER);
    const boss = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }]), OWNER);
    expect((await call(listSales, {}, CASHIER)).result.map((s) => s.id)).toEqual([own.result.id]);
    expect((await call(listSales, {}, OWNER)).result).toHaveLength(2);
    expect((await call(getSale, { id: boss.result.id }, CASHIER)).code).toBe('NOT_FOUND');
    expect((await call(dailyReport, {}, CASHIER)).code).toBe('FORBIDDEN');
  });

  it('daily report adds up today', async () => {
    const kopi = await product({ initialStock: 10 });
    const teh = await product({ name: 'Teh', price: 5000, trackStock: false });
    await call(checkout, sale([{ productId: kopi.id, quantity: 2 }]), OWNER);
    await call(checkout, sale([{ productId: teh.id, quantity: 1 }], { method: 'transfer' }), OWNER);
    const r = (await call(dailyReport, {}, OWNER)).result;
    expect(r).toMatchObject({ count: 2, gross: 35000, net: 35000, discount: 0, cancelled: 0 });
    expect(r.byMethod).toEqual([{ method: 'cash', count: 1, amount: 30000 }, { method: 'transfer', count: 1, amount: 5000 }]);
    expect(r.topProducts[0]).toMatchObject({ name: 'Kopi', quantity: 2, amount: 30000 });
    expect(r.week).toHaveLength(7);
    expect(r.week[6]).toMatchObject({ date: r.date, amount: 35000, count: 2 });
  });

  it('sends the receipt to the chat, and explains when the bot may not message', async () => {
    const kopi = await product({ initialStock: 10 });
    const s = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }]), OWNER);
    expect((await call(sendReceipt, { id: s.result.id }, OWNER)).result.sent).toBe(true);
    const msg = apiCalls.find((c) => c.method === 'sendMessage');
    expect(msg.params.chat_id).toBe(100);
    expect(msg.params.text).toContain('Toko Maju');
    expect(msg.params.text).toContain('Rp 15.000');
    apiBehavior.sendMessage = () => ({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' });
    expect((await call(sendReceipt, { id: s.result.id }, OWNER)).code).toBe('CHAT_NOT_ALLOWED');
  });
});

describe('Telegram failures', () => {
  beforeEach(ownerWithStore);

  it('receipts: a Telegram outage or a wrong bot token is a clear error, not "internal error"', async () => {
    const kopi = await product({ initialStock: 5 });
    const s = await call(checkout, sale([{ productId: kopi.id, quantity: 1 }]), OWNER);
    for (const code of [401, 429, 502]) {
      apiBehavior.sendMessage = () => ({ ok: false, error_code: code, description: 'Unauthorized' });
      expect((await call(sendReceipt, { id: s.result.id }, OWNER)).code).toBe('TELEGRAM_UNAVAILABLE');
    }
  });

  it('invite links: no orphan invite is left when Telegram cannot be reached', async () => {
    clearBotUsername();
    apiBehavior.getMe = () => ({ ok: false, error_code: 401, description: 'Unauthorized' });
    expect((await call(createInvite, { role: 'cashier' }, OWNER)).code).toBe('TELEGRAM_UNAVAILABLE');
    expect((await db.get(sql`SELECT count(*) AS n FROM invites`)).n).toBe(0);
  });
});
