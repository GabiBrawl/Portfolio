const { test } = require('node:test');
const assert = require('node:assert/strict');
const transform = require('./transforms.js');

test('encodes UTF-8 bytes and round-trips standard text formats', () => {
  const text = '\ufeffCafé 🌻\r\n';
  for (const format of ['base64', 'base64url', 'hex', 'binary']) {
    assert.equal(transform(transform(text, format, 'encode'), format, 'decode'), text);
  }
  assert.equal(transform('A', 'hex', 'encode'), '41');
  assert.equal(transform('A', 'binary', 'encode'), '01000001');
  assert.throws(() => transform('a', 'hex', 'decode'), /complete/);
  assert.throws(() => transform('11111111', 'binary', 'decode'), /UTF-8/);
});

test('supports Morse, classical ciphers, and grapheme reversal', () => {
  assert.equal(transform('SOS 2!', 'morse', 'encode'), '... --- ... / ..--- -.-.--');
  assert.equal(transform('... --- ... / ..--- -.-.--', 'morse', 'decode'), 'SOS 2!');
  assert.throws(() => transform('é', 'morse', 'encode'), /no supported symbol/);
  assert.equal(transform('Abc-Z', 'rot13', 'encode'), 'Nop-M');
  assert.equal(transform('Abc-Z', 'atbash', 'encode'), 'Zyx-A');
  assert.equal(transform('Abc-Z', 'caesar', 'encode', -1), 'Zab-Y');
  assert.equal(transform('Zab-Y', 'caesar', 'decode', -1), 'Abc-Z');
  assert.equal(transform('Ae\u0301👩‍💻', 'reverse', 'encode'), '👩‍💻e\u0301A');
});
