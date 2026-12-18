# POS Free — a free cashier app inside Telegram

A ready-to-use **point-of-sale (cashier) app** that runs as a Telegram Mini App.
No server to rent. Deploy it for free to **[Telegram Serverless](https://core.telegram.org/bots/serverless)**
or **[Cloudflare](https://workers.cloudflare.com)** (Workers + D1, optional R2) — same app, same code.
Built for small shops, warungs and cafés. UI in **English and Indonesian**.

<p>
  <img src="design/screens/06-home-cashier-grid.png" width="180" alt="Cashier">
  <img src="design/screens/14-place-order.png" width="180" alt="Order">
  <img src="design/screens/10-payment-cash.png" width="180" alt="Payment">
  <img src="design/screens/23-report-tab.png" width="180" alt="Report">
</p>

<sub>Design: MokPOS (Figma Community, free). Screens above are the original design.</sub>

## Features

- Sign-in with Telegram — no passwords. Roles: **owner**, **admin**, **cashier**
- Invite staff with a one-time link
- Products with photos, categories, prices, cost price, SKU and barcode
- Stock with full history (goods in, goods out, stock count, sales)
- Cashier screen with cart, discount, cash keypad with change, transfer and QRIS
- Sales history and daily report (gross/net, best sellers, payment methods, last 7 days)
- Receipts: Bluetooth (BLE) ESC/POS printer 58/80 mm on Android, or sent to Telegram chat (iPhone)
- Bot messages for the owner: low-stock alerts, daily sales summary, daily backup file
- Bot commands: store data `/toko` (buttons), `/laporan` (with day buttons), `/stok` for owner and admin; `/sistem` health check and usage (database, storage, backup) for the owner
- Product photos stored on Telegram's file servers (free), cached on the phone
- Stock counting is optional: switch it off for the whole shop, or per product
- *Add to home screen* app icon
- One file to change colors and fonts: `src/styles/theme.css`

## Start here (no coding needed)

You need a Telegram account, a computer with [Node.js](https://nodejs.org) 22.19 or newer (LTS), and an AI coding
assistant that can run commands (Claude Code, Codex, Cursor, Kiro, …).

**1. Install the skill** so your assistant knows how to guide you:

```bash
npx skills add Isgi/pos-free@pos-free
```

Or copy the folder `skills/pos-free/` into your assistant's skills folder
(for Claude Code: `~/.claude/skills/`).

**2. Ask your assistant**, in your own language, for example:

> I want to make a cashier app for my shop in Telegram.

It copies this template, walks you through @BotFather, asks where to deploy (Telegram Serverless or
Cloudflare), puts the app online and makes you the owner. The only thing you type yourself is one
secret in your own terminal, so it never goes into a chat.

Prefer to read? Follow the [step-by-step guide](docs/guide/README.md).

## Quick start (for developers)

```bash
npx degit Isgi/pos-free my-pos && cd my-pos
npm install
npm run dev                 # preview with demo data at http://localhost:5173
npm test                    # unit, back-end and Cloudflare Worker tests
```

**Telegram Serverless** (`tgcloud.jsonc`, the bot must have Serverless enabled):

```bash
npx tgcloud login           # paste the CLI access token from @BotFather → Serverless → CLI Access
npm run deploy:telegram     # build + tgcloud push; prints https://app<id>.tgcloud.ai/
npx tgcloud migrate --safe  # create the database tables
```

**Cloudflare** (`wrangler.toml`; one Worker serves the Mini App and the API):

```bash
npx wrangler login
npm run deploy:cloudflare   # build + wrangler deploy; creates the D1 database on first deploy
npm run cf:db               # apply cloudflare/migrations to D1
npx wrangler secret put BOT_TOKEN
npm run cf:telegram -- https://<name>.<subdomain>.workers.dev   # webhook + menu button
```

Then set the URL as the bot's Main Mini App in @BotFather and open the bot: the first person to
open it becomes the owner. Step-by-step: [docs/guide](docs/guide/README.md).

## How it is built

| Part | Tech |
|---|---|
| Mini App (`src/`) | Vite, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, `telegram-web-app.js` |
| Back-end (`tgcloud/`) | Endpoints, SQLite schema, scheduled task — written for Telegram Serverless |
| Cloudflare adapter (`cloudflare/`) | Worker router, `sdk` adapter on D1, init-data verification, R2 photos, D1 migrations |
| Design (`design/`) | MokPOS tokens, component sheets and all screens, exported from Figma |
| Tests (`tests/`, `src/**/*.test.ts`) | Vitest; the back-end runs through the Cloudflare adapter on a local SQLite D1 |

Security: Telegram `initData` is verified before any endpoint runs (by Telegram Serverless, or by
the Worker with the bot token on Cloudflare); every endpoint then
checks the caller's role on the server (`tgcloud/lib/auth.js`, `tgcloud/lib/permissions.js`).
Prices and totals are always recalculated on the server. Checkout is idempotent (a retried request
never sells twice) and rolls stock back if it fails half-way.

Contributor and AI-agent rules: [AGENTS.md](AGENTS.md). Technical specification: [docs/spec](docs/spec/README.md).

## Notes

- Payments are **recorded**, not processed — the app does not move money.
- One store per bot. Data lives in the platform's database; switching platforms doesn't move it.
- At most 40 different products per sale (stays within Cloudflare D1 Free limits).
- Bluetooth printing needs Web Bluetooth (Chrome on Android). iOS does not support it.

## License

[MIT](LICENSE). The MokPOS design is a free Figma Community file by its respective author.
