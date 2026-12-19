# Changelog

Newest first. Lines starting with **Action:** mean the owner has something to do after updating.

## Unreleased
- Store setting *Count stock*: turn stock counting off for the whole shop.
  **Action:** run the database migration (`npm run cf:db` or `npx tgcloud migrate --safe`).
- Header stays below Telegram's buttons in full-screen mode.
- Bluetooth printer reconnects by itself after the first pairing; prints never overlap; falls back to small packets for printers that refuse 100-byte writes; a tap opens the printer list within 3 s so Chrome still allows it.
- Receipts for printers use plain ASCII.
- Bot: `/toko` (store data menu with buttons) and `/sistem` (owner: app health and usage: database, bot, webhook, photo storage, R2, jobs, backup). The command menu refreshes on the next message.
- `/sistem` shows Cloudflare free-plan meters (requests, CPU, D1 rows, R2 operations) and the daily summary warns at 80%.
  **Action (Cloudflare, optional):** add secrets `CF_ACCOUNT_ID` and `CF_API_TOKEN` (see `docs/guide/05-deploy-cloudflare.md`).
- Update helper `scripts/update-template.mjs` (keeps your own edits).
