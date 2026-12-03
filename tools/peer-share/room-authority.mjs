const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const publicKeyPattern = /^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/;
const signaturePattern = /^[A-Za-z0-9_-]{86}$/;
const maxHandoffs = 64;
const encoder = new TextEncoder();
const keyAlgorithm = { name: 'ECDSA', namedCurve: 'P-256' };
const signatureAlgorithm = { name: 'ECDSA', hash: 'SHA-256' };

export function roomPublicKey(identity) {
  const { x, y } = identity.signPubJwk;
  return `${x}.${y}`;
}

export async function roomUserId(key) {
  if (typeof key !== 'string' || !publicKeyPattern.test(key)) return null;
  // Match the public-key user ID used by the bundled Trystero transport.
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(`trystero:uid:v1:${key}`)));
  let number = digest.reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);
  let id = '';
  for (let index = 0; index < 22; index += 1) {
    id = alphabet[Number(number % 62n)] + id;
    number /= 62n;
  }
  return id;
}

function grantBody(roomId, parent, key, recovered) {
  const purpose = recovered ? 'portfolio-reopened-room-host-v1' : 'portfolio-room-host-v1';
  return encoder.encode(JSON.stringify([purpose, roomId, parent, key]));
}

export async function grantHostRole(roomId, authority, identity, key) {
  const path = authority?.path ?? [];
  if (path.length >= maxHandoffs) return null;
  const signature = await identity.sign(grantBody(roomId, path.map(entry => entry[0]), key, authority?.recovered));
  const encoded = btoa(String.fromCharCode(...signature)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return { root: authority?.root ?? roomPublicKey(identity), path: [...path, [key, encoded]],
    ...(authority?.recovered && { recovered: true }) };
}

export async function verifyHostRole(roomId, authority, userId) {
  if (!authority || !Array.isArray(authority.path) || authority.path.length > maxHandoffs) return false;
  if (authority.recovered !== undefined && authority.recovered !== true) return false;
  const rootId = await roomUserId(authority.root);
  if (!rootId || (!authority.recovered && rootId !== roomId.slice(1))) return false;
  if (!authority.path.length) return authority.recovered === true && rootId === userId;
  const last = authority.path.at(-1);
  if (!Array.isArray(last) || await roomUserId(last[0]) !== userId) return false;
  let key = authority.root;
  const parent = [];
  try {
    for (const entry of authority.path) {
      if (!Array.isArray(entry) || entry.length !== 2) return false;
      const [nextKey, signature] = entry;
      if (typeof nextKey !== 'string' || !publicKeyPattern.test(nextKey) ||
          typeof signature !== 'string' || !signaturePattern.test(signature)) return false;
      const [x, y] = key.split('.');
      const publicKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y }, keyAlgorithm, false, ['verify']);
      const bytes = Uint8Array.from(atob(signature.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
      if (!await crypto.subtle.verify(signatureAlgorithm, publicKey, bytes, grantBody(roomId, parent, nextKey, authority.recovered))) return false;
      parent.push(nextKey);
      key = nextKey;
    }
    return true;
  } catch {
    return false;
  }
}

export function compareHostRoles(first, second) {
  const a = first?.path ?? [];
  const b = second?.path ?? [];
  if (!Array.isArray(a) || a.length > maxHandoffs ||
      a.some(entry => !Array.isArray(entry) || !publicKeyPattern.test(entry[0]))) return -1;
  if (Boolean(first?.recovered) !== Boolean(second?.recovered)) return first?.recovered ? -1 : 1;
  if (first?.recovered && first.root !== second.root) return first.root < second.root ? 1 : -1;
  // A later handoff wins along the same path. Concurrent claims use key order.
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    if (a[index][0] !== b[index][0]) return a[index][0] < b[index][0] ? 1 : -1;
  }
  return a.length - b.length;
}
