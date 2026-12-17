import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail, getMember } from '../lib/auth.js';
import { int, oneOf } from '../lib/validate.js';

// Owner changes a staff member's role or turns access off/on.
export default endpoint('staff.manage', async (input, { user }) => {
  const userId = int(input, 'userId', { required: true, min: 1 });
  const role = oneOf(input, 'role', ['admin', 'cashier'], { required: false });
  const status = oneOf(input, 'status', ['active', 'inactive'], { required: false });
  if (userId === user.id) throw fail('FORBIDDEN', 'You cannot change your own access');
  const target = await getMember(userId);
  if (!target) throw fail('NOT_FOUND', 'Staff member not found');
  if (target.role === 'owner') throw fail('FORBIDDEN', 'The owner cannot be changed');
  await db.run(sql`
    UPDATE members SET role = ${role ?? target.role}, status = ${status ?? target.status}
    WHERE user_id = ${userId}`);
  // Unused links made by someone who lost access (or became cashier) stop working.
  if (status === 'inactive' || role === 'cashier') {
    await db.run(sql`DELETE FROM invites WHERE created_by = ${userId} AND used_by IS NULL`);
  }
  return getMember(userId);
});
