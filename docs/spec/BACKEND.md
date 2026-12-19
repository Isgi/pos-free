# Back-end

All endpoints live in `tgcloud/endpoints/<name>.js`, wrapped in `endpoint('<action>', handler)`.
Permissions: `tgcloud/lib/permissions.js`. On Cloudflare every endpoint must also be listed in
`cloudflare/endpoints.js` (a test fails otherwise).

## Roles → actions

| Action | owner | admin | cashier |
|---|:-:|:-:|:-:|
| `store.update` | ✓ | | |
| `staff.manage` (role, on/off) | ✓ | | |
| `staff.read`, `staff.invite` | ✓ | ✓ (cashiers only) | |
| `catalog.write`, `stock.adjust`, `sale.readAll`, `report.read` | ✓ | ✓ | |
| `catalog.read`, `sale.create`, `receipt.send` | ✓ | ✓ | ✓ |

`inactive` members can do nothing. `null` action = any Telegram user (only `me`, `redeemInvite`).

## Endpoints

Input is a JSON object; money is whole rupiah (integer); times are unix seconds.

| Endpoint | Action | Input | Returns | Error codes |
|---|---|---|---|---|
| `ping` | — | `{}` | `{ ok, time, webCrypto }` | |
| `me` | any | `{}` | `{ user, member, store, permissions, invitableRoles, needsSetup }`; first caller becomes owner | `NO_USER` |
| `setupStore` | store.update | `name`*, `address`, `phone`, `tzOffset` (min, WIB 420), `receiptFooter`, `logo` (data URL / `null` remove / omit keep), `reportHour` (0–23 local, `null` = off), `lowStockAt` (0 = off), `backupEnabled`, `stockEnabled` (false = the store does not count stock) | store | `INVALID_INPUT` |
| `createInvite` | staff.invite | `role` (`admin`\|`cashier`) | `{ token, role, expiresAt, link }` | `FORBIDDEN`, `TELEGRAM_UNAVAILABLE` |
| `redeemInvite` | any | `token` or launch `start_param` `inv_<token>` | member (link must be unused, < 24 h, made by an active owner/admin) | `INVITE_INVALID`, `FORBIDDEN` (caller was turned off) |
| `listMembers` | staff.read | `{}` | members with name/username | |
| `updateMember` | staff.manage | `userId`*, `role`, `status` | member; turning off / demoting deletes their unused invites | `FORBIDDEN` (self/owner), `NOT_FOUND` |
| `listCatalog` | catalog.read | `{}` | `{ categories, products }` — **no photos**, `hasImage` + `imageVersion` | |
| `getProductImages` | catalog.read | `ids` (≤ 10) | `[{ id, imageVersion, image }]` — data URL (also for Telegram-stored photos, downloaded here) or `/img/<sha>.jpg` (R2) | `INVALID_INPUT` |
| `saveCategory` | catalog.write | `id` (edit), `name`*, `sort` | category | `NOT_FOUND` |
| `deleteCategory` | catalog.write | `id`* | `{ id }` (products become "no category") | |
| `saveProduct` | catalog.write | `id` (edit), `name`*, `price`*, `categoryId`, `costPrice`, `sku`, `barcode`, `unit`, `trackStock` (omit = keep), `image` (data URL), `initialStock` (create only) | product; photo goes to Telegram files when possible (see *Photos*) | `INVALID_INPUT`, `NOT_FOUND` |
| `deleteProduct` | catalog.write | `id`* | `{ id }` (soft delete) | |
| `adjustStock` | stock.adjust | `productId`*, `mode` (`add`\|`remove`\|`set`), `quantity`*, `note` | `{ productId, stock }` | `NOT_FOUND`, `OUT_OF_STOCK`, `STOCK_OFF` |
| `listStockMovements` | stock.adjust | `productId`*, `before` (id, paging) | 50 movements | |
| `checkout` | sale.create | `clientKey`* (8–64 `[A-Za-z0-9_-]`), `items`* `[{ productId, quantity }]` (≤ 40 products), `discount`, `note`, `expectedTotal` (total shown on screen), `payment`* `{ method: cash\|transfer\|qris, amount (cash given), reference }` | sale detail | `EMPTY_CART`, `TOO_MANY_LINES`, `PRICE_CHANGED`, `PRODUCT_UNAVAILABLE`, `OUT_OF_STOCK`, `UNDERPAID`, `IN_PROGRESS`, `SALE_FAILED`, `INVALID_INPUT` |
| `listSales` | sale.create | `from`, `to`, `before` | 30 completed sales (cashier: own only) | |
| `getSale` | sale.create | `id`* | sale detail (cashier: own only) | `NOT_FOUND` |
| `dailyReport` | report.read | `date` (`YYYY-MM-DD`, store local) | totals, `byMethod`, `topProducts`, `week` | `INVALID_INPUT` |
| `sendReceipt` | receipt.send | `id`* | `{ sent }` (bot message to the caller) | `NOT_FOUND`, `CHAT_NOT_ALLOWED`, `TELEGRAM_UNAVAILABLE` |

