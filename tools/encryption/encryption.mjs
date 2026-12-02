const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const header = 'aes256gcm-v1:';
const iterations = 600000;
const saltLength = 16;
const ivLength = 12;
const tagLength = 16;

function toBase64(bytes) {
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function deriveKey(password, salt, usage) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material, { name: 'AES-GCM', length: 256 }, false, [usage]
  );
}

async function aes(text, password, encrypt) {
  if (!globalThis.crypto?.subtle) throw new Error('AES-256 requires Web Crypto on HTTPS or localhost.');
  if (encrypt) {
    const salt = crypto.getRandomValues(new Uint8Array(saltLength));
    const iv = crypto.getRandomValues(new Uint8Array(ivLength));
    const key = await deriveKey(password, salt, 'encrypt');
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text)));
    const bytes = new Uint8Array(saltLength + ivLength + encrypted.length);
    bytes.set(salt);
    bytes.set(iv, saltLength);
    bytes.set(encrypted, saltLength + ivLength);
    return header + toBase64(bytes);
  }

  const input = text.trim();
  if (!input.startsWith(header)) throw new Error('Enter AES-256 ciphertext in the aes256gcm-v1 format.');
  try {
    const bytes = Uint8Array.from(atob(input.slice(header.length)), character => character.charCodeAt(0));
    if (bytes.length < saltLength + ivLength + tagLength) throw new Error('Truncated ciphertext.');
    const salt = bytes.subarray(0, saltLength);
    const iv = bytes.subarray(saltLength, saltLength + ivLength);
    const key = await deriveKey(password, salt, 'decrypt');
    return decoder.decode(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv }, key, bytes.subarray(saltLength + ivLength)
    ));
  } catch {
    throw new Error('Could not decrypt. Check the passphrase and ciphertext.');
  }
}

export async function cipherText(text, algorithm, direction, password) {
  if (!password) throw new Error('Enter a passphrase.');
  const encrypt = direction === 'encode';
  if (algorithm === 'aes') return aes(text, password, encrypt);
  const legacy = await import('./legacy.bundle.mjs');
  const ciphers = { rabbit: legacy.Rabbit, rc4: legacy.RC4, tripledes: legacy.TripleDES };
  const cipher = ciphers[algorithm];
  if (!cipher) throw new Error('Choose a supported cipher.');
  if (encrypt) {
    if (!text) throw new Error('Enter text to encrypt.');
    return cipher.encrypt(text, password).toString();
  }
  const input = text.replace(/\s/g, '');
  try {
    // Refuse raw ciphertext without the salt. CryptoJS would otherwise generate a fresh salt.
    if (!/^U2FsdGVkX1[A-Za-z0-9+/]+={0,2}$/.test(input) || atob(input).slice(0, 8) !== 'Salted__') {
      throw new Error('Invalid salted ciphertext.');
    }
    const result = cipher.decrypt(input, password).toString(legacy.Utf8);
    if (!result) throw new Error('Empty plaintext.');
    return result;
  } catch {
    throw new Error('Could not decrypt. Check the cipher, passphrase, and salted CryptoJS ciphertext.');
  }
}
