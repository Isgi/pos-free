# Data

Source of truth: `tgcloud/schema.js`. One bot = one store = one database (no `store_id`).

**Rules:** the store time zone is a fixed offset in minutes (`tz_offset`, no daylight saving; Indonesia has none); times = unix seconds (INTEGER); money = whole rupiah (INTEGER); booleans = 0/1;
quantities = REAL rounded to 3 decimals; no foreign keys (integrity in `tgcloud/lib/`);
products are never deleted (`is_active = 0`). Queries use raw `sql` with camelCase aliases.

| Table | Purpose | Key columns |
|---|---|---|
| `users` | everyone who opened the app | `id` = Telegram user id, `name`, `username`, `lang` |
| `store` | the store profile (one row, `id = 1`) | `name`, `address`, `phone`, `currency` (IDR), `tz_offset` (minutes, WIB 420), `logo`, `receipt_footer`, `report_hour` (local hour of summary + backup, NULL = off), `low_stock_at` (0 = off), `backup_enabled`, `stock_enabled` (0 = the store does not count stock at all) |
| `members` | who may use the store | `user_id` PK, `role` owner\|admin\|cashier, `status` active\|inactive, `invited_by` |
| `invites` | staff invite links | `token` PK, `role`, `created_by`, `expires_at`, `used_by`, `used_at` |
| `categories` | product groups | `name`, `sort`, `is_active` |
| `products` | what is sold | `price`, `cost_price`, `unit`, `sku`, `barcode`, `image` (`tg:<file_id>` Telegram file, data URL, or `/img/…` R2), `image_version` (+1 per photo change), `track_stock`, `stock`, `is_active` |
| `stock_movements` | every stock change (history) | `product_id`, `type` sale\|purchase\|adjustment\|return, `quantity` (signed), `reference_type/id` (sale), `user_id`, `note` |
| `sales` | one per checkout | `client_key` UNIQUE (idempotency), `receipt_number`, `cashier_id`, `subtotal`, `discount`, `tax`, `total`, `paid` (cash given), `change_due`, `status` pending\|completed\|failed |
| `sale_items` | lines of a sale | `product_name`, `unit_price` (snapshots), `quantity`, `subtotal` |
| `payments` | how a sale was paid | `method` cash\|transfer\|qris, `amount` (= sale total, not cash given), `reference_number` |
| `kv_store` | Cloudflare only: key-value (`store:owner`, `rcpt:<YYYYMMDD>`, `daily:summary|backup:<date>`, `bot:commands:v2`, `health:cron:<task>`, `health:backup`) | `key`, `value` (JSON), `expires_at` |

Invariants (keep them true in every change):
- `products.stock` changes only together with a `stock_movements` row (`changeStock()`, checkout).
- Report revenue = `sum(sales.total)` / `sum(payments.amount)` of `completed` sales.
- `sales.status = 'pending'` only while a checkout runs; older than 10 min = crashed → rolled back.

## Changing the schema

1. Add the column/table/index in `tgcloud/schema.js` (additive only; drops need `.deprecated()` and
   the user's OK).
2. Telegram: `npm run deploy:telegram`, then `npx tgcloud migrate --safe`.
3. Cloudflare: add `cloudflare/migrations/000N_<what>.sql` (next number) with the same change, e.g.
   `ALTER TABLE products ADD COLUMN note TEXT;` — never edit an applied migration. Then
   `npm run deploy:cloudflare` and `npm run cf:db`.
4. `npm test` — the migration-vs-schema test catches mismatches.

Migrations so far: `0001_init.sql`, `0002_notifications.sql` (store `report_hour`, `low_stock_at`, `backup_enabled`), `0003_stock_switch.sql` (store `stock_enabled`).

**Stock switch:** `store.stock_enabled = 0` makes every product behave as not tracked. All reads use the
`TRACKED` SQL fragment in `tgcloud/lib/catalog.js` (`track_stock = 1 AND stock_enabled`), never the raw
`products.track_stock` column. The raw column keeps each product's own choice, and is never overwritten
while the store switch is off (new products created then get 0).

Read data by hand (Cloudflare): `npx wrangler d1 execute DB --remote --command "SELECT …"`.
