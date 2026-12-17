import { db, api } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { invitableRoles } from '../lib/permissions.js';
import { getBotUsername } from '../lib/store.js';
import { randomToken, now } from '../lib/util.js';

const TTL = 24 * 3600;

// Makes a single-use link that adds a new staff member (valid 24 hours).
export default endpoint('staff.invite', async (input, { user, member }) => {
  const role = input.role;
  if (!invitableRoles(member).includes(role)) throw fail('FORBIDDEN', 'You cannot invite this role');
  const token = randomToken();
  const expiresAt = now() + TTL;
  let bot;
  try {
    bot = await getBotUsername(api);
  } catch (e) {
    console.error(`createInvite: getMe failed: ${e.code ?? ''} ${e.description ?? e.message}`);
    throw fail('TELEGRAM_UNAVAILABLE', 'Telegram could not be reached right now. Try again in a moment.');
  }
  await db.run(sql`
    INSERT INTO invites (token, role, created_by, expires_at, created_at)
    VALUES (${token}, ${role}, ${user.id}, ${expiresAt}, ${now()})`);
  // Opens the bot's Main Mini App with start_param = inv_<token>.
  return { token, role, expiresAt, link: `https://t.me/${bot}?startapp=inv_${token}` };
});
