const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { digest, validateHashAlgorithm } = require('./generator.js');

test('creates the expected SHA-256 checksum for text', async () => {
  const result = await digest('hello', 'SHA-256', webcrypto);
  assert.equal(result.hex, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  assert.equal(result.base64, 'LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=');
});

test('validates supported algorithms', () => {
  assert.equal(validateHashAlgorithm('sha-512'), 'SHA-512');
  assert.throws(() => validateHashAlgorithm('MD5'), /supported hash algorithm/);
});
