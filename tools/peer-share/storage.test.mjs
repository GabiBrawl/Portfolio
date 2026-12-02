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

import { findPartialReceive } from './storage.mjs';

test('findPartialReceive locates an unfinished OPFS part file and openReceiveStorage resumes in place', async t => {
  const id = '0123456789abcdef0123456789abcdef';
  let stored = new Uint8Array([10, 20, 30, 40]);
  let closedCount = 0;
  let removed = false;
  const fileHandle = {
    async getFile() { return new File([stored], `part-${id}.part`, { lastModified: Date.now() }); },
    async createWritable(opts) {
      let buffer = opts?.keepExistingData ? stored.slice() : new Uint8Array(0);
      let pos = 0;
      return {
        async truncate(len) {
          const next = new Uint8Array(len);
          next.set(buffer.subarray(0, Math.min(len, buffer.length)));
          buffer = next;
        },
        async seek(offset) { pos = offset; },
        async write(bytes) {
          const next = new Uint8Array(Math.max(buffer.length, pos + bytes.byteLength));
          next.set(buffer);
          next.set(bytes, pos);
          buffer = next;
          pos += bytes.byteLength;
        },
        async close() {
          stored = buffer;
          closedCount += 1;
        },
        async abort() {}
      };
    }
  };
  const directory = {
    async getFileHandle() { return fileHandle; },
    async removeEntry() { removed = true; }
  };
  browser(t, {
    async showSaveFilePicker() { assert.fail('Resume should use existing OPFS partial instead of save picker.'); }
  }, {
    async getDirectory() { return { getDirectoryHandle: async () => directory }; }
  });

  const found = await findPartialReceive(id, 6);
  assert.equal(found.offset, 4);

  const writer = await openReceiveStorage({ name: 'resumed.bin', size: 6, id, offset: found.offset }, 1);
  assert.equal(writer.offset, 4);
  await writer.write(new Uint8Array([50]));
  await writer.pause();
  assert.equal(closedCount, 1);
  assert.equal(removed, false);
  assert.deepEqual(stored, new Uint8Array([10, 20, 30, 40, 50]));

  const writer2 = await openReceiveStorage({ name: 'resumed.bin', size: 6, id, offset: 5 }, 1);
  await writer2.write(new Uint8Array([60]));
  await writer2.close();
  assert.deepEqual(Array.from(new Uint8Array(await (await writer2.getFile()).arrayBuffer())), [10, 20, 30, 40, 50, 60]);
});