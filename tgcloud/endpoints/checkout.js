import { endpoint } from '../lib/auth.js';
import { checkout } from '../lib/sales.js';

// Input: { clientKey, items: [{ productId, quantity }], discount?, note?,
//          payment: { method: 'cash'|'transfer'|'qris', amount?, reference? } }
export default endpoint('sale.create', async (input, { user }) => checkout(input, user.id));
