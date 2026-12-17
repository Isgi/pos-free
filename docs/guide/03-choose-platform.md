# 3. Choose where the app runs

Both options are free for a small shop. The app looks and works the same.

| | Telegram Serverless | Cloudflare |
|---|---|---|
| Account needed | Only Telegram | A free Cloudflare account (email) |
| Availability | Telegram must approve Serverless for your bot (may take a while) | Available right away |
| Credit card | No | No (only for the optional photo storage R2) |
| App address | `https://app<id>.tgcloud.ai` | `https://<name>.<your-name>.workers.dev` |
| Free limits | Telegram's limits | 100,000 requests/day, 500 MB database |
| Product photos | In the database | In the database, or R2 (optional, bigger) |
| Max different products in one sale | 40 | 40 |

Not sure? Pick **Cloudflare** if Telegram Serverless isn't available for your bot yet.

- [Deploy to Telegram Serverless](04-deploy-telegram.md)
- [Deploy to Cloudflare](05-deploy-cloudflare.md)