`*` = required. Platform-level errors: `UNAUTHORIZED` (no/old/forged init data), `INTERNAL`.
Cloudflare only: `NOT_CONFIGURED` (secret `BOT_TOKEN` missing), `BAD_REQUEST`, `NOT_FOUND` (unknown endpoint).
Every code above has a message `error.<CODE>` in `src/locales/en.json` and `id.json` (tested).

## Tasks and handlers

| Module | Runs | Notes |
|---|---|---|
| `tasks/reconcilePending.js` | every 10 min (both platforms) | rolls back `pending` sales older than 10 min, 5 per run |
| `tasks/dailyJobs.js` | every 10 min (Telegram: schedule `daily-jobs`; Cloudflare: after reconcile in the same cron) | from `store.report_hour` local time, once per day, **one job per run**: 1) summary message, 2) backup file, to active owners. Once-per-day via `kv.add('daily:<job>:<date>')` |
| `tasks/setOwner.js` | manual, Telegram: `npx tgcloud run tasks/setOwner '{ userId: 123 }'` | Cloudflare: SQL in `skills/pos-free/SKILL.md` |
| `handlers/message.js` | each private message to the bot | `lib/botCommands.js`: store data `/toko` (`/store`, button menu), `/laporan` (`/report`), `/stok` (`/stock`); app environment (owner, `system.read`) `/sistem` (`/system`, `/cek`, `/health`) and `/pemakaian` (`/usage`) from `lib/system.js`; `/help`, else a hint to tap *Open*. Registers the command menu once (`kv` `bot:commands:v2`) |
| `handlers/callback_query.js` | inline button presses | `rep:<YYYY-MM-DD>` under `/laporan` → edits the message to that day; `biz:report`/`biz:stock` (/toko) → new message; `sys:health`/`sys:usage` (/sistem, owner) → edits in place |

## /sistem (app health and usage)

`lib/system.js`. Platform facts come from `sdk.platform` (only Cloudflare's adapter exports it;
read through `import * as sdk` so Telegram Serverless, whose sdk has none, still loads).
Health: `SELECT` on `store`, `getMe`, `getWebhookInfo` (Cloudflare), R2 `list` (if bound),
`getFile` on one `tg:` photo, `kv` `health:cron:reconcilePending` (written by the task each run),
stuck `pending` sales > 15 min, `kv` `health:backup` `{at, bytes, delivered}` (written by
dailyJobs). Usage: D1 `meta.size_after` (Telegram: `PRAGMA page_count/page_size`, `?` if refused),
row counts, photos by storage, R2 objects/bytes (≤ 5 list pages).
Free-plan meters (Cloudflare only, `cloudflare/analytics.js`): with secrets `CF_ACCOUNT_ID` +
`CF_API_TOKEN` (Account Analytics: Read) one GraphQL Analytics call returns account-wide
`workersInvocationsAdaptive` (requests, errors, cpuTime p99 in µs), `d1AnalyticsAdaptiveGroups`
(rowsRead/rowsWritten today UTC) and `r2OperationsAdaptiveGroups` (this month, split into Class
A/B as in r2/pricing). ⚠️ at 80%, ❌ at 100%. `dailyJobs` appends a warning to the summary at 80%.
Limits live in `FREE_LIMITS`; update them when Cloudflare changes its plans.

