const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { generatePassword, generatePassphrase } = require('./generator');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'wordlist.js'), 'utf8'), context);
const words = context.window.passwordGeneratorWords;

test('password generation rejects biased draws and estimates entropy from the selected pool', () => {
  const samples = [0xffffffff, 9, 0, 1, 2];
  const random = { getRandomValues(buffer) { buffer[0] = samples.shift(); } };
  const result = generatePassword(4, ['digits'], random);
  assert.deepEqual(result, { value: '9012', bits: 4 * Math.log2(10), poolSize: 10 });
  assert.equal(samples.length, 0);
});

test('passphrase generation uses the full unique word list and supports repeated draws', () => {
  assert.equal(new Set(words).size, 7776);
  assert.ok(words.every(word => /^[a-z-]+$/.test(word)));
  const random = { getRandomValues(buffer) { buffer[0] = 7775; } };
  const result = generatePassphrase(6, '_', words, random);
  assert.equal(result.value, Array(6).fill('Zoom5').join('_'));
  assert.equal(result.bits, 6 * Math.log2(7776) + 6 * Math.log2(10));
});

test('invalid settings and unavailable secure randomness fail explicitly', () => {
  assert.throws(() => generatePassword(20, []), /at least one/);
  assert.throws(() => generatePassword(3, ['digits']), /between/);
  assert.throws(() => generatePassword(20, ['digits'], {}), /Secure random/);
  assert.throws(() => generatePassphrase(6, '/', words), /separator/);
  assert.throws(() => generatePassphrase(6, '.', []), /word list/);
});

test('hyphenated format uses a capitalized word and one digit per segment', () => {
  const samples = [0, 1, 2, 8, 6, 0];
  const random = { getRandomValues(buffer) { buffer[0] = samples.shift(); } };
  const result = generatePassphrase(3, '-', words, random);
  assert.equal(result.value, 'Abacus8-Abdomen6-Abdominal0');
  assert.equal(result.poolSize, 7772);
  assert.equal(result.bits, 3 * Math.log2(7772) + 3 * Math.log2(10));
});
