import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoomIdentity } from './connection.mjs';
import { compareHostRoles, grantHostRole, roomPublicKey, roomUserId, verifyHostRole } from './room-authority.mjs';

test('only the authorized participant can present a grant for this room', async () => {
  const [host, guest, outsider] = await Promise.all(Array.from({ length: 3 }, () => createRoomIdentity()));
  const room = `r${host.userId}`;
  assert.equal(await roomUserId(roomPublicKey(host)), host.userId);
  const grant = await grantHostRole(room, null, host, roomPublicKey(guest));
  assert.equal(await verifyHostRole(room, grant, guest.userId), true);
  assert.equal(await verifyHostRole(room, grant, outsider.userId), false);
  assert.equal(await verifyHostRole(`r${outsider.userId}`, grant, guest.userId), false);
  const tampered = { ...grant, path: [[roomPublicKey(outsider), grant.path[0][1]]] };
  assert.equal(await verifyHostRole(room, tampered, outsider.userId), false);
});

test('concurrent claims agree on one branch and the next handoff extends it', async () => {
  const [host, first, second] = await Promise.all(Array.from({ length: 3 }, () => createRoomIdentity()));
  const room = `r${host.userId}`;
  const [a, b] = await Promise.all([first, second].map(identity => grantHostRole(room, null, host, roomPublicKey(identity))));
  const firstWins = compareHostRoles(a, b) > 0;
  const [winner, loser, role, other] = firstWins ? [first, second, a, b] : [second, first, b, a];
  assert.ok(compareHostRoles(role, other) > 0);
  assert.ok(compareHostRoles(other, role) < 0);
  const handoff = await grantHostRole(room, role, winner, roomPublicKey(loser));
  assert.ok(compareHostRoles(handoff, role) > 0);
  assert.equal(await verifyHostRole(room, handoff, loser.userId), true);
  assert.equal(await verifyHostRole(room, { ...handoff, path: [handoff.path[1]] }, loser.userId), false);
});
