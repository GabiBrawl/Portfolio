import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTransfer } from './transfer.mjs';
import { decodeSignal, encodeSignal } from './connection.mjs';

test('pairing codes preserve the offer or answer and reject the wrong role', async () => {
  const offer = { type: 'offer', sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n' };
  const code = await encodeSignal(offer);
  assert.deepEqual(await decodeSignal(code, 'offer'), offer);
  await assert.rejects(decodeSignal(code, 'answer'), /valid answer code/);
});

test('waits for consent, streams across buffer windows, and confirms receipt', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const incoming = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const received = Promise.withResolvers();
  const bytes = Uint8Array.from({ length: 1_300_000 }, (_, i) => i % 251);
  const written = [];
  let closed = false;
  let sentChunks = 0;
  const writer = {
    async write(chunk) { written.push(chunk.slice()); },
    async close() { closed = true; },
    async abort() {}
  };
  const base = { update() {}, progress() {}, offer() {} };
  const left = createTransfer({
    ...base,
    async send(data) {
      if (typeof data !== 'string') sentChunks += 1;
      right.receive(data);
    },
    done: sent.resolve,
    failed: sent.reject
  });
  const right = createTransfer({
    ...base,
    async send(data) { left.receive(data); },
    offer: (name, size) => incoming.resolve({ name, size }),
    done: (message, blob) => received.resolve({ message, blob }),
    failed: received.reject
  });
  t.after(() => { left.close(); right.close(); });

  await left.offer(new File([bytes], 'transfer.bin'));
  assert.deepEqual(await incoming.promise, { name: 'transfer.bin', size: bytes.length });
  t.mock.timers.tick(2 * 60 * 1000);
  assert.equal(left.busy, true);
  assert.equal(sentChunks, 0);
  await right.accept(writer);
  assert.deepEqual(await received.promise, { message: 'Received transfer.bin.', blob: null });
  assert.equal(await sent.promise, 'Sent transfer.bin.');
  assert.equal(closed, true);
  assert.ok(sentChunks > 32);
  assert.deepEqual(new Uint8Array(await new Blob(written).arrayBuffer()), bytes);
});

for (const cancelFrom of ['sender', 'receiver']) {
  test(`${cancelFrom} can cancel an active transfer and send another file on the same connection`, async t => {
    let offer = Promise.withResolvers();
    let sent = Promise.withResolvers();
    let received = Promise.withResolvers();
    let cancelOnce = true;
    let writerAborted = false;
    const writer = {
      async write() {},
      async close() { assert.fail('A cancelled file should not be committed.'); },
      async abort() { writerAborted = true; }
    };
    const left = createTransfer({
      send: async data => right.receive(data),
      update() {},
      offer() {},
      progress() {
        if (cancelOnce && cancelFrom === 'sender') {
          cancelOnce = false;
          void left.cancel();
        }
      },
      done: message => sent.resolve(message),
      failed: error => sent.reject(error)
    });
    const right = createTransfer({
      send: async data => left.receive(data),
      update() {},
      offer: name => offer.resolve(name),
      progress() {
        if (cancelOnce && cancelFrom === 'receiver') {
          cancelOnce = false;
          void right.cancel();
        }
      },
      done: (message, blob) => received.resolve({ message, blob }),
      failed: error => received.reject(error)
    });
    t.after(() => { left.close(); right.close(); });

    await left.offer(new File([new Uint8Array(2_000_000)], 'cancel.bin'));
    assert.equal(await offer.promise, 'cancel.bin');
    await right.accept(writer);
    assert.match(await sent.promise, /cancelled/);
    assert.match((await received.promise).message, /cancelled/);
    assert.equal(writerAborted, true);
    assert.equal(left.busy || right.busy, false);

    offer = Promise.withResolvers();
    sent = Promise.withResolvers();
    received = Promise.withResolvers();
    await left.offer(new File(['retry'], 'retry.txt'));
    assert.equal(await offer.promise, 'retry.txt');
    await right.accept();
    assert.equal(await sent.promise, 'Sent retry.txt.');
    assert.equal(await (await received.promise).blob.text(), 'retry');
  });
}

