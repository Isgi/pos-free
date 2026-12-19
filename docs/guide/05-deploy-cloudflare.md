# 5. Deploy to Cloudflare

**Cloudflare** runs your app for free on its network. One "Worker" serves the app and its API;
**D1** is the database. Your address will be `https://<name>.<your-name>.workers.dev`.

## 1. Create a Cloudflare account

Sign up at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) and confirm your email.
No credit card needed.

## 2. Let your computer use the account

Your AI assistant runs `npx wrangler login`. A browser page opens — tap **Allow**.
(`wrangler` is Cloudflare's upload tool.)

## 3. Put it online (your assistant runs these)

| Command | What it does |
|---|---|
| `npm install` | Downloads the building blocks (once) |
| `npm test` | Checks that the app works |
| `npm run deploy:cloudflare` | Builds the app, creates the database and uploads everything |
| `npm run cf:db` | Creates the database tables. Never deletes data |

**Name your app first.** In `wrangler.toml` your assistant changes `name` and `database_name` from
`pos-free` to your own name (e.g. `warungbusri`). Each shop in the same Cloudflare account needs its own.

The first time, Cloudflare may ask you to choose your **workers.dev name** (e.g. `warungbusri`).
It becomes part of your address. If your assistant says so, open
[Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) and pick one.

## 4. Give the app your bot token (you type this)

The app needs your **bot token** (from [step 2](02-create-bot.md)) to send receipts and check
who is using it. It is stored encrypted in Cloudflare, not on your computer and not in a chat.

1. Open a terminal and go to the app folder (your assistant tells you the line), e.g. `cd ~/my-pos`.
2. Type `npx wrangler secret put BOT_TOKEN`, paste the bot token, press Enter.
3. Tell your AI assistant "done".

## 5. Connect the bot — later

Don't do this yet. First set up the Mini App in BotFather and open the app yourself
([next page](06-open-app.md)). Connecting the bot comes last there.

**If the database was not created:** `npx wrangler d1 create <your name>`, copy the printed
`database_id` into `wrangler.toml` under `[[d1_databases]]`, then deploy again.

## Optional: bigger product photos with R2

By default photos are kept small in the database. **R2** stores them as files and loads faster.
It's free up to 10 GB, but Cloudflare asks for a payment method to turn it on.
Ask your assistant: *"Turn on R2 for photos"*.

## Free limits

Per Cloudflare account: 100,000 requests per day, 5 million database rows read and 100,000 rows
written per day (reset 07:00 WIB), 500 MB per database, 10 ms CPU per request; R2: 10 GB, 1 million
uploads and 10 million reads per month. Plenty for a shop. Up to 40 different products per sale.
When a daily limit is reached the app stops until it resets.

## See how much of the free limit you use (recommended)

Send `/sistem` to your bot and tap **📈 Usage**. To get the numbers, Cloudflare needs a
**read-only token**:

1. In the Cloudflare dashboard: **Manage account → Account API tokens → Create Token →
   Custom token**.
2. Name it `pos-free usage`. Permission: **Account · Account Analytics · Read**. Nothing else.
3. **Create Token** and copy it.
4. In your terminal (in the app folder): `npx wrangler secret put CF_API_TOKEN`, paste, Enter.

Your assistant sets the account ID for you. The token can only read statistics; it cannot change
anything. After that, the daily summary also warns you when you reach 80% of a limit.

Next: [Open the app and become the owner](06-open-app.md)
