---
name: pos-free
description: Guides a non-technical person to create, deploy and run their own free point-of-sale (cashier) app inside Telegram, using the Isgi/pos-free template, deployed to Telegram Serverless or Cloudflare (Workers + D1, optional R2). Use when the user wants a POS, cashier app, aplikasi kasir, toko/warung app, or Telegram Mini App shop, or asks to set up, deploy, move, change the colors/logo, add staff, manage stock, connect a receipt printer, update, or troubleshoot that app.
---

# POS Free — cashier app in Telegram

You help a **non-technical** store owner get a working cashier app in Telegram, for free.
The template repo `Isgi/pos-free` contains the Mini App front-end, one back-end that runs on
**Telegram Serverless** or **Cloudflare**, the MokPOS design and user guides. You copy it, guide the
user through Telegram (and Cloudflare), run the commands, and explain everything simply.

## How to talk to the user (always)

- **Reply in the user's language** (detect it from their messages; e.g. Indonesian → Indonesian).
  Files, code and commits stay in English.
- Plain words. If a technical word is unavoidable, explain it in one short sentence
  (e.g. "a *terminal* is a window where you type commands").
- **One step per message.** End with one clear action or question. Max 3 questions per turn.
- When the user must tap something (Telegram, Cloudflare), give the exact button names, then ask
  them to reply "done" or send a screenshot. Menus change: if unsure, ask for a screenshot.
- **Never ask the user to paste a token, password or secret into the chat.** Secrets are typed by
  the user into their own terminal: `npx tgcloud login` (Telegram) or
  `npx wrangler secret put BOT_TOKEN` (Cloudflare). If they paste one anyway, tell them to revoke it
  (BotFather → `/revoke` for the bot token) and not to reuse it.
- **Ask before anything hard to undo**: deleting files or data, `npx tgcloud migrate` without
  `--safe`, `push --force`, `setOwner`, overwriting a folder, enabling R2 (needs a payment method).
- Celebrate progress briefly; don't lecture.

## Before you start

1. Check you can run shell commands. If you can't (plain chat app), tell the user this skill
   needs a coding assistant that can run commands (Claude Code, Codex, Cursor, Kiro…) and stop.
2. Find out what the user wants: **new setup**, **change look**, **staff**, **stock**,
   **printer**, **update**, **problem**, **move to the other platform**, or **change a feature**.
3. If a project folder already exists (has `AGENTS.md`, `wrangler.toml`, `tgcloud.jsonc`), work
   there and **read its `AGENTS.md` first**. Find its platform: ask the user, or check `.tgcloud/credentials`
   (Telegram logged in) vs `npx wrangler whoami` + `npx wrangler deployments list` (Cloudflare). Don't rely on
   `database_id` in `wrangler.toml`: wrangler only writes it back in an interactive terminal.

## New setup

User-facing text for every step is in the template's `docs/guide/` — reuse it, translated.

1. **Tools.** Run `node -v` and `git --version`. Need Node ≥ **22.19** (wrangler and the tests need it; older versions fail with confusing errors). If missing, guide the install
   from https://nodejs.org (LTS) — `docs/guide/01-prerequisites.md`. Re-check after.
2. **Copy the template.** Ask for a folder name (suggest `my-pos`; lowercase letters, digits, `-`)
   and location (suggest home). Don't overwrite an existing folder. Then:
   ```
   npx degit Isgi/pos-free my-pos
   cd my-pos && node scripts/update-template.mjs --init && npm install && npm test
   ```
   `--init` writes `.pos-free-version` (the template version), which later updates need.
   If `degit` fails: `git clone https://github.com/Isgi/pos-free my-pos`, then (after asking)
   delete its `.git` folder.
3. **Create the bot** in @BotFather (`docs/guide/02-create-bot.md`). Ask for the bot's
   **username only**.
4. **Choose the platform** — ask once, explain with `docs/guide/03-choose-platform.md`:
   - **Telegram Serverless**: only Telegram; Telegram must approve Serverless for the bot.
   - **Cloudflare**: free account, available now; needs the bot token (typed by the user).
   If the user doesn't know, check whether BotFather shows **Serverless** for their bot; if not,
   recommend Cloudflare. Then follow **A** or **B**.

### A. Telegram Serverless (`docs/guide/04-deploy-telegram.md`)

