(function (root) {
  'use strict';

  const algorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

  function validateAlgorithm(value) {
    const algorithm = String(value || 'SHA-256').toUpperCase();
    if (!algorithms.includes(algorithm)) throw new Error('Choose a supported hash algorithm.');
    return algorithm;
  }

  function toHex(buffer) {
    return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }

  async function digest(data, algorithm = 'SHA-256', cryptoApi = root.crypto) {
    if (!cryptoApi?.subtle) throw new Error('This browser does not support secure hash generation.');
    const selected = validateAlgorithm(algorithm);
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    if (!(bytes instanceof ArrayBuffer) && !ArrayBuffer.isView(bytes)) throw new Error('Enter text or choose a file to hash.');
    const buffer = await cryptoApi.subtle.digest(selected, bytes);
    return { algorithm: selected, hex: toHex(buffer), base64: toBase64(buffer) };
  }

  const api = { hashAlgorithms: algorithms, validateHashAlgorithm: validateAlgorithm, digest, toHex, toBase64 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
