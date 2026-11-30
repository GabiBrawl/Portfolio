(function (root) {
  'use strict';

  const characterSets = {
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?/~'
  };
  const bounds = { password: [4, 128], passphrase: [3, 20] };

  function generate(pool, count, separator, cryptoSource = root.crypto) {
    if (!cryptoSource?.getRandomValues) {
      throw new Error('Secure random generation is unavailable in this browser.');
    }

    const sample = new Uint32Array(1);
    const range = 2 ** 32;
    const limit = range - range % pool.length;
    const parts = Array.from({ length: count }, () => {
      do {
        cryptoSource.getRandomValues(sample);
      } while (sample[0] >= limit);
      return pool[sample[0] % pool.length];
    });
    return {
      value: parts.join(separator),
      bits: count * Math.log2(pool.length),
      poolSize: pool.length
    };
  }

  function generatePassword(length, sets, cryptoSource) {
    const pool = Object.keys(characterSets)
      .filter(key => sets.includes(key))
      .map(key => characterSets[key])
      .join('');
    if (!pool) throw new Error('Select at least one character set.');
    checkCount(length, 'password', 'characters');
    return generate(pool, length, '', cryptoSource);
  }

  function checkCount(count, mode, unit) {
    const [min, max] = bounds[mode];
    if (!Number.isInteger(count) || count < min || count > max) {
      throw new Error(`Choose between ${min} and ${max} ${unit}.`);
    }
  }

  function generatePassphrase(count, separator, words, cryptoSource) {
    checkCount(count, 'passphrase', 'words');
    if (!['-', ' ', '.', '_'].includes(separator)) throw new Error('Choose a word separator.');
    if (words?.length !== 7776) throw new Error('The passphrase word list is unavailable.');
    const pool = separator === '-' ? words.filter(word => !word.includes('-')) : words;
    const selected = generate(pool, count, ' ', cryptoSource);
    const digits = generate(characterSets.digits, count, '', cryptoSource);
    const value = selected.value.split(' ').map((word, index) =>
      word[0].toUpperCase() + word.slice(1) + digits.value[index]
    ).join(separator);
    return { value, bits: selected.bits + digits.bits, poolSize: pool.length };
  }

  const api = { characterSets, bounds, generatePassword, generatePassphrase };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.passwordGenerator = api;
})(globalThis);
