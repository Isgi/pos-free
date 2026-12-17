import { endpoint } from '../lib/auth.js';
import { permissionsOf, invitableRoles } from '../lib/permissions.js';
import { getStore, claimOwnerIfFree } from '../lib/store.js';

// Called when the Mini App opens. Makes the very first visitor the owner.
export default endpoint(null, async (input, { user, member }) => {
  if (!member) member = await claimOwnerIfFree(user.id);
  const store = await getStore();
  return {
    user,
    member,
    store,
    permissions: permissionsOf(member),
    invitableRoles: invitableRoles(member),
    needsSetup: !store,
  };
});