## Bot messages, notifications, photos

All bot texts (EN/ID by the user's `language_code`) are in `tgcloud/lib/botText.js`; messages use `parse_mode: 'HTML'`.

| Feature | Code | Who / rules |
|---|---|---|
| Low-stock alert | `lib/notify.js` `alertLowStock()` after a completed checkout | owners; only when a product **crosses** `store.low_stock_at` (no repeats); never fails the sale |
| Daily summary | `tasks/dailyJobs.js` + `lib/report.js` `buildDailyReport()` (same as the Report screen) + low-stock list | owners, at `report_hour` |
| Daily backup | `lib/backup.js` `exportBackup()` → `sendDocument` `pos-backup-<date>.json` | owners, if `backup_enabled`; inline data-URL photos are left out. Restore (Cloudflare): `node scripts/backup-to-sql.mjs file.json > restore.sql` then `npx wrangler d1 execute DB --remote --file restore.sql` |
| `/laporan`, `/stok` | `lib/botCommands.js` | `report.read` / `stock.adjust` (owner, admin); others get a refusal |
| Photos on Telegram | `lib/photos.js` | `saveProduct` sends the photo to the uploader's chat (`sendPhoto`, silent), keeps `tg:<file_id>`, deletes the message. Bot can't message the user → photo stays a data URL. Order on Cloudflare: R2 (if bound) → Telegram → D1 |

The bot can message a user only after they started the bot or allowed it
(`requestWriteAccess`, asked when the owner saves notification settings).
Failures are logged (`console.warn`) and never break the request.

## `sdk` features allowed in `tgcloud/`

Only what `cloudflare/sdk/` implements: `db.run/all/get` with the `sql` tag; `kv.get/set/add/incr/delete`
(`cache` = `kv` on Cloudflare); `api.<method>` → `BotApiError` (top-level `InputFile` params are
uploaded as multipart; `api.getFileContent(file_id)`); `InputFile`; `EndpointError`.
Not allowed: query builder (`db.select…`), `tasks.enqueue`, `fetch` from `sdk`, JSON SQL functions
(`json_each` — not documented on Telegram Serverless), foreign keys, npm packages.

## Limits (design for the smallest platform: Cloudflare Free)

| Limit | Value | How the code stays under it |
|---|---|---|
| D1 queries + subrequests per request / cron run | 50 | no queries in loops; `IN ${inList(ids)}`; multi-row inserts; checkout ≈ 20 queries; worst cron run ≈ 27 (both tested); photos: 2 Bot API calls each, so `getProductImages` ≤ 10 |
| D1 bound values per query | 100 | `chunkRows()` for inserts; checkout ≤ 40 products (2 values per line in the stock update) |
| Worker CPU per request | 10 ms | no heavy loops; images resized in the browser |
| Row / value size | photo ≤ 60 KB data URL; D1 row ≤ 2 MB | `validate.image()` |
| Requests per day | 100,000 | static files don't hit the Worker (`run_worker_first` only for `/api`, `/telegram`, `/img`) |

## Cloudflare-only files

| File | Job |
|---|---|
| `cloudflare/worker.js` | router: `/api/<name>`, `/telegram` (webhook, header `X-Telegram-Bot-Api-Secret-Token`), `/telegram/setup` (header `X-Setup-Secret`), `/img/<key>`, assets; `scheduled()` |
| `cloudflare/sdk/{index,db,sql,env}.js` | the `sdk` adapter; `kv_store` table for kv |
| `cloudflare/initData.js` | HMAC check of init data, max age 24 h |
| `cloudflare/images.js` | if `IMAGES` (R2) is bound: data URL → R2 object, path stored in DB |
| `cloudflare/migrations/*.sql` | D1 schema; `0001_init.sql` generated by `npm run cf:migration` |
| `scripts/cf-telegram-setup.mjs` | new `WEBHOOK_SECRET`, then `/telegram/setup` |

Secrets (never in code or chat): `BOT_TOKEN` (user types `npx wrangler secret put BOT_TOKEN`),
`WEBHOOK_SECRET` (generated by `npm run cf:telegram`). Local dev: `.dev.vars` (git-ignored).
