// Connects the deployed Cloudflare Worker to the Telegram bot:
//   node scripts/cf-telegram-setup.mjs https://<name>.<subdomain>.workers.dev
// 1. creates a fresh random WEBHOOK_SECRET and stores it as a Worker secret,
// 2. asks the Worker to register its webhook and "Open" menu button.
// The bot token never leaves Cloudflare (set it once with `npx wrangler secret put BOT_TOKEN`).
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const url = (process.argv[2] ?? '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+$/i.test(url)) {
  console.error('Usage: node scripts/cf-telegram-setup.mjs https://<name>.<subdomain>.workers.dev');
  process.exit(1);
}
const secret = randomBytes(32).toString('hex');
const put = spawnSync('npx', ['wrangler', 'secret', 'put', 'WEBHOOK_SECRET'], { input: secret, stdio: ['pipe', 'inherit', 'inherit'], shell: process.platform === 'win32' });
if (put.status !== 0) process.exit(put.status ?? 1);

// A new secret takes a few seconds to reach the Worker.
for (let attempt = 1; attempt <= 10; attempt++) {
  let res;
  try {
    res = await fetch(`${url}/telegram/setup`, { method: 'POST', headers: { 'X-Setup-Secret': secret } });
  } catch (e) {
    console.warn(`Can't reach ${url} yet (${e.cause?.code ?? e.message}), retrying…`);
    await new Promise((r) => setTimeout(r, 3000));
    continue;
  }
  if (res.ok) {
    const body = await res.json();
    console.log(`Connected @${body.bot}. Mini App URL: ${body.miniAppUrl}`);
    process.exit(0);
  }
  if (res.status !== 403) {
    console.error(`Setup failed (${res.status}): ${await res.text()}`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 3000));
}
console.error('Could not connect the bot. Until this script succeeds, the bot does not answer messages. Check the address and run it again.');
process.exit(1);
