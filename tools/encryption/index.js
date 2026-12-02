window.portfolioTools.set('encryption', window.createTextTool({
  title: 'Text Encryption',
  description: 'Encrypt or decrypt text with a passphrase using AES-256-GCM or legacy ciphers.',
  encryptionModule: new URL('./encryption.mjs', document.currentScript.src).href
}));
