const directoryName = 'peer-share-receive';
const retentionMs = 24 * 60 * 60 * 1000;
const activeFiles = new Set();
const lockName = name => `peer-share-file:${name}`;

function storageError(error) {
  return error?.name === 'QuotaExceededError'
    ? new Error('Browser storage is full. Free up some space or save directly to a folder.')
    : error;
}

async function pruneOldFiles(directory) {
  if (typeof directory.values !== 'function') return;
  for await (const entry of directory.values()) {
    if (entry.kind !== 'file') continue;
    const match = /^receive-(\d{13})-[a-f\d-]{36}\.part$/.exec(entry.name);
    if (!match || activeFiles.has(entry.name) || Date.now() - Number(match[1]) <= retentionMs) continue;
    const remove = () => directory.removeEntry(entry.name).catch(() => {});
    if (navigator.locks?.request) {
      await navigator.locks.request(lockName(entry.name), { ifAvailable: true }, lock => lock ? remove() : undefined);
    } else await remove();
  }
}

async function retainFile(name) {
  let unlock;
  if (navigator.locks?.request) {
    unlock = await new Promise((resolve, reject) => {
      void navigator.locks.request(lockName(name), () => new Promise(release => resolve(release))).catch(reject);
    });
  }
  activeFiles.add(name);
  return () => {
    activeFiles.delete(name);
    unlock?.();
  };
}

async function workerWriter(name) {
  const worker = new Worker(new URL('./storage-worker.mjs', import.meta.url), { type: 'module' });
  let pending;

  function finish(error) {
    if (!pending) return;
    const { timer, resolve, reject } = pending;
    pending = undefined;
    clearTimeout(timer);
    if (error) reject(error);
    else resolve();
  }

  worker.onmessage = ({ data }) => {
    finish(data.error ? new DOMException(data.error.message, data.error.name) : null);
  };
  worker.onerror = event => finish(new Error(event.message || 'The browser’s storage worker stopped.'));

  function request(action, bytes) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(new Error('Browser storage did not respond.')), 20000);
      pending = { timer, resolve, reject };
      try {
        worker.postMessage({ action, directoryName, name, bytes });
      } catch (error) {
        finish(error);
      }
    });
  }

  function terminate() {
    finish(new Error('Browser storage was closed.'));
    worker.terminate();
  }

  try {
    await request('open');
  } catch (error) {
    terminate();
    throw error;
  }

  return {
    write: bytes => request('write', bytes),
    async close() {
      try { await request('close'); } finally { terminate(); }
    },
    async abort() { terminate(); }
  };
}

async function openStagingWriter() {
  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(directoryName, { create: true });
  const name = `receive-${Date.now()}-${crypto.randomUUID()}.part`;
  const release = await retainFile(name);
  const discard = async () => {
    try { await directory.removeEntry(name); } catch {} finally { release(); }
  };
  let handle;
  let writer;

  try {
    handle = await directory.getFileHandle(name, { create: true });
    writer = typeof handle.createWritable === 'function' ? await handle.createWritable() : await workerWriter(name);
  } catch (error) {
    await discard();
    throw error;
  }
  void pruneOldFiles(directory).catch(() => {});

  return {
    async write(bytes) {
      try { await writer.write(bytes); } catch (error) { throw storageError(error); }
    },
    async close() {
      try { await writer.close(); } catch (error) { throw storageError(error); }
    },
    async abort() {
      try { await writer.abort(); } finally { await discard(); }
    },
    getFile: () => handle.getFile(),
    discard,
    release
  };
}

export async function openReceiveStorage({ name, size }, memoryLimit) {
  if (typeof window.showSaveFilePicker === 'function') {
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: name });
    } catch (error) {
      // Cancelling the browser picker leaves the offer available to accept again.
      if (error.name === 'AbortError') throw error;
    }
    if (handle) {
      try { return await handle.createWritable(); } catch {}
    }
  }

  if (typeof navigator.storage?.getDirectory === 'function') {
    try {
      return await openStagingWriter();
    } catch (error) {
      if (size > memoryLimit && error.name === 'QuotaExceededError') throw storageError(error);
    }
  }

  if (size <= memoryLimit) return null;
  throw new Error(window.isSecureContext
    ? 'Couldn’t open disk-backed storage for this file. Allow site storage or use a browser with a save-location picker.'
    : 'Open File Share over HTTPS or localhost to receive a file this large.');
}
