(function (root) {
  'use strict';

  function encode(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function decode(text) {
    const value = text.replace(/[\t\n\f\r ]/g, '');
    const standard = value.replace(/-/g, '+').replace(/_/g, '/');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(standard)
      || standard.length % 4 === 1
      || (standard.includes('=') && standard.length % 4 !== 0)) {
      throw new Error('Enter valid Base64 text.');
    }

    const bytes = Uint8Array.from(atob(standard), character => character.charCodeAt(0));
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      throw new Error('This Base64 contains bytes that are not valid UTF-8 text.');
    }
  }

  const codec = { encode, decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = codec;
  else root.base64Codec = codec;
})(typeof window !== 'undefined' ? window : globalThis);
