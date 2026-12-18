# Architecture

## Parts

```text
Telegram app (Android / iOS / Desktop)
  └─ Mini App  = src/ (React, built to dist/)
       │  Telegram Serverless: Telegram.WebApp.Serverless.call(name, input)
       │  Cloudflare:          POST /api/<name>, header "Authorization: tma <initData>"
       ▼
  Back-end     = tgcloud/endpoints/<name>.js  (same code on both platforms)
       │  imports only `sdk` / `sdk/db` and tgcloud/lib/*
       ▼
  Database     = SQLite (Telegram Serverless DB, or Cloudflare D1)
```

| Platform | Hosts the Mini App | Runs endpoints | `sdk` comes from | Verifies Telegram login | Cron |
|---|---|---|---|---|---|
| Telegram Serverless | `https://app<id>.tgcloud.ai/` | the platform | the platform | the platform | `tgcloud.jsonc` → `schedules` |
| Cloudflare | Worker `dist/` via `ASSETS` | `cloudflare/worker.js` | `cloudflare/sdk/` (alias in `wrangler.toml`) | `cloudflare/initData.js` with `BOT_TOKEN` | `wrangler.toml` → `[triggers]` |

The front-end picks the transport in `src/lib/api.ts`: host ends with `.tgcloud.ai` → Serverless;
otherwise HTTP. Outside Telegram: demo data in `npm run dev`, an error in a real build.

## One request, step by step

1. A screen calls `api.<name>(input)` (`src/lib/api.ts`).
2. The platform (or the Worker) checks Telegram's signed init data. Bad/missing → `401 UNAUTHORIZED`.
3. `tgcloud/lib/auth.js` `endpoint(action, handler)`: saves the user, loads the member, checks
   `can(member, action)` from `tgcloud/lib/permissions.js`. Not allowed → `NOT_MEMBER` / `FORBIDDEN`.
4. The handler validates input (`tgcloud/lib/validate.js` → `INVALID_INPUT`), runs SQL, returns JSON.
5. Refusals are `EndpointError(message, { code })` → front-end `ApiError.code` → text `error.<code>`
   in `src/locales/*.json`. Any other exception → `INTERNAL` (details only in logs).

Response shape (both platforms): `{ ok: true, result }` or
`{ ok: false, error_type: 'ENDPOINT_ERROR' | 'UNAUTHORIZED' | 'INTERNAL' | …, description, parameters }`.

## Main flows

**Owner bootstrap.** `me` → no member → `claimOwnerIfFree` (`tgcloud/lib/store.js`): atomic
`kv.add('store:owner', userId)`; the winner gets an `owner` row. `needsSetup` until `setupStore`.

**Staff invite.** `createInvite(role)` → token (24 h, single use) → link
`https://t.me/<bot>?startapp=inv_<token>` (needs the bot's Main Mini App). Opening it: `App.tsx`
sees `start_param` → `redeemInvite` → one `UPDATE … WHERE used_by IS NULL AND expires_at > now`
claims it → member row. Owners/active members are never downgraded.

**Checkout** (`tgcloud/lib/sales.js`), duplicate-safe and stock-safe:
1. Same `clientKey` already exists → return that sale (`completed`), or `IN_PROGRESS` / `SALE_FAILED`.
2. Read prices/stock from DB (never from the client). If the screen's `expectedTotal` differs →
   `PRICE_CHANGED` (the app refreshes the catalog, which updates the cart). Check stock, payment (`UNDERPAID`).
3. Insert sale as `pending` (`ON CONFLICT (client_key) DO NOTHING`).
4. Insert items; **one** `UPDATE` reduces stock for all tracked lines or none (`OUT_OF_STOCK`);
   insert `sale` stock movements; insert payment (amount = sale total).
5. Receipt number `YYYYMMDD-NNNN` (`kv.incr('rcpt:<day>')`, store's local day); mark `completed`.
6. Any failure → `rollbackSale` (pending → failed, stock back, `return` movements).
   A crash leaves `pending`; `tasks/reconcilePending` rolls it back after 10 minutes.

The front-end keeps the same `clientKey` for retries after network/internal errors
(`needsNewSaleKey` in `src/lib/api.ts`), so a lost response never creates a second sale.

**Receipts.** `src/lib/receiptActions.ts`: printer path from `src/lib/printer.ts`
(`ble` / `chrome` print page / `chat`); text layout from `tgcloud/lib/receipt.js` (shared);
ESC/POS bytes from `src/lib/escpos.ts` (for printers the layout is built with `ascii: true`: accents/emoji are removed before aligning columns); chat = endpoint `sendReceipt` (bot message).

**Bot.** `handlers/message.js` → `lib/botCommands.js`: `/laporan` (report with ◀ ▶ day buttons and an
*Open the app* button), `/stok`, `/toko` (button menu) for store data; `/sistem` (owner: health and usage of the app, `lib/system.js`); `/help`. `handlers/callback_query.js` handles the day buttons.
Cloudflare: webhook `POST /telegram` (secret header, `message` + `callback_query`), registered by
`npm run cf:telegram`.

**Notifications and backup.** Checkout → `lib/notify.js` (low-stock alert to owners). Every 10 min
`tasks/dailyJobs.js` sends, after `store.report_hour` local time, the daily summary and then the
JSON backup (`lib/backup.js`) to the owners' chats; once per day each.

**Photos.** `saveProduct` stores photos on Telegram's file servers when the bot can message the
uploader (`lib/photos.js`, value `tg:<file_id>`); `getProductImages` downloads them and returns data
URLs; the app caches them in IndexedDB by `imageVersion`.

**Home screen.** `src/components/HomeScreen.tsx`: banner on the cashier screen and a row in Account
(`Telegram.WebApp.addToHomeScreen`, Telegram 8.0+).

## Code that is shared front-end ↔ back-end

`tgcloud/lib/money.js`, `time.js`, `receipt.js`, `permissions.js` are pure (no `sdk` import) and
imported by `src/`. Change them once; both sides follow.
