# Changelog

Newest first. Lines starting with **Action:** mean the owner has something to do after updating.

## Unreleased
- Store setting *Count stock*: turn stock counting off for the whole shop.
  **Action:** run the database migration (`npm run cf:db` or `npx tgcloud migrate --safe`).
- Header stays below Telegram's buttons in full-screen mode.
- Bluetooth printer reconnects by itself after the first pairing.
- Receipts for printers use plain ASCII.
- Bot: `/toko` (store data menu with buttons) and `/sistem` (owner: app health and usage: database, bot, webhook, photo storage, R2, jobs, backup). The command menu refreshes on the next message.
- Update helper `scripts/update-template.mjs` (keeps your own edits).
