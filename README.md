# POS Telegram — a cashier app inside Telegram

A ready-to-use **point-of-sale (cashier) app** that runs as a Telegram Mini App.
No server to rent: the app and its database run on [Telegram Serverless](https://core.telegram.org/bots/serverless).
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
- One file to change colors and fonts: `src/styles/theme.css`

## Start here (no coding needed)

You need a Telegram account, a computer with [Node.js](https://nodejs.org) (LTS), and an AI coding
assistant that can run commands (Claude Code, Codex, Cursor, Kiro, …).

**1. Install the skill** so your assistant knows how to guide you:

```bash
npx skills add Isgi/pos-telegram@pos-telegram-mini-app
```

Or copy the folder `skills/pos-telegram-mini-app/` into your assistant's skills folder
(for Claude Code: `~/.claude/skills/`).

**2. Ask your assistant**, in your own language, for example:

> I want to make a cashier app for my shop in Telegram.

It copies this template, walks you through @BotFather, puts the app online and makes you the owner.
The only thing you type yourself is one login command, so your secret token never goes into a chat.

Prefer to read? Follow the [step-by-step guide](docs/guide/README.md).

## Quick start (for developers)

```bash
npx degit Isgi/pos-telegram my-pos && cd my-pos
npm install
npm run dev                 # preview with demo data at http://localhost:5173
npm test                    # unit + backend tests
npx tgcloud login           # paste the CLI access token from @BotFather → Serverless → CLI Access
npm run deploy              # build + tgcloud push; prints the Mini App URL
npx tgcloud migrate --safe  # create the database tables
```

Set the printed URL as the bot's Mini App in @BotFather, then open the bot: the first person to open
it becomes the owner.

## How it is built

| Part | Tech |
|---|---|
| Mini App (`src/`) | Vite, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, `telegram-web-app.js` |
| Back-end (`tgcloud/`) | Telegram Serverless endpoints, SQLite database, scheduled task |
| Design (`design/`) | MokPOS tokens, component sheets and all screens, exported from Figma |
| Tests (`tests/`, `src/**/*.test.ts`) | Vitest; back-end runs against a local SQLite stand-in for the platform SDK |

Security: the platform verifies Telegram `initData` before any endpoint runs; every endpoint then
checks the caller's role on the server (`tgcloud/lib/auth.js`, `tgcloud/lib/permissions.js`).
Prices and totals are always recalculated on the server. Checkout is idempotent (a retried request
never sells twice) and rolls stock back if it fails half-way.

Contributor and AI-agent rules: [AGENTS.md](AGENTS.md).

## Notes

- Payments are **recorded**, not processed — the app does not move money.
- One store per bot. Data lives in the bot's Serverless database.
- Bluetooth printing needs Web Bluetooth (Chrome on Android). iOS does not support it.

## License

[MIT](LICENSE). The MokPOS design is a free Figma Community file by its respective author.