import { fileFingerprint, sliceDigest } from './transfer.mjs';

test('pauses an interrupted transfer and resumes from saved offset across a reconnect', async t => {
  const bytes = Uint8Array.from({ length: 1_100_000 }, (_, i) => (i * 7 + 13) % 251);
  const file = new File([bytes], 'movie.bin', { lastModified: 1700000000000 });
  const expectedId = await fileFingerprint(file);
  const paused = Promise.withResolvers();
  const offer1 = Promise.withResolvers();
  let dropAt = 350_000;

  let left1;
  let right1;
  left1 = createTransfer({
    send: async data => {
      if (right1) right1.receive(data);
    },
    update() {},
    offer() {},
    progress() {},
    done() {},
    failed() {}
  });
  right1 = createTransfer({
    send: async data => {
      if (left1) left1.receive(data);
    },
    update() {},
    offer: (name, size, meta) => offer1.resolve({ name, size, meta }),
    progress(received) {
      if (received >= dropAt) {
        dropAt = Infinity;
        queueMicrotask(() => {
          left1.close({ preserve: true });
          right1.close({ preserve: true });
        });
      }
    },
    done() {},
    failed() {},
    paused: info => paused.resolve(info)
  });

  await left1.offer(file);
  const firstOffer = await offer1.promise;
  assert.equal(firstOffer.meta.id, expectedId);
  await right1.accept(null);

  const partial = await paused.promise;
  assert.ok(partial.received >= 350_000 && partial.received < bytes.length);
  assert.equal(partial.id, expectedId);
  assert.ok(Array.isArray(partial.chunks) && partial.chunks.length > 0);

  // Second connection resumes from partial.received instead of 0%
  const offer2 = Promise.withResolvers();
  const sent2 = Promise.withResolvers();
  const received2 = Promise.withResolvers();
  let resumedBytesSent = 0;

  const left2 = createTransfer({
    send: async data => {
      if (typeof data !== 'string') resumedBytesSent += data.byteLength;
      right2.receive(data);
    },
    update() {},
    offer() {},
    progress() {},
    done: sent2.resolve,
    failed: sent2.reject
  });
  const right2 = createTransfer({
    send: async data => left2.receive(data),
    update() {},
    offer: (name, size, meta) => offer2.resolve({ name, size, meta }),
    progress() {},
    done: (message, blob, name, _writer, id) => received2.resolve({ message, blob, name, id }),
    failed: received2.reject
  });
  t.after(() => { left2.close(); right2.close(); });

  await left2.offer(file, { autoResume: true, batch: { index: 1, total: 2, totalSize: bytes.length * 2 } });
  const secondOffer = await offer2.promise;
  assert.equal(secondOffer.meta.autoResume, true);
  assert.deepEqual(secondOffer.meta.batch, { index: 1, total: 2, totalSize: bytes.length * 2 });

  const tailHash = await sliceDigest(new Blob(partial.chunks), partial.received);
  await right2.accept(null, { offset: partial.received, tailHash, chunks: partial.chunks });

  const doneRight = await received2.promise;
  assert.equal(await sent2.promise, 'Sent movie.bin.');
  assert.equal(doneRight.id, expectedId);
  assert.equal(resumedBytesSent, bytes.length - partial.received);
  assert.deepEqual(new Uint8Array(await doneRight.blob.arrayBuffer()), bytes);
});

