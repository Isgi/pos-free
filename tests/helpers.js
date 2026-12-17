import * as schema from '../tgcloud/schema.js';
import { resetDb } from './sdk/db.js';
import { resetSdk } from './sdk/index.js';

export function freshStore() {
  resetDb(schema);
  resetSdk();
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
