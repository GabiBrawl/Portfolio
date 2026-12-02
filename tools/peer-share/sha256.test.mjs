import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSha256 } from './sha256.mjs';

test('matches NIST standard SHA-256 vectors', () => {
  const empty = createSha256();
  assert.equal(empty.digestHex(), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');

  const abc = createSha256();
  abc.update(new TextEncoder().encode('abc'));
  assert.equal(abc.digestHex(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

  const millionA = createSha256();
  const chunk = new Uint8Array(1000).fill(0x61);
  for (let i = 0; i < 1000; i += 1) millionA.update(chunk);
  assert.equal(millionA.digestHex(), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
});

test('matches crypto.subtle SHA-256 across chunked binary buffers', async () => {
  const total = 192 * 1024 + 137;
  const bytes = Uint8Array.from({ length: total }, (_, i) => (i * 31 + 7) & 255);
  const incremental = createSha256();
  const sizes = [1, 63, 64, 65, 16384, 32768];
  let offset = 0;
  let idx = 0;
  while (offset < bytes.length) {
    const step = Math.min(sizes[idx % sizes.length], bytes.length - offset);
    incremental.update(bytes.subarray(offset, offset + step));
    offset += step;
    idx += 1;
  }
  const subtleDigest = await crypto.subtle.digest('SHA-256', bytes);
  const expected = Array.from(new Uint8Array(subtleDigest), b => b.toString(16).padStart(2, '0')).join('');
  assert.equal(incremental.digestHex(), expected);
});