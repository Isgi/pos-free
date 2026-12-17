import { endpoint, fail } from '../lib/auth.js';
import { can } from '../lib/permissions.js';
import { getSaleDetail } from '../lib/sales.js';
import { int } from '../lib/validate.js';

export default endpoint('sale.create', async (input, { user, member }) => {
  const id = int(input, 'id', { required: true, min: 1 });
  const sale = await getSaleDetail(id);
  // Cashiers may only see their own sales.
  if (!sale || (sale.cashierId !== user.id && !can(member, 'sale.readAll'))) throw fail('NOT_FOUND', 'Sale not found');
  return sale;
});
