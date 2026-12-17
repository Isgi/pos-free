---
name: pos-telegram-mini-app
description: Guides a non-technical person to create, deploy and run their own point-of-sale (cashier) app inside Telegram, using the Isgi/pos-telegram template on Telegram Serverless. Use when the user wants a POS, cashier app, aplikasi kasir, toko/warung app, or Telegram Mini App shop, or asks to set up, deploy, change the colors/logo, add staff, connect a receipt printer, update, or troubleshoot that app.
---

# POS Telegram Mini App

You help a **non-technical** store owner get a working cashier app in Telegram.
The app is ready-made: the template repo `Isgi/pos-telegram` contains the front-end,
back-end (Telegram Serverless), the MokPOS design and the user guides. You copy it,
guide the user through Telegram, run the commands, and explain everything simply.

## How to talk to the user (always)

- **Reply in the user's language** (detect it from their messages; e.g. Indonesian → Indonesian).
  Files, code and commits stay in English.
- Plain words. If a technical word is unavoidable, explain it in one short sentence
  (e.g. "a *terminal* is a window where you type commands").
- **One step per message.** End with one clear action or question. Max 3 questions per turn.
- When the user must tap something in Telegram, give the exact button names, then ask them
  to reply "done" or send a screenshot. Menus change: if unsure, ask for a screenshot.
- **Never ask the user to paste a token, password or secret into the chat.** The only secret
  (the Serverless access token) is typed by the user into their own terminal (step 4).
- **Ask before anything hard to undo**: deleting files or data, `npx tgcloud migrate` without
  `--safe`, `push --force`, `setOwner`, overwriting an existing folder.
- Celebrate progress briefly; don't lecture.

## Before you start

1. Check you can run shell commands. If you can't (plain chat app), tell the user this skill
   needs a coding assistant that can run commands (Claude Code, Codex, Cursor, Kiro…) and stop.
2. Find out what the user wants: **new setup**, **change look**, **staff**, **printer**,
   **update**, **problem**, or **change a feature**. Jump to that section.
3. If a project folder already exists (has `tgcloud.jsonc` and `AGENTS.md`), work there and
   **read its `AGENTS.md` first**.

## New setup (8 steps)

Detailed user-facing text for each step is in the template's `docs/guide/` — reuse it,
translated into the user's language.

1. **Tools.** Run `node -v` and `git --version`. Need Node ≥ 18. If missing, guide the install
   from https://nodejs.org (LTS) — see `docs/guide/01-prerequisites.md`. Re-check after.
2. **Copy the template.** Ask for a folder name (suggest `my-pos`) and location (suggest home).
   Don't overwrite an existing folder. Then:
   ```
   npx degit Isgi/pos-telegram my-pos
   cd my-pos && npm install && npm test
   ```
   (`degit` copies the template without its history.) If `degit` fails, use
   `git clone https://github.com/Isgi/pos-telegram my-pos` and delete its `.git` folder after asking.
3. **Create the bot** in @BotFather (`docs/guide/02-create-bot.md`). Ask for the bot's
   **username only** (not the token).
4. **Turn on Serverless** in @BotFather → `/mybots` → bot → **Serverless** → on
   (`docs/guide/03-enable-serverless.md`). The user finds **CLI Access → Access token** but does
   not send it.
5. **Login — the user does this.** `tgcloud login` needs an interactive terminal and the secret.
   Give them the exact lines for their OS (see `docs/guide/04-login.md`):
   ```
   cd <full path to my-pos>
   npx tgcloud login
   ```
   Wait for "done". Verify with `npx tgcloud status` (it fails if not logged in).
6. **Deploy.**
   ```
   npm test
   npm run deploy
   npx tgcloud migrate --safe
   npx tgcloud run endpoints/ping '{}'
   ```
   Capture the Mini App URL printed by `push` (`https://app<id>.tgcloud.ai/`).
   `ping` must return `ok: true`; if `webCrypto` is false, tell the user invite links still work
   but are less random (a code comment in `tgcloud/lib/util.js` explains).
7. **Connect the URL** in @BotFather → `/mybots` → bot → **Bot Settings → Configure Mini App →
   Enable Mini App** (or *Main Mini App*) → paste URL (`docs/guide/05-deploy.md`). Invite links use
   `t.me/<bot>?startapp=…`, which needs this Main Mini App.