A1. User turns on **Serverless** in @BotFather → bot → Serverless, and finds
    **CLI Access → Access token** (does not send it).
A2. **The user** runs in their own terminal (give exact lines for their OS):
    ```
    cd <full path to my-pos>
    npx tgcloud login
    ```
    Wait for "done". Verify with `npx tgcloud fetch` (fails if not logged in).
A3. You run:
    ```
    npm test
    npm run deploy:telegram
    npx tgcloud migrate --safe
    npx tgcloud run endpoints/ping '{}'
    ```
    Capture the Mini App URL printed by `push` (`https://app<id>.tgcloud.ai/`). `ping` must
    return `ok: true`.

### B. Cloudflare (`docs/guide/05-deploy-cloudflare.md`)

B1. User creates a free account at https://dash.cloudflare.com/sign-up (no card).
B2. **Give the Worker and database their own name** (two shops in one Cloudflare account must not share
    it): in `wrangler.toml` change `name = "pos-free"` and `database_name = "pos-free"` to the folder
    name, e.g. `my-pos` (lowercase letters, digits, `-`). The name becomes part of the address.
B3. Run `npx wrangler login` — a browser opens; the user taps **Allow**. Check with
    `npx wrangler whoami`.
B4. **Photos:** default is D1 (free, no card). Only if the user wants R2: confirm they have added
    a payment method in Cloudflare, then uncomment the `[[r2_buckets]]` block in `wrangler.toml`.
B5. You run:
    ```
    npm test
    npm run deploy:cloudflare
    npm run cf:db
    ```
    `deploy` creates the D1 database (and R2 bucket) automatically. In a terminal without a keyboard
    wrangler may not write the id back into `wrangler.toml`; that is fine, it finds the database by
    `database_name`. If deploy says the database does not exist, run
    `npx wrangler d1 create <database_name>`, put the printed `database_id` under `[[d1_databases]]`
    and deploy again. If it asks for a **workers.dev subdomain**, have the user pick one in the
    dashboard (Workers & Pages) and re-run. Capture the URL `https://<name>.<subdomain>.workers.dev`.
    `cf:db` must apply `0001_init.sql` (or say "No migrations to apply").
B6. **The user** runs in their own terminal:
    ```
    cd <full path to my-pos>
    npx wrangler secret put BOT_TOKEN
    ```
    and pastes the bot token from BotFather. Wait for "done".
B7. **Only after step 6 below** (the owner has opened the app once): you run
    `npm run cf:telegram -- https://<name>.<subdomain>.workers.dev`. It creates the webhook secret,
    registers the bot webhook and the **Open** menu button, and prints the bot username. Doing it last
    means a stranger who finds the bot first can't become the owner. If it fails with 500
    `NOT_CONFIGURED`, B6 wasn't done.
B8. **Usage meters (recommended).** Lets `/sistem` and the daily summary show the free-plan limits
    (requests, CPU, D1 rows, R2 operations) and warn at 80%. Without it the app works, the meters
    say "not connected".
    - You: `npx wrangler whoami` → copy the Account ID, then
      `printf '%s' '<account id>' | npx wrangler secret put CF_ACCOUNT_ID` (not secret).
    - The user creates a token: dash.cloudflare.com → **Manage account → Account API tokens →
      Create Token → Custom token → Get started**. Name `pos-free usage`. Permissions: **Account ·
      Account Analytics · Read** (nothing else). Account resources: their account. **Create Token**,
      copy it.
    - **The user** runs in their terminal `npx wrangler secret put CF_API_TOKEN` and pastes it.
      Never ask for the token in chat. It can only read statistics.
    - Check: owner sends `/pemakaian` (or `/sistem` → 📈) to the bot. An error like
      "not authorized" means the permission or the account is wrong; make a new token.
    The user can also ask for this later ("connect Cloudflare usage").

### Both platforms

5. **Main Mini App** in @BotFather → `/mybots` → bot → **Bot Settings → Configure Mini App →
   Enable Mini App** (or *Main Mini App*) → paste the URL (`docs/guide/06-open-app.md`).
   Staff invite links (`t.me/<bot>?startapp=…`) need this.
6. **Become owner.** ⚠️ The user must open the bot and tap **Open** *before* sharing the bot —
   the first person to open it becomes owner. They fill in the store name → done.
7. Optional: a **private** GitHub backup (`gh repo create --private`, only if `gh` is installed and
   logged in). `.tgcloud/`, `.wrangler/` and `.dev.vars` are git-ignored.

