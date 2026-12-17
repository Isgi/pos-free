// Test-only stand-in for the platform's `sdk` module.
import { db } from './db.js';

export { db };

export class EndpointError extends Error {
  constructor(description, parameters = {}) { super(description); this.description = description; this.parameters = parameters; }
}
export class BotApiError extends Error {
  constructor(code, description) { super(description); this.code = code; this.description = description; }
}

function store() {
  const m = new Map();
  return {
    _map: m,
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async set(k, v) { m.set(k, v); return true; },
    async add(k, v) { if (m.has(k)) return false; m.set(k, v); return true; },
    async incr(k, d = 1) { const n = (m.get(k) ?? 0) + d; m.set(k, n); return n; },
    async delete(k) { return m.delete(k); },
  };
}
export const kv = store();
export const cache = store();

export const apiCalls = [];
export const apiBehavior = { sendMessage: null };
export const api = new Proxy({}, {
  get: (_, method) => async (params) => {
    apiCalls.push({ method, params });
    if (method === 'getMe') return { id: 1, username: 'test_bot' };
    if (apiBehavior[method]) return apiBehavior[method](params);
    return true;
  },
});

export const tasks = { async enqueue() {} };
export function resetSdk() {
  kv._map.clear();
  cache._map.clear();
  apiCalls.length = 0;
  apiBehavior.sendMessage = null;
}