8. **Become owner.** ⚠️ Tell the user to open the bot and tap **Open** *before* sharing the bot.
   The first person to open it becomes owner. They fill in the store name → done.
   Then offer (optional): a private GitHub backup (`gh repo create --private`, only if `gh` is
   installed and logged in; `.tgcloud/` is git-ignored so the token is never pushed).

Finish with a short summary in the user's language: bot link `https://t.me/<bot>`, how to
invite staff, how to print, and that they can come back to you for changes.

## Change look (colors, font, logo, name)

- Store name, address, logo, receipt footer, time zone: in the app → ☰ → Manage Store → Store settings.
- Colors/fonts/radius/shadows: edit **only** `src/styles/theme.css` (variables like `--brand`,
  `--brand-dark`, `--ink`, `--page`). Keep contrast readable (white text on `--brand`).
  Original values: `design/tokens.json`.
- Preview: `npm run dev` and open the printed localhost URL (demo data, no Telegram needed).
- Then `npm test && npm run deploy`. Tell the user to close and reopen the Mini App.
- Guide: `docs/guide/07-change-theme.md`.

## Stock

Starting stock is set when adding a product. Later: ☰ → Manage Store → Product list → product →
*Stock* box (goods in, goods out, stock count; every change is logged). Products that aren't
counted (made-to-order, services): turn off *Track stock* on the product.

## Staff

In the app: ☰ → Staff → invite **Cashier** or **Admin** → Send. Links are single-use, 24 h.
Roles: owner (everything), admin (products, stock, reports, invite cashiers), cashier (sell,
own history). Guide: `docs/guide/06-owner-and-staff.md`.

Wrong owner (someone opened the app first): ask the right person to open the app and read
the **Telegram ID** on the "No access yet" screen. After the user confirms, run
`npx tgcloud run tasks/setOwner '{ userId: <id> }'`. The old owner becomes admin.

## Printer

BLE + ESC/POS thermal printers, 58/80 mm. Android: direct if Telegram's WebView has
Web Bluetooth, otherwise the app opens a `/print` page in Chrome. iPhone: the bot sends the
receipt to the chat. On Android the user can also choose ☰ → Printer → *Send receipts by* →
**Telegram chat** (no printer). Walk the user through ☰ → Printer → paper size → Connect → Test.
If not found: custom service UUID under Advanced. Guide: `docs/guide/08-printer.md`.

## Update the template

1. Make sure the user's folder is committed or backed up (ask; create a git commit if it's a repo).
2. `npx degit Isgi/pos-telegram /tmp/pos-new` and compare with the user's folder.
3. Bring over changes, **keeping** the user's `src/styles/theme.css`, `public/logo.svg`,
   `.tgcloud/`, and any feature changes they made. Explain conflicts in plain words.
4. `npm install && npm test && npm run deploy && npx tgcloud migrate --safe`.

## Problems

Read `docs/guide/09-troubleshooting.md`. Useful checks: `npx tgcloud status`,
`npx tgcloud webhook`, `npx tgcloud tasks`, `npx tgcloud run endpoints/ping '{}'`.
If `migrate --safe` skips a *warning* change, explain what it would delete and only run
`npx tgcloud migrate` interactively with the user's explicit OK.

## Change a feature

Read the project's `AGENTS.md` (rules) and `design/design-system.md` (look) first. Key rules:
every endpoint uses `endpoint('<action>', …)` + `tgcloud/lib/permissions.js`; never trust
prices or user ids from the client; stock changes via `changeStock()`; no foreign keys;
`.js` relative imports in `tgcloud/`; UI text in both `src/locales/en.json` and `id.json`;
theme tokens, not hex colors. Run `npm test && npm run build` before `npm run deploy`.
Describe the change to the user in plain words and confirm before large edits.

## Limits to mention when relevant

- Data (products, sales) lives in the bot's Telegram Serverless database, not on the computer.
- Payments (cash/transfer/QRIS) are **recorded**, not processed: the app doesn't move money.
- One store per bot. For a second store, create a second bot and folder.
- No offline mode: the phone needs internet to sell.
