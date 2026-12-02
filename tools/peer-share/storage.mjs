const directoryName = 'peer-share-receive';
const retentionMs = 24 * 60 * 60 * 1000;
const partIdPattern = /^[a-f0-9]{16,64}$/;
const activeFiles = new Set();
const lockName = name => `peer-share-file:${name}`;
const partFileName = id => `part-${id}.part`;

function storageError(error) {
  return error?.name === 'QuotaExceededError'
    ? new Error('Browser storage is full. Free up some space or save directly to a folder.')
    : error;
}

async function pruneOldFiles(directory) {
  if (typeof directory.values !== 'function') return;
  for await (const entry of directory.values()) {
    if (entry.kind !== 'file' || activeFiles.has(entry.name)) continue;
    let expired = false;
    const legacyMatch = /^receive-(\d{13})-[a-f\d-]{36}\.part$/.exec(entry.name);
    if (legacyMatch) {
      expired = Date.now() - Number(legacyMatch[1]) > retentionMs;
    } else if (/^part-[a-f0-9]{16,64}\.part$/.test(entry.name) && typeof entry.getFile === 'function') {
      try {
        const file = await entry.getFile();
        expired = Date.now() - (file.lastModified || 0) > retentionMs;
      } catch {}
    }
    if (!expired) continue;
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

async function workerWriter(name, offset = 0) {
  const worker = new Worker(new URL('./storage-worker.mjs', import.meta.url), { type: 'module' });
  let pending;

  function finish(error, payload) {
    if (!pending) return;
    const { timer, resolve, reject } = pending;
    pending = undefined;
    clearTimeout(timer);
    if (error) reject(error);
    else resolve(payload);
  }

  worker.onmessage = ({ data }) => {
    finish(data.error ? new DOMException(data.error.message, data.error.name) : null, data);
  };
  worker.onerror = event => finish(new Error(event.message || 'The browser’s storage worker stopped.'));

  function request(action, extra = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(new Error('Browser storage did not respond.')), 20000);
      pending = { timer, resolve, reject };
      try {
        worker.postMessage({ action, directoryName, name, ...extra });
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
    await request('open', { offset });
  } catch (error) {
    terminate();
    throw error;
  }

  return {
    hasDigest: true,
    write: bytes => request('write', { bytes }),
    reset: () => request('reset'),
    async close() {
      try {
        const result = await request('close');
        return result?.sha256 || '';
      } finally { terminate(); }
    },
    async abort() { terminate(); }
  };
}

async function openStagingWriter({ id = '', offset = 0 } = {}) {
  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(directoryName, { create: true });
  const hasId = partIdPattern.test(id);
  const name = hasId ? partFileName(id) : `receive-${Date.now()}-${crypto.randomUUID()}.part`;
  const release = await retainFile(name);
  const discard = async () => {
    try { await directory.removeEntry(name); } catch {} finally { release(); }
  };
  let handle;
  let writer;
  let resumeOffset = 0;

  try {
    handle = await directory.getFileHandle(name, { create: true });
    let existingSize = 0;
    if (typeof handle.getFile === 'function') {
      try { existingSize = (await handle.getFile()).size || 0; } catch {}
    }
    resumeOffset = offset > 0 ? Math.min(offset, existingSize) : 0;
    if (typeof handle.createWritable === 'function') {
      writer = resumeOffset > 0
        ? await handle.createWritable({ keepExistingData: true })
        : await handle.createWritable();
      if (resumeOffset > 0) {
        if (typeof writer.truncate === 'function') await writer.truncate(resumeOffset);
        if (typeof writer.seek === 'function') await writer.seek(resumeOffset);
      } else if (hasId && existingSize > 0 && typeof writer.truncate === 'function') {
        await writer.truncate(0);
      }
    } else {
      writer = await workerWriter(name, resumeOffset);
    }
  } catch (error) {
    await discard();
    throw error;
  }
  void pruneOldFiles(directory).catch(() => {});

  let closed = false;
  return {
    offset: resumeOffset,
    hasDigest: Boolean(writer.hasDigest),
    async write(bytes) {
      try { await writer.write(bytes); } catch (error) { throw storageError(error); }
    },
    async reset() {
      try {
        if (typeof writer.reset === 'function') {
          await writer.reset();
          return;
        }
        if (typeof writer.truncate === 'function') await writer.truncate(0);
        if (typeof writer.seek === 'function') await writer.seek(0);
      } catch (error) { throw storageError(error); }
    },
    async close() {
      if (closed) return '';
      closed = true;
      try { return (await writer.close()) || ''; } catch (error) { throw storageError(error); }
    },
    async pause() {
      if (closed) {
        release();
        return;
      }
      closed = true;
      try { await writer.close(); } finally { release(); }
    },
    async abort() {
      if (!closed) {
        closed = true;
        try { await writer.abort(); } catch {}
      }
      await discard();
    },
    getFile: () => handle.getFile(),
    discard,
    release
  };
}

export async function findPartialReceive(id, expectedSize) {
  if (!partIdPattern.test(id || '') || typeof navigator.storage?.getDirectory !== 'function') return null;
  const name = partFileName(id);
  if (activeFiles.has(name)) return null;
  try {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(directoryName, { create: false });
    const handle = await directory.getFileHandle(name, { create: false });
    const file = await handle.getFile();
    if (file.size > 0 && file.size < expectedSize) {
      return { offset: file.size, file };
    }
  } catch {}
  return null;
}

export async function openReceiveStorage({ name, size, id = '', offset = 0, preferStaging = false }, memoryLimit) {
  if (!preferStaging && offset === 0 && typeof window.showSaveFilePicker === 'function') {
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
      return await openStagingWriter({ id, offset });
    } catch (error) {
      if (size > memoryLimit && error.name === 'QuotaExceededError') throw storageError(error);
    }
  }

  if (size <= memoryLimit) return null;
  throw new Error(window.isSecureContext
    ? 'Couldn’t open disk-backed storage for this file. Allow site storage or use a browser with a save-location picker.'
    : 'Open File Share over HTTPS or localhost to receive a file this large.');
}