// Backend tests run tgcloud/ through the Cloudflare adapter (cloudflare/sdk) on a
// node:sqlite D1 stand-in, with the Telegram Bot API stubbed via fetch.
import { vi } from 'vitest';
import { setEnv } from '../cloudflare/sdk/env.js';
import { FakeD1, applyMigrations } from './sdk/d1.js';

export const BOT_TOKEN = '123456:TEST';
export const apiCalls = [];
export const apiBehavior = {};

vi.stubGlobal('fetch', async (url, init) => {
  const m = /^https:\/\/api\.telegram\.org\/bot[^/]+\/(\w+)$/.exec(String(url));
  if (!m) throw new Error(`unexpected fetch ${url}`);
  const method = m[1];
  const params = JSON.parse(init.body);
  apiCalls.push({ method, params });
  const body = apiBehavior[method]?.(params)
    ?? { ok: true, result: method === 'getMe' ? { id: 1, username: 'test_bot' } : true };
  return new Response(JSON.stringify(body));
});

export function freshStore(extraEnv = {}) {
  const env = { DB: applyMigrations(new FakeD1()), BOT_TOKEN, ...extraEnv };
  setEnv(env);
  apiCalls.length = 0;
  for (const k of Object.keys(apiBehavior)) delete apiBehavior[k];
  return env;
}

export const tg = (id, extra = {}) => ({ initData: { user: { id, first_name: `User${id}`, language_code: 'id', ...extra } } });

// Calls an endpoint and returns { ok, result } or { ok: false, code, message }.
export async function call(mod, input, ctx) {
  try {
    return { ok: true, result: await mod.default(input, ctx) };
  } catch (e) {
    if (e.parameters) return { ok: false, code: e.parameters.code, message: e.description };
    throw e;
  }
}
