let handle;
let offset = 0;

self.onmessage = async ({ data }) => {
  try {
    switch (data.action) {
      case 'open': {
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle(data.directoryName);
        const file = await directory.getFileHandle(data.name);
        handle = await file.createSyncAccessHandle();
        const currentSize = handle.getSize();
        offset = Math.max(0, Math.min(Number(data.offset) || 0, currentSize));
        if (currentSize !== offset) handle.truncate(offset);
        break;
      }
      case 'write': {
        const { bytes } = data;
        let written = 0;
        while (written < bytes.byteLength) {
          const count = handle.write(bytes.subarray(written), { at: offset });
          if (count < 1) throw new DOMException('Could not write the file.', 'QuotaExceededError');
          written += count;
          offset += count;
        }
        break;
      }
      case 'reset':
        offset = 0;
        handle.truncate(0);
        break;
      case 'close':
        handle.flush();
        handle.close();
        break;
      default:
        throw new Error('Unknown storage operation.');
    }
    self.postMessage({});
  } catch (error) {
    self.postMessage({ error: { name: error.name, message: error.message } });
  }
};