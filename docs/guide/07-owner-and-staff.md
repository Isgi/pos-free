# 7. Owner, staff, stock and bot messages

There are three roles:

| Role | Can do |
|---|---|
| **Owner** | Everything, including store settings and turning staff on/off |
| **Admin** | Products, stock, reports, invite cashiers |
| **Cashier** | Sell, see own sales, print/send receipts |

Nobody needs a password: Telegram already knows who each person is.

## Stock (optional)

Counting stock is **optional**. If you don't count stock, switch it off once for the whole shop:
menu (☰) → **Manage Store** → **Store settings** → turn **Count stock** off. Then every product can always
be sold, nothing shows "Sold out", sales don't change stock, and the stock boxes and alerts disappear.
Your stock numbers stay saved, so you can switch it on again later (then set the stock of each product).

You can also keep counting on but leave single products out (made-to-order food, services): turn off
*Track stock* on that product.


- **Starting stock:** when adding a product, fill in *Starting stock*.
- **Goods in / goods out / stock count:** menu (☰) → **Manage Store** → **Product list** → tap a
  product → the *Stock* box, just under the price fields (shown when *Track stock* is on).
- **Don't count one product** (e.g. made-to-order food, services): turn off *Track stock* on that
  product. It can then always be sold and never shows "Sold out".

## Invite a staff member

1. In the app, open the menu (☰) → **Staff**.
2. Tap **Cashier** (or **Admin**) under *Invite staff*. A link appears.
3. Tap **Send** and choose your staff member's chat.
4. They tap the link → the app opens → they're in.

Each link works **once** and only for **24 hours**. Make a new one for every person.

## Remove access

Owner only: **Staff** → tap **Turn off** next to the person. They can no longer use the app.
Their past sales stay in the history.

## Messages from the bot (owner)

The bot can send you, in your Telegram chat:
- **Low-stock alert** when a product drops to your alert level (default 5).
- **Daily summary** of sales at a time you choose (default 21:00).
- **Daily backup file** (`pos-backup-<date>.json`) — keep it; it can restore your store.

Change these in the app: ☰ → **Manage Store** → **Store settings** → *Messages from the bot*.
The bot can only message you after you opened its chat and pressed **Start** (or allowed it when
the app asked).

## Bot commands

Type these in the bot chat, or tap the **Menu** button next to the message box.

**Store data** (owner and admin):
- `/toko` — a menu with buttons: *Today's report* and *Running low*.
- `/laporan` — today's sales report, with ◀ ▶ buttons for other days.
- `/stok` — products running low.

**The app itself** (owner only):
- `/sistem` — health check: is the database, the bot, photo storage, background jobs and the
  daily backup working? ✅ fine, ⚠️ look at it, ❌ broken. Buttons switch between
  **🩺 Health** and **📈 Usage** (database size, number of products/sales, where photos are stored,
  R2 space, last backup size). If something shows ❌, send a screenshot to your AI assistant.

`/help` shows this list.

## App icon on your phone

The cashier screen shows **Add to home screen** (also in ☰ → Account). Tap it to get an app icon
on your phone that opens the cashier directly. Needs a recent Telegram version.
