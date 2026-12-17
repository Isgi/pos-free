import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';
import { can } from './permissions.js';
import { ValidationError } from './validate.js';
import { now, displayName } from './util.js';

// Saves/refreshes the caller from the platform-verified init data.
export async function upsertUser(tgUser) {
  if (!tgUser?.id) throw new EndpointError('Open this app from Telegram', { code: 'NO_USER' });
  await db.run(sql`
    INSERT INTO users (id, name, username, lang, created_at)
    VALUES (${tgUser.id}, ${displayName(tgUser)}, ${tgUser.username ?? null}, ${tgUser.language_code ?? null}, ${now()})
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, username = excluded.username, lang = excluded.lang`);
  return { id: tgUser.id, name: displayName(tgUser), username: tgUser.username ?? null, lang: tgUser.language_code ?? null };
}

export async function getMember(userId) {
  return db.get(sql`SELECT user_id AS userId, role, status FROM members WHERE user_id = ${userId}`);
}

// Every endpoint goes through this: it identifies the caller and checks the role
// server-side for `action` (see lib/permissions.js). `action = null` = any Telegram user.
export function endpoint(action, handler) {
  return async function (input, ctx) {
    try {
      const user = await upsertUser(ctx?.initData?.user);
      const member = await getMember(user.id);
      if (action) {
        if (!member) throw new EndpointError('You are not a member of this store', { code: 'NOT_MEMBER' });
        if (!can(member, action)) throw new EndpointError('You are not allowed to do this', { code: 'FORBIDDEN' });
      }
      return await handler(input ?? {}, { user, member }, ctx);
    } catch (e) {
      if (e instanceof ValidationError) {
        throw new EndpointError(e.message, { code: 'INVALID_INPUT', field: e.field });
      }
      throw e;
    }
  };
}

export function fail(code, message, extra = {}) {
  return new EndpointError(message, { code, ...extra });
}
