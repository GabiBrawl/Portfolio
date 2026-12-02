import { chunkSize } from './connection.mjs';

export const memoryLimit = 256 * 1024 * 1024;
const windowSize = chunkSize * 16;
const stallTimeoutMs = 60000;

function fileName(value) {
  return value.replace(/[\\/\x00-\x1f\x7f]/g, '_').trim().slice(0, 255) || 'download';
}

export function createTransfer({ send, update, offer, progress, done, failed }) {
  let active;
  let closed = false;
  let queue = Promise.resolve();
  let wireQueue = Promise.resolve();
  let cancelling = false;
  let cancelTimer;
  let queuedBytes = 0;

  function write(data) {
    const operation = wireQueue.then(() => {
      if (closed) throw new Error('The transfer ended.');
      return send(data);
    });
    wireQueue = operation.catch(() => {});
    return operation;
  }

  function control(kind, fields = {}) {
    return write(JSON.stringify({ kind, ...fields }));
  }

  function canCancel() {
    return !closed && (active?.type === 'receiving' && !active.committing ||
      active?.type === 'sending' && active.started && !active.finished);
  }

  function requireActive(type) {
    if (active?.type !== type) throw new Error('Unexpected transfer data.');
    return active;
  }

  function release(transfer, error) {
    if (!transfer) return;
    clearTimeout(transfer.timer);
    transfer.waiter?.reject(error);
    if (transfer.writer) void transfer.writer.abort().catch(() => {});
    if (active === transfer) active = undefined;
  }

  function fail(error) {
    if (closed) return;
    closed = true;
    clearTimeout(cancelTimer);
    release(active, error);
    failed(error);
  }

  function arm(transfer) {
    clearTimeout(transfer.timer);
    transfer.timer = setTimeout(() => fail(new Error('No transfer progress for 60 seconds. Reconnect and try again.')), stallTimeoutMs);
  }

  function waitFor(transfer, test) {
    if (active !== transfer) return Promise.reject(new Error('The transfer ended.'));
    if (test()) return Promise.resolve();
    return new Promise((resolve, reject) => { transfer.waiter = { test, resolve, reject }; });
  }

  function notify(transfer) {
    if (!transfer.waiter?.test()) return;
    const { resolve } = transfer.waiter;
    transfer.waiter = undefined;
    resolve();
  }

  async function pump(transfer) {
    try {
      const { file } = transfer;
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        if (closed || active !== transfer) return;
        const end = Math.min(file.size, offset + chunkSize);
        const bytes = await file.slice(offset, end).arrayBuffer();
        if (closed || active !== transfer) return;
        transfer.sent = end;
        await write(bytes);
        if (end % windowSize === 0 || end === file.size) {
          await waitFor(transfer, () => transfer.ack === end);
        }
      }
      if (closed || active !== transfer) return;
      transfer.finished = true;
      update('Waiting for the receiver to finish saving…');
      await control('end');
      await waitFor(transfer, () => transfer.confirmed);
      if (closed || active !== transfer) return;
      release(transfer);
      progress(file.size, file.size);
      done(`Sent ${file.name}.`);
    } catch (error) {
      if (active === transfer) fail(error);
    }
  }

  async function onMessage(data) {
    if (closed) return;
    if (typeof data !== 'string') {
      if (cancelling) return;
      const transfer = requireActive('receiving');
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
      if (!ArrayBuffer.isView(bytes) || !bytes.byteLength || bytes.byteLength > chunkSize ||
          transfer.received + bytes.byteLength > transfer.size) throw new Error('Invalid file chunk.');
      arm(transfer);
      if (transfer.writer) {
        try {
          await transfer.writer.write(bytes);
        } catch (error) {
          if (active === transfer) throw error;
          return;
        }
      } else transfer.chunks.push(bytes);
      if (closed || active !== transfer) return;
      transfer.received += bytes.byteLength;
      progress(transfer.received, transfer.size);
      if (transfer.received % windowSize === 0 || transfer.received === transfer.size) {
        await control('ack', { bytes: transfer.received });
      }
      return;
    }

    if (data.length > 4096) throw new Error('Invalid transfer message.');
    const packet = JSON.parse(data);
    if (packet?.kind === 'cancel') {
      if (!active && !cancelling) return;
      release(active, new Error('The other device cancelled the transfer.'));
      await control('cancelled');
      if (!cancelling) done('The other device cancelled the transfer.');
      return;
    }
    if (cancelling) {
      if (packet?.kind === 'cancelled') {
        clearTimeout(cancelTimer);
        cancelling = false;
        done('Transfer cancelled.');
      }
      return;
    }
    switch (packet?.kind) {
      case 'offer': {
        if (typeof packet.name !== 'string' || !Number.isSafeInteger(packet.size) || packet.size < 0) {
          throw new Error('Invalid file offer.');
        }
        if (active) {
          await control('reject');
          return;
        }
        active = { type: 'offered', name: fileName(packet.name), size: packet.size };
        offer(active.name, active.size);
        return;
      }
      case 'accept': {
        const transfer = requireActive('sending');
        if (transfer.started) throw new Error('Unexpected file acceptance.');
        transfer.started = true;
        arm(transfer);
        update(`Sending ${transfer.file.name}…`);
        void pump(transfer);
        return;
      }
      case 'reject': {
        const transfer = requireActive('sending');
        if (transfer.started) throw new Error('Unexpected file rejection.');
        release(transfer);
        done('The receiver declined the file.');
        return;
      }
      case 'ack': {
        const transfer = requireActive('sending');
        if (!transfer.started || !Number.isSafeInteger(packet.bytes) ||
            packet.bytes <= transfer.ack || packet.bytes > transfer.sent) throw new Error('Invalid transfer confirmation.');
        transfer.ack = packet.bytes;
        arm(transfer);
        progress(transfer.ack, transfer.file.size);
        notify(transfer);
        return;
      }
      case 'end': {
        const transfer = requireActive('receiving');
        if (transfer.received !== transfer.size) throw new Error('The file is incomplete.');
        transfer.committing = true;
        update('Finishing the file…');
        arm(transfer);
        const writer = transfer.writer;
        if (writer) await writer.close();
        if (closed) return;
        const blob = writer?.getFile ? await writer.getFile() : transfer.chunks ? new Blob(transfer.chunks) : null;
        if (closed) return;
        await control('complete');
        if (closed) return;
        transfer.writer = undefined;
        release(transfer);
        progress(transfer.size, transfer.size);
        done(`Received ${transfer.name}.`, blob, transfer.name, writer);
        return;
      }
      case 'complete': {
        const transfer = requireActive('sending');
        if (!transfer.finished) throw new Error('Unexpected transfer confirmation.');
        transfer.confirmed = true;
        notify(transfer);
        return;
      }
      default: throw new Error('Unrecognized transfer message.');
    }
  }

  return {
    get busy() { return Boolean(active) || cancelling; },
    get canCancel() { return canCancel(); },
    receive(data) {
      if (closed) return;
      const size = Math.max(256, typeof data === 'string' ? data.length * 2 : data?.byteLength ?? 0);
      queuedBytes += size;
      if (queuedBytes > windowSize * 2) {
        fail(new Error('The peer exceeded the receive buffer.'));
        return;
      }
      queue = queue.then(() => onMessage(data)).catch(fail).finally(() => { queuedBytes -= size; });
    },
    async offer(file) {
      if (closed || active || cancelling) return;
      active = { type: 'sending', file, sent: 0, ack: 0 };
      try {
        await control('offer', { size: file.size, name: fileName(file.name) });
      } catch (error) {
        fail(error);
      }
    },
    async accept(writer) {
      if (closed || active?.type !== 'offered') {
        if (writer) await writer.abort().catch(() => {});
        return;
      }
      const transfer = active;
      if (!writer && transfer.size > memoryLimit) throw new Error('This file needs disk-backed browser storage.');
      transfer.type = 'receiving';
      transfer.writer = writer;
      transfer.chunks = writer ? null : [];
      transfer.received = 0;
      arm(transfer);
      update(`Receiving ${transfer.name}…`);
      try {
        await control('accept');
      } catch (error) {
        fail(error);
      }
    },
    async reject() {
      if (closed || active?.type !== 'offered') return;
      release(active);
      await control('reject').catch(fail);
    },
    async cancel() {
      if (!canCancel()) return;
      cancelling = true;
      release(active, new Error('Transfer cancelled.'));
      update('Cancelling transfer…');
      cancelTimer = setTimeout(() => fail(new Error('The peer did not confirm the cancellation. Reconnect and try again.')), stallTimeoutMs);
      await control('cancel').catch(fail);
    },
    close() {
      closed = true;
      clearTimeout(cancelTimer);
      release(active, new Error('The transfer ended.'));
    }
  };
}
