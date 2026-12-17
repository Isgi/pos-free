import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail, getMember } from '../lib/auth.js';
import { now } from '../lib/util.js';

// Joins the store with an invite token (from the link's start_param "inv_<token>").
export default endpoint(null, async (input, { user, member }, ctx) => {
  if (member?.status === 'active') return member; // already in: never downgrade
  // Turned off by the owner: only the owner can turn them on again (Staff screen).
  if (member) throw fail('FORBIDDEN', 'Your access was turned off. Ask the owner to turn it on.');
  const param = typeof input.token === 'string' ? input.token : ctx?.initData?.start_param;
  const token = typeof param === 'string' ? param.replace(/^inv_/, '') : '';
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) throw fail('INVITE_INVALID', 'This invite link is not valid');

  // One statement: only one person can use a token, and only before it expires.
  const used = await db.run(sql`
    UPDATE invites SET used_by = ${user.id}, used_at = ${now()}
    WHERE token = ${token} AND used_by IS NULL AND expires_at > ${now()}
      AND created_by IN (SELECT user_id FROM members WHERE status = 'active' AND role IN ('owner', 'admin'))
    RETURNING role, created_by AS createdBy`);
  if (!used.rowsAffected) throw fail('INVITE_INVALID', 'This invite link was already used or has expired');
  const { role, createdBy } = used.rows[0];
  await db.run(sql`
    INSERT INTO members (user_id, role, status, invited_by, created_at)
    VALUES (${user.id}, ${role}, 'active', ${createdBy}, ${now()})
    ON CONFLICT (user_id) DO UPDATE SET role = excluded.role, status = 'active', invited_by = excluded.invited_by`);
  return getMember(user.id);
});
