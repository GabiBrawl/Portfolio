const { test } = require('node:test');
const assert = require('node:assert/strict');

test('encrypts and decrypts with all ciphers and authenticates AES ciphertext', async () => {
  const { cipherText } = await import('./encryption.mjs');
  const text = 'Café 🌻\r\n';
  for (const algorithm of ['aes', 'tripledes', 'rabbit', 'rc4']) {
    const encrypted = await cipherText(text, algorithm, 'encode', 'test passphrase');
    assert.equal(await cipherText(encrypted, algorithm, 'decode', 'test passphrase'), text);
  }
  const encrypted = await cipherText(text, 'aes', 'encode', 'test passphrase');
  assert.notEqual(encrypted, await cipherText(text, 'aes', 'encode', 'test passphrase'));
  const [header, base64] = encrypted.split(':');
  const tampered = Buffer.from(base64, 'base64');
  tampered[tampered.length - 1] ^= 1;
  await assert.rejects(cipherText(header + ':' + tampered.toString('base64'), 'aes', 'decode', 'test passphrase'), /Could not decrypt/);
});
