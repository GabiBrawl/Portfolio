(function (root) {
  'use strict';

  const base64 = typeof module !== 'undefined' && module.exports ? require('./codec.js') : root.base64Codec;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?\'!/()&:;=+-_"$@';
  const signals = '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----. .-.-.- --..-- ..--.. .----. -.-.-- -..-. -.--. -.--.- .-... ---... -.-.-. -...- .-.-. -....- ..--.- .-..-. ...-..- .--.-.'.split(' ');
  const morse = new Map(Array.from(letters, (letter, index) => [letter, signals[index]]));
  const morseText = new Map(Array.from(morse, ([letter, signal]) => [signal, letter]));

  function byteTransform(text, encode, radix, size, alphabet, name) {
    if (encode) return Array.from(encoder.encode(text), byte => byte.toString(radix).padStart(size, '0')).join(' ');
    const value = text.replace(/\s/g, '');
    if (!alphabet.test(value) || value.length % size) {
      throw new Error(`Enter complete ${name} bytes.`);
    }
    const bytes = new Uint8Array(value.length / size);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Number.parseInt(value.slice(i * size, (i + 1) * size), radix);
    try {
      return decoder.decode(bytes);
    } catch {
      throw new Error('These bytes are not valid UTF-8 text.');
    }
  }

  function morseTransform(text, encode) {
    if (!text.trim()) return '';
    if (encode) {
      return text.trim().split(/\s+/).map(word => Array.from(word, letter => {
        const signal = morse.get(letter.toUpperCase());
        if (!signal) throw new Error(`Morse code has no supported symbol for “${letter}”.`);
        return signal;
      }).join(' ')).join(' / ');
    }
    return text.trim().split(/\s*\/\s*/).map(word => word.split(/\s+/).map(signal => {
      const letter = morseText.get(signal);
      if (!letter) throw new Error(`Unrecognized Morse code token: “${signal}”.`);
      return letter;
    }).join('')).join(' ');
  }

  function mapLetters(text, map) {
    return text.replace(/[a-z]/gi, letter => {
      const code = letter.charCodeAt(0);
      const start = code <= 90 ? 65 : 97;
      return String.fromCharCode(start + map(code - start));
    });
  }

  function transform(text, algorithm, direction, shift = 3) {
    const encode = direction === 'encode';
    switch (algorithm) {
      case 'base64': return base64[direction](text);
      case 'base64url':
        return encode ? base64.encode(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') : base64.decode(text);
      case 'hex': return byteTransform(text, encode, 16, 2, /^[\da-f]*$/i, 'hexadecimal');
      case 'binary': return byteTransform(text, encode, 2, 8, /^[01]*$/, 'binary');
      case 'morse': return morseTransform(text, encode);
      case 'reverse': {
        const characters = typeof Intl.Segmenter === 'function'
          ? Array.from(new Intl.Segmenter().segment(text), item => item.segment)
          : Array.from(text);
        return characters.reverse().join('');
      }
      case 'atbash': return mapLetters(text, index => 25 - index);
      case 'rot13': return mapLetters(text, index => (index + 13) % 26);
      case 'caesar': {
        if (!Number.isSafeInteger(shift)) throw new Error('Enter a whole number for the Caesar shift.');
        const offset = (encode ? shift : -shift) % 26;
        return mapLetters(text, index => (index + offset + 26) % 26);
      }
      default: throw new Error('Choose a supported transformation.');
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = transform;
  else root.transformToolText = transform;
})(typeof window !== 'undefined' ? window : globalThis);