Finish with a short summary in the user's language: bot link `https://t.me/<bot>`, the platform,
how to invite staff, add stock and print, and that they can come back to you for changes.

## Deploying again (any change)

`npm test`, then `npm run deploy:telegram` or `npm run deploy:cloudflare` (match the platform).
After a schema change: `npx tgcloud migrate --safe` (Telegram) or a new file in
`cloudflare/migrations/` + `npm run cf:db` (Cloudflare) — see `AGENTS.md`.
Tell the user to close and reopen the Mini App.

## Change look (colors, font, logo, name)

- Store name, address, logo, receipt footer: in the app → ☰ → Manage Store → Store settings. The time
  zone is taken from the owner's phone at setup (no picker). Wrong zone (sales on the wrong day,
  summary at the wrong hour): fix it with SQL, see `docs/spec/DEBUGGING.md`.
- Colors/fonts/radius/shadows: edit **only** `src/styles/theme.css` (`--brand`, `--brand-dark`,
  `--ink`, `--page`, …). Keep white text readable on `--brand`. Originals: `design/tokens.json`.
- Preview: `npm run dev` and open the localhost URL (demo data, no Telegram needed). Then deploy.
- Guide: `docs/guide/08-change-theme.md`.

## Stock

Stock counting is **optional**: ask early whether the shop wants to count stock (many warungs and
service shops don't). If not: ☰ → Manage Store → Store settings → *Count stock* off (all products always
sellable, no "Sold out", no stock UI). It can be switched on later; each product keeps its own choice.

Starting stock is set when adding a product. Later: ☰ → Manage Store → Product list → product →
*Stock* box (goods in, goods out, stock count; every change is logged). Products that aren't
counted (made-to-order, services): turn off *Track stock* on the product.

## Bot messages, commands, backup, home screen

- Owners get low-stock alerts, a daily summary and a daily backup file in the bot chat. Settings:
  ☰ → Manage Store → Store settings → *Messages from the bot*. The owner must press **Start** in the
  bot chat once. Store data (owner/admin): `/toko` (buttons), `/laporan`, `/stok`. App (owner only): `/sistem` (health ✅⚠️❌ and usage: database, photo storage, R2, backup). `/help`. When the user reports a problem, ask for a `/sistem` screenshot first.
- **Restore** (Cloudflare) from a `pos-backup-<date>.json` the user sends you — only after their OK:
  `node scripts/backup-to-sql.mjs <file> > restore.sql` then `npx wrangler d1 execute DB --remote --file restore.sql`.
- Product photos are stored on Telegram's servers automatically when possible (no setup).
- *Add to home screen* is offered on the cashier screen and in ☰ → Account.
- Guide: `docs/guide/07-owner-and-staff.md`.

## Staff

In the app: ☰ → Staff → invite **Cashier** or **Admin** → Send. Links are single-use, 24 h.
Roles: owner (everything), admin (products, stock, reports, invite cashiers), cashier (sell,
own history). Guide: `docs/guide/07-owner-and-staff.md`.

Wrong owner (someone opened the app first): the right person opens the app and reads the
**Telegram ID** on the "No access yet" screen. After the user confirms:
- Telegram: `npx tgcloud run tasks/setOwner '{ userId: <id> }'`
- Cloudflare: `npx wrangler d1 execute DB --remote --command "UPDATE members SET role='admin' WHERE role='owner'; INSERT INTO members (user_id, role, status, created_at) VALUES (<id>, 'owner', 'active', unixepoch()) ON CONFLICT (user_id) DO UPDATE SET role='owner', status='active'; INSERT INTO kv_store (key, value) VALUES ('store:owner', '<id>') ON CONFLICT (key) DO UPDATE SET value=excluded.value;"`

## Printer

BLE + ESC/POS thermal printers, 58/80 mm. Android: direct if Telegram's WebView has Web Bluetooth,
otherwise the app opens a `/print` page in Chrome. iPhone: the bot sends the receipt to the chat.
On Android the user can also choose ☰ → Printer → *Send receipts by* → **Telegram chat**.
Walk the user through ☰ → Printer → paper size → Connect → Test. If not found: custom service UUID
under Advanced. Guide: `docs/guide/09-printer.md`.

## Move to the other platform

