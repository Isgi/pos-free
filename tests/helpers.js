// Backend tests run tgcloud/ through the Cloudflare adapter (cloudflare/sdk) on a
// node:sqlite D1 stand-in, with the Telegram Bot API stubbed via fetch.
import { vi } from 'vitest';
import { setEnv } from '../cloudflare/sdk/env.js';
import { FakeD1, applyMigrations } from './sdk/d1.js';

export const BOT_TOKEN = '123456:TEST';
export const apiCalls = [];
export const apiBehavior = {};

// Fake Telegram file storage: sendPhoto/sendDocument keep the bytes, getFile + the
// file URL give them back.
export const tgFiles = new Map();

async function readParams(init) {
  if (!(init.body instanceof FormData)) return JSON.parse(init.body);
  const params = {};
  for (const [k, v] of init.body) params[k] = typeof v === 'string' ? v : { bytes: new Uint8Array(await v.arrayBuffer()), name: v.name, type: v.type };
  return params;
}

function defaultResult(method, params) {
  if (method === 'getMe') return { id: 1, username: 'test_bot' };
  if (method === 'sendPhoto' || method === 'sendDocument') {
    const fileId = `file${tgFiles.size + 1}`;
    tgFiles.set(fileId, params.photo ?? params.document);
    return { message_id: 77, photo: method === 'sendPhoto' ? [{ file_id: `${fileId}-small` }, { file_id: fileId }] : undefined, document: { file_id: fileId } };
  }
  if (method === 'getFile') return { file_id: params.file_id, file_path: `photos/${params.file_id}` };
  return true;
}

vi.stubGlobal('fetch', async (url, init = {}) => {
  const file = /^https:\/\/api\.telegram\.org\/file\/bot[^/]+\/photos\/(.+)$/.exec(String(url));
  if (file) return tgFiles.has(file[1]) ? new Response(tgFiles.get(file[1]).bytes) : new Response('nope', { status: 404 });
  if (String(url) === 'https://api.cloudflare.com/client/v4/graphql') {
    apiCalls.push({ method: 'graphql', params: JSON.parse(init.body), headers: init.headers });
    return new Response(JSON.stringify(apiBehavior.graphql?.() ?? { data: null, errors: [{ message: 'no stub' }] }));
  }
  const m = /^https:\/\/api\.telegram\.org\/bot[^/]+\/(\w+)$/.exec(String(url));
  if (!m) throw new Error(`unexpected fetch ${url}`);
  const method = m[1];
  const params = await readParams(init);
  apiCalls.push({ method, params });
  const body = apiBehavior[method]?.(params) ?? { ok: true, result: defaultResult(method, params) };
  return new Response(JSON.stringify(body));
});

export function freshStore(extraEnv = {}) {
  const env = { DB: applyMigrations(new FakeD1()), BOT_TOKEN, ...extraEnv };
  setEnv(env);
  apiCalls.length = 0;
  tgFiles.clear();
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