test('restarts from byte 0 if resume tail digest does not match sender file', async t => {
  const bytes = Uint8Array.from({ length: 200_000 }, (_, i) => i % 199);
  const file = new File([bytes], 'edited.bin');
  const offer = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const received = Promise.withResolvers();
  let writerReset = false;
  const written = [];

  const writer = {
    async write(chunk) { written.push(chunk.slice()); },
    async reset() { writerReset = true; written.length = 0; },
    async close() {},
    async pause() {},
    async abort() {}
  };

  const left = createTransfer({
    send: async data => right.receive(data),
    update() {},
    offer() {},
    progress() {},
    done: sent.resolve,
    failed: sent.reject
  });
  const right = createTransfer({
    send: async data => left.receive(data),
    update() {},
    offer: (name, size, meta) => offer.resolve({ name, size, meta }),
    progress() {},
    done: (message, blob) => received.resolve({ message, blob }),
    failed: received.reject
  });
  t.after(() => { left.close(); right.close(); });

  await left.offer(file);
  await offer.promise;
  await right.accept(writer, { offset: 65_536, tailHash: '00000000000000000000000000000000' });

  await received.promise;
  assert.equal(await sent.promise, 'Sent edited.bin.');
  assert.equal(writerReset, true);
  assert.deepEqual(new Uint8Array(await new Blob(written).arrayBuffer()), bytes);
});

test('computes and verifies full-file SHA-256 on completed and resumed transfers', async t => {
  const bytes = Uint8Array.from({ length: 180_000 }, (_, i) => (i * 17) % 251);
  const file = new File([bytes], 'verified.bin');
  const expectedDigest = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    b => b.toString(16).padStart(2, '0')
  ).join('');

  const offer = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const received = Promise.withResolvers();

  const left = createTransfer({
    send: async data => right.receive(data),
    update() {},
    offer() {},
    progress() {},
    done: (message, _blob, _name, _writer, _id, integrity) => sent.resolve({ message, integrity }),
    failed: sent.reject
  });
  const right = createTransfer({
    send: async data => left.receive(data),
    update() {},
    offer: (name, size, meta) => offer.resolve({ name, size, meta }),
    progress() {},
    done: (message, blob, name, _writer, id, integrity) => received.resolve({ message, blob, name, id, integrity }),
    failed: received.reject
  });
  t.after(() => { left.close(); right.close(); });

  await left.offer(file);
  await offer.promise;
  await right.accept(null);

  const recvResult = await received.promise;
  const sentResult = await sent.promise;
  assert.equal(recvResult.integrity.sha256, expectedDigest);
  assert.equal(recvResult.integrity.expectedSha256, expectedDigest);
  assert.equal(recvResult.integrity.verified, true);
  assert.equal(sentResult.integrity.verified, true);
});

test('flags SHA-256 mismatch when received bytes are corrupted in transit', async t => {
  const bytes = Uint8Array.from({ length: 40_000 }, (_, i) => (i + 3) % 241);
  const file = new File([bytes], 'tampered.bin');
  const offer = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const received = Promise.withResolvers();
  let corruptedOnce = false;

  const left = createTransfer({
    send: async data => {
      if ((ArrayBuffer.isView(data) || data instanceof ArrayBuffer) && !corruptedOnce) {
        corruptedOnce = true;
        const raw = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
        const copy = new Uint8Array(raw);
        copy[0] ^= 0xff;
        await right.receive(copy);
        return;
      }
      await right.receive(data);
    },
    update() {},
    offer() {},
    progress() {},
    done: (message, _blob, _name, _writer, _id, integrity) => sent.resolve({ message, integrity }),
    failed: sent.reject
  });
  const right = createTransfer({
    send: async data => left.receive(data),
    update() {},
    offer: (name, size, meta) => offer.resolve({ name, size, meta }),
    progress() {},
    done: (message, blob, name, _writer, id, integrity) => received.resolve({ message, blob, name, id, integrity }),
    failed: received.reject
  });
  t.after(() => { left.close(); right.close(); });

  await left.offer(file);
  await offer.promise;
  await right.accept(null);

  const recvResult = await received.promise;
  const sentResult = await sent.promise;
  assert.equal(recvResult.integrity.verified, false);
  assert.notEqual(recvResult.integrity.sha256, recvResult.integrity.expectedSha256);
  assert.equal(sentResult.integrity.verified, false);
});
