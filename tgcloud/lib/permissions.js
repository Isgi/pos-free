// Who may do what. Pure data + functions (no SDK import), so it is unit-tested.
// The Mini App hides menus with the same table, but only this server check counts.

export const ROLES = ['owner', 'admin', 'cashier'];

const RULES = {
  'store.update': ['owner'],
  'staff.read': ['owner', 'admin'],
  'staff.invite': ['owner', 'admin'],
  'staff.manage': ['owner'],
  'catalog.read': ['owner', 'admin', 'cashier'],
  'catalog.write': ['owner', 'admin'],
  'stock.adjust': ['owner', 'admin'],
  'sale.create': ['owner', 'admin', 'cashier'],
  'sale.readAll': ['owner', 'admin'],
  'report.read': ['owner', 'admin'],
  'receipt.send': ['owner', 'admin', 'cashier'],
  'system.read': ['owner'],
};

export function can(member, action) {
  if (!member || member.status !== 'active') return false;
  const allowed = RULES[action];
  if (!allowed) throw new Error(`Unknown action: ${action}`);
  return allowed.includes(member.role);
}

// Roles a member may hand out in an invite link.
export function invitableRoles(member) {
  if (!can(member, 'staff.invite')) return [];
  return member.role === 'owner' ? ['admin', 'cashier'] : ['cashier'];
}

export function permissionsOf(member) {
  return Object.keys(RULES).filter((action) => can(member, action));
}
