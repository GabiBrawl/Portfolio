import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openReceiveStorage } from './storage.mjs';

function browser(t, window, storage) {
  for (const [key, value] of Object.entries({ window, navigator: { storage } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
}

test('a failed save picker falls back to disk-backed storage above the memory limit', async t => {
  const chunks = [];
  let removed = false;
  const directory = {
    async getFileHandle() {
      return {
        async createWritable() {
          return {
            async write(bytes) { chunks.push(bytes); },
            async close() {},
            async abort() {}
          };
        },
        async getFile() { return new File(chunks, 'staged.part'); }
      };
    },
    async removeEntry() { removed = true; }
  };
  browser(t, {
    async showSaveFilePicker() { throw new DOMException('Denied', 'SecurityError'); }
  }, {
    async getDirectory() { return { getDirectoryHandle: async () => directory }; }
  });

  const writer = await openReceiveStorage({ name: 'large.txt', size: 2 }, 1);
  await writer.write(new Uint8Array([65, 66]));
  await writer.close();
  assert.equal(await (await writer.getFile()).text(), 'AB');
  await writer.discard();
  assert.equal(removed, true);
});

test('reports quota errors for large files and keeps a small in-memory fallback', async t => {
  browser(t, { isSecureContext: true }, {
    async getDirectory() { throw new DOMException('Full', 'QuotaExceededError'); }
  });
  assert.equal(await openReceiveStorage({ name: 'small.txt', size: 1 }, 1), null);
  await assert.rejects(openReceiveStorage({ name: 'large.txt', size: 2 }, 1), /Browser storage is full/);
});

test('cancelling the save picker leaves acceptance for the user to retry', async t => {
  browser(t, {
    async showSaveFilePicker() { throw new DOMException('Cancelled', 'AbortError'); }
  }, {
    async getDirectory() { assert.fail('User cancellation should not start storage.'); }
  });
  await assert.rejects(openReceiveStorage({ name: 'small.txt', size: 1 }, 1), { name: 'AbortError' });
});
