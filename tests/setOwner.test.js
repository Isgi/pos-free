import { describe, it, expect, beforeEach } from 'vitest';
import { freshStore, tg, call } from './helpers.js';
import * as me from '../tgcloud/endpoints/me.js';
import setOwner from '../tgcloud/tasks/setOwner.js';

beforeEach(() => { freshStore(); });

describe('setOwner task', () => {
  it('moves ownership and demotes the old owner', async () => {
    await call(me, {}, tg(1));
    await call(me, {}, tg(2));
    await setOwner({ userId: 2 });
    expect((await call(me, {}, tg(2))).result.member.role).toBe('owner');
    expect((await call(me, {}, tg(1))).result.member.role).toBe('admin');
    await expect(setOwner({})).rejects.toThrow();
  });
});
