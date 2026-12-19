# Debugging

Work in this order: **reproduce → read the error code → read logs → smallest fix → test → deploy**.
Never guess-and-redeploy repeatedly; ask the user for a screenshot of the message they see.

## 1. Where to see what happened

First ask the owner to send `/sistem` to the bot and share a screenshot (✅ / ⚠️ / ❌ per part:
database, bot, webhook, photo storage, background jobs, stuck checkouts, backup).

| Platform | Live logs | Run one endpoint by hand | Database |
|---|---|---|---|
| Telegram Serverless | `npx tgcloud run endpoints/<name> '<json5>' --ctx '{ initData: { user: { id: <tg id> } } }'` prints `console.*` | same | via an endpoint or `tgcloud run` of a small task |
| Cloudflare | `npx wrangler tail` (keep running while the user taps) | `npm run cf:dev` locally + `.dev.vars` | `npx wrangler d1 execute DB --remote --command "SELECT …"` |
| Front-end | Telegram Desktop → *Inspect*; or `npm run dev` in a browser | — | localStorage `catalog:v2`, `printer`, `lang`; IndexedDB `pos-images` |

The message on screen comes from `error.<CODE>` in `src/locales/*.json`; search the code for the
same `CODE` (`fail('CODE'` in `tgcloud/`) to find where it is thrown.

## 2. Symptom → cause → fix

| Symptom (what the user sees) | Likely cause | Check / fix |
|---|---|---|
| "Open this app from Telegram" | `UNAUTHORIZED`: opened outside Telegram; Mini App open > 24 h (Cloudflare); wrong `BOT_TOKEN` | Reopen from the bot. Cloudflare: `npx wrangler secret list`; user re-runs `npx wrangler secret put BOT_TOKEN` |
| Endless spinner / generic error on open | back-end not deployed or tables missing | Telegram: `npx tgcloud status`, `npx tgcloud migrate --safe`. Cloudflare: `npx wrangler d1 migrations list DB --remote`, `npm run cf:db` |
| `NOT_CONFIGURED` | Cloudflare `BOT_TOKEN` secret missing | user: `npx wrangler secret put BOT_TOKEN` |
| "No access yet" for the real owner | someone else opened first | `setOwner` (see `skills/pos-free/SKILL.md` → Staff) |
| Invite link opens the bot but not the app | Main Mini App not set in BotFather | BotFather → Bot Settings → Configure Mini App |
| `INVITE_INVALID` | used or older than 24 h | make a new link |
| Bot doesn't answer messages (Cloudflare) | webhook missing/secret changed | `npm run cf:telegram -- <url>` |
| Receipt "send to chat" fails, `CHAT_NOT_ALLOWED` | user never started the bot | open the bot chat, press Start |
| `TELEGRAM_UNAVAILABLE` on receipts or invite links | Telegram down / rate limited, or **wrong `BOT_TOKEN`** (Bot API 401, see `wrangler tail` for `Telegram refused: 401`) | wait; if it persists on Cloudflare re-set the secret: `npx wrangler secret put BOT_TOKEN` |
| No daily summary / backup / low-stock alert | owner never started the bot; `report_hour` off; hour not reached (store local time); already sent today | owner presses Start in the bot chat; check Store settings → *Messages from the bot*; logs: `notify owner … failed`. Cloudflare re-send today: `npx wrangler d1 execute DB --remote --command "DELETE FROM kv_store WHERE key LIKE 'daily:%'"` |
| `/sistem` limits: "not connected" | `CF_ACCOUNT_ID`/`CF_API_TOKEN` secrets missing | `skills/pos-free/SKILL.md` step B8 |
| `/sistem` limits: "not authorized" / "no data" | token lacks *Account Analytics: Read*, or wrong account ID | new token; `npx wrangler whoami` for the ID; `npx wrangler secret put CF_API_TOKEN` (user types) |
| `/laporan` says only owner/admin | sender is a cashier or not a member | expected; owner/admin only |
| Bot commands don't show in the menu | menu registered once on first message | send any message to the bot; Cloudflare: `DELETE FROM kv_store WHERE key = 'bot:commands:v2'` |
| Sales on the wrong day / summary at the wrong hour | store time zone came from a phone with a wrong clock/zone at setup | after the user's OK set minutes east of UTC (WIB 420, WITA 480, WIT 540): Cloudflare `npx wrangler d1 execute DB --remote --command "UPDATE store SET tz_offset = 480 WHERE id = 1"`; Telegram: a one-off task with the same `db.run` |
| Backup never arrives (large store, Cloudflare Free) | the daily job needs more than the Free plan's 10 ms CPU per cron run, or the file is over 50 MB (the owner gets a message for that) | turn the backup off in Store settings, or use Workers Paid ($5/month, CPU 30 s) |
| Product photo missing | Telegram file download failed (logs: `photo download failed`) | save the photo again in the product form |
| Need to restore data | — | Cloudflare: `node scripts/backup-to-sql.mjs pos-backup-<date>.json > restore.sql`, then (after the user's OK) `npx wrangler d1 execute DB --remote --file restore.sql`. Telegram Serverless: not automated yet |
| Printer: `NO_WRITABLE_CHARACTERISTIC` / not found | not BLE, or unknown service UUID | Printer → Advanced → service UUID; `docs/guide/09-printer.md` |
| Everything shows "Sold out" after switching *Count stock* on | products still have stock 0 | set each product's stock (Product → Stock box), or turn *Track stock* off for products you don't count |
| `STOCK_OFF` | the store's *Count stock* switch is off | turn it on in Store settings |
| `OUT_OF_STOCK` but stock looks fine | cached catalog is old, or someone sold it meanwhile | the app refreshes the catalog after this error; check `stock_movements` for the product |
| `PRICE_CHANGED` | a price was edited while the cart was open | the app reloads prices and goes back to the cart; pay again |
| `IN_PROGRESS` | first attempt still saving / crashed | wait; after 10 min `reconcilePending` cancels it and the next tap works |
| Sale missing after a network error | — | cannot double-sell: retry uses the same `clientKey`; check History |
| Old colors/screens after deploy | Telegram cached the old build | close and reopen the Mini App; deploy actually ran? (`npx tgcloud status` / `npx wrangler deployments list`) |
| Error 1102 / 1027 (Cloudflare) | CPU limit / 100k requests per day | look for loops or heavy work; wait until midnight UTC or upgrade |
| `D1_ERROR: too many SQL variables` | > 100 bound values in one query | split with `chunkRows()` / smaller `IN` lists |
| "Too many API requests by single Worker invocation" | > 50 D1 queries in one request | remove queries in loops (see `BACKEND.md` → Limits) |
| `push` rejected: cloud changed (Telegram) | deployed from another machine | `npx tgcloud pull`, then push |

## 3. Fixing safely

1. Write a failing test first when possible (`tests/backend.test.js`, `tests/cloudflare.test.js`).
2. Fix in the shared place (`tgcloud/lib/…`) so both platforms get it.
3. `npm test && npm run build`, then deploy to the user's platform and re-check the symptom.
4. Data repair (stock, owner, stuck sale) changes real data: show the exact SQL to the user,
   explain it in plain words, and run it only after an explicit OK.