Possible any time (e.g. Telegram approves Serverless later). Data does **not** move automatically:
explain that products/staff must be re-entered, or offer a careful export/import of the tables after
confirming. Do the new platform's steps (A or B), then update the Main Mini App URL in BotFather.
Moving Cloudflare → Telegram: `npx tgcloud push` points the bot's webhook at Serverless again.

## Update the template

Updates keep the user's own edits (theme, logo, features they asked for). Never copy the new
template over their folder. Use `scripts/update-template.mjs`; it does a 3-way merge per file
(old template version, new template version, the user's file).

1. Ask the user to back up: if the folder is a git repo, `git add -A && git commit` first.
   Tell them in plain words that the update will not touch their data (the database is online).
2. Preview: `node scripts/update-template.mjs`. It changes nothing. Explain the report in plain
   words: *updated* (they never edited it), *merged* (both changed, no clash), *conflicts* (same
   lines changed), *kept* (they deleted or edited something the template removed).
   Also read `CHANGELOG.md` and tell them what is new and whether setup steps are needed.
3. If it says there is no `.pos-free-version` (folder made before this feature): find the template
   commit that matches their install date (`git clone https://github.com/Isgi/pos-free /tmp/t &&
   git -C /tmp/t log --before=<install date> -1 --format=%H`; ask them roughly when they started)
   and pass `--base <sha>`. A wrong older base only creates extra conflicts, never data loss.
4. With their OK: `node scripts/update-template.mjs --apply`. Originals are copied to
   `.pos-free-backup/<time>/` (restore a file from there if something goes wrong).
5. Conflicts: open each file with `<<<<<<<` markers, keep the user's change **and** the template's
   change, explain the choice plainly, and ask when unsure. For `*.pos-free-new` files (images),
   keep theirs unless they want the new one. Then delete the `.pos-free-new` files and run
   `node scripts/update-template.mjs --init <new sha printed by the script>`.
6. Follow the "Next steps" the script prints: `npm install`, `npm test`, database migration
   (`npm run cf:db` or `npx tgcloud migrate --safe`), `npm run cf:telegram -- <url>` when bot
   features changed, then deploy. If tests fail after merging, fix the merge before deploying.
7. Show a short summary: what changed for them, what was kept.

## Problems

Read `docs/guide/10-troubleshooting.md` (user view) and `docs/spec/DEBUGGING.md` (symptom → cause →
fix, logs, data repair). Checks:
- Telegram: `npx tgcloud status`, `npx tgcloud webhook`, `npx tgcloud run endpoints/ping '{}'`.
- Cloudflare: `npx wrangler whoami`, `npx wrangler deployments list`, `npx wrangler tail` (live logs
  while the user taps), `npx wrangler d1 migrations list DB --remote`, `npx wrangler secret list`.
If `migrate --safe` skips a *warning* change, explain what it would delete and only run
`npx tgcloud migrate` interactively with the user's explicit OK.

## Change a feature

Read the project's `AGENTS.md` (rules), `docs/spec/` (architecture, endpoints, tables, screens) and
`design/design-system.md` (look) first; finish with `docs/spec/CHANGE-CHECKLIST.md`. Key rules:
the back-end in `tgcloud/` must keep running on **both** platforms (only `sdk` features the
Cloudflare adapter supports); every endpoint uses `endpoint('<action>', …)` +
`tgcloud/lib/permissions.js` and is registered in `cloudflare/endpoints.js`; never trust prices or
user ids from the client; stay within 50 database queries per request; schema changes need a
Cloudflare migration; UI text in `src/locales/en.json` and `id.json`; theme tokens, not hex colors.
Run `npm test && npm run build` before deploying. Describe the change in plain words and confirm
before large edits.

## Limits to mention when relevant

- Data lives in the platform's database (Telegram Serverless or Cloudflare D1), not on the computer.
- Payments (cash/transfer/QRIS) are **recorded**, not processed: the app doesn't move money.
- One store per bot. For a second store, create a second bot and folder.
- At most 40 different products per sale. No offline mode.
- Cloudflare Free (per account): 100,000 requests/day, 5M D1 rows read and 100k written/day (reset 00:00 UTC), 500 MB per database, 10 ms CPU per request, 5 cron jobs (app uses 1); R2 10 GB, 1M Class A and 10M Class B operations/month. `/sistem` → 📈 shows them live once step B8 is done.
