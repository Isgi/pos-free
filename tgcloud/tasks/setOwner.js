import { db, kv } from 'sdk';
import { sql } from 'sdk/db';
import { now } from '../lib/util.js';

// Admin tool, run only from the project owner's computer:
//   npx tgcloud run tasks/setOwner '{ userId: 123456789 }'
// Makes that Telegram user the owner; the previous owner becomes admin.
// The user id is shown on the app's "No access yet" screen.
export default async function (input) {
  const userId = input?.userId;
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error('Pass { userId: <Telegram user id> }');
  await db.run(sql`UPDATE members SET role = 'admin' WHERE role = 'owner' AND user_id != ${userId}`);
  await db.run(sql`
    INSERT INTO members (user_id, role, status, created_at) VALUES (${userId}, 'owner', 'active', ${now()})
    ON CONFLICT (user_id) DO UPDATE SET role = 'owner', status = 'active'`);
  await kv.set('store:owner', userId);
  console.info(`User ${userId} is now the owner`);
  return { owner: userId };
}
