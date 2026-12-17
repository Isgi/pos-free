import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';

export default endpoint('staff.read', async () => {
  return db.all(sql`
    SELECT m.user_id AS userId, m.role, m.status, m.created_at AS createdAt, u.name, u.username
    FROM members m LEFT JOIN users u ON u.id = m.user_id
    ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.name`);
});
