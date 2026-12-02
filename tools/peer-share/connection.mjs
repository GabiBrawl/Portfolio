const stunServers = [{ urls: 'stun:stun.l.google.com:19302' }];
export const chunkSize = 32 * 1024;
export const chatLimit = 1000;
const maxSignalBytes = 64 * 1024;

function encodeBytes(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function streamBytes(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxSignalBytes) throw new Error('The pairing code is too large.');
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function encodeSignal(description) {
  const text = new TextEncoder().encode(description.sdp);
  if (text.byteLength > maxSignalBytes) throw new Error('The pairing code is too large.');
  const gzip = typeof CompressionStream === 'function';
  const bytes = gzip
    ? await streamBytes(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip')))
    : text;
  return `pf1-${description.type === 'offer' ? 'o' : 'a'}${gzip ? 'g' : 'r'}.${encodeBytes(bytes)}`;
}

export async function decodeSignal(code, type) {
  const match = code.trim().match(/^pf1-([oa])([gr])\.([\w-]+)$/);
  if (!match || match[1] !== (type === 'offer' ? 'o' : 'a') || match[3].length > maxSignalBytes * 1.34) {
    throw new Error(`Paste a valid ${type} code.`);
  }
  try {
    const bytes = Uint8Array.from(atob(match[3].replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
    const data = match[2] === 'g'
      ? await streamBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
      : bytes;
    const sdp = new TextDecoder('utf-8', { fatal: true }).decode(data);
    if (!sdp.startsWith('v=0') || !sdp.includes('m=application')) throw new Error('Missing data channel.');
    return { type, sdp };
  } catch {
    throw new Error(`Could not read the ${type} code. Copy the full code or try a new one.`);
  }
}

function waitEvent(target, event, ready, signal, timeoutMs) {
  if (signal.aborted) return Promise.reject(new Error('The connection closed.'));
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      target.removeEventListener(event, check);
      signal.removeEventListener('abort', abort);
    };
    const check = () => {
      if (!ready()) return;
      cleanup();
      resolve();
    };
    const abort = () => {
      cleanup();
      reject(new Error('The connection closed.'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('The connection timed out. Try pairing again.'));
    }, timeoutMs);
    target.addEventListener(event, check);
    signal.addEventListener('abort', abort, { once: true });
    check();
  });
}

function bindFileChannel(channel, callbacks, signal) {
  channel.binaryType = 'arraybuffer';
  channel.bufferedAmountLowThreshold = 512 * 1024;
  channel.addEventListener('open', callbacks.open, { signal });
  channel.addEventListener('message', event => callbacks.message(event.data), { signal });
  channel.addEventListener('close', callbacks.close, { signal });
  channel.addEventListener('error', callbacks.close, { signal });
  return {
    close: () => channel.close(),
    async send(data) {
      if (channel.readyState !== 'open') throw new Error('Connect a peer first.');
      if (channel.bufferedAmount > 1024 * 1024) {
        await waitEvent(channel, 'bufferedamountlow', () => channel.bufferedAmount <= channel.bufferedAmountLowThreshold, signal, 30000);
      }
      channel.send(data);
    }
  };
}

function bindDeviceChannel(peer, callbacks, signal) {
  // Keep optional device details separate from the file protocol.
  let channel;
  try {
    channel = peer.createDataChannel('portfolio-device-v1', { negotiated: true, id: 62 });
  } catch {
    return;
  }
  const { deviceType, device } = callbacks;
  const notify = data => {
    if (channel.readyState !== 'open') return;
    try { channel.send(data); } catch {}
  };
  let answered = false;
  let canChat = false;
  channel.addEventListener('open', () => {
    notify(deviceType + '?');
    notify('chat-ready?');
  }, { signal });
  channel.addEventListener('message', ({ data }) => {
    if (typeof data !== 'string') return;
    if (data === 'chat-ready?' || data === 'chat-ready') {
      if (!canChat) callbacks.chatReady();
      canChat = true;
      if (data.endsWith('?')) notify('chat-ready');
      return;
    }
    if (canChat && data.startsWith('chat:') && data.length <= chatLimit + 5) {
      callbacks.chat(data.slice(5));
      return;
    }
    const match = /^(phone|tablet|computer|unknown)(\?)?$/.exec(data);
    if (!match) return;
    device(match[1]);
    if (match[2] && !answered) {
      answered = true;
      notify(deviceType);
    }
  }, { signal });
  signal.addEventListener('abort', () => channel.close(), { once: true });
  channel.addEventListener('close', () => callbacks.chatReady(false), { signal });
  return text => {
    if (!canChat || channel.readyState !== 'open') throw new Error('Chat is unavailable on this connection.');
    if (channel.bufferedAmount > 64 * 1024) throw new Error('The chat is busy. Try again in a moment.');
    channel.send('chat:' + text);
    return 1;
  };
}

export function manualConnection(callbacks, useStun) {
  const peer = new RTCPeerConnection({ iceServers: useStun ? stunServers : [] });
  const events = new AbortController();
  const { signal } = events;
  const chat = bindDeviceChannel(peer, callbacks, signal);
  let channel;
  function close() {
    events.abort();
    channel?.close();
    peer.close();
  }

  function disconnected() {
    if (signal.aborted) return;
    close();
    callbacks.close('The peer connection closed.');
  }

  function bind(dataChannel) {
    channel = bindFileChannel(dataChannel, { ...callbacks, close: disconnected }, signal);
  }

  peer.addEventListener('datachannel', event => bind(event.channel), { signal });
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed' || peer.connectionState === 'closed') disconnected();
  }, { signal });

  async function local(description) {
    await peer.setLocalDescription(description);
    await waitEvent(peer, 'icegatheringstatechange', () => peer.iceGatheringState === 'complete', signal, 20000);
    return encodeSignal(peer.localDescription);
  }

  return {
    close,
    chat,
    async offer() {
      bind(peer.createDataChannel('portfolio-file-v1'));
      return local(await peer.createOffer());
    },
    async answer(code) {
      await peer.setRemoteDescription(await decodeSignal(code, 'offer'));
      return local(await peer.createAnswer());
    },
    async finish(code) {
      await peer.setRemoteDescription(await decodeSignal(code, 'answer'));
    },
    async send(data) {
      if (!channel) throw new Error('Connect a peer first.');
      await channel.send(data);
    }
  };
}

export async function relayConnection(callbacks, roomId, password) {
  const { joinRoom } = await import('./nostr.bundle.mjs');
  const room = joinRoom({
    appId: 'gabibrawl-portfolio-peer-share-v1',
    ...(password && { password }),
    identity: 'none',
    maxUsers: 2,
    rtcConfig: { iceServers: stunServers }
  }, roomId);
  const events = new AbortController();
  let channel;
  let channelEvents;
  let activePeer;
  let chat;

  function losePeer(peerId) {
    if (peerId !== activePeer || events.signal.aborted) return;
    activePeer = undefined;
    const previous = channel;
    channel = undefined;
    chat = undefined;
    channelEvents?.abort();
    channelEvents = undefined;
    previous?.close();
    callbacks.interrupted();
  }

  room.onPeerJoin(({ peerId }) => {
    if (activePeer || events.signal.aborted) return;
    const peer = room.getPeers()[peerId]?.connection;
    if (!peer) return;
    activePeer = peerId;
    try {
      // Trystero establishes the peer connection. Both sides open the same ordered file channel.
      const data = peer.createDataChannel('portfolio-file-v1', { negotiated: true, id: 60, ordered: true });
      const peerEvents = new AbortController();
      channelEvents = peerEvents;
      peer.addEventListener('connectionstatechange', () => {
        if (peer.connectionState === 'failed' || peer.connectionState === 'closed') losePeer(peerId);
      }, { signal: peerEvents.signal });
      channel = bindFileChannel(data, { ...callbacks, close: () => {
        if (channelEvents !== peerEvents) return;
        losePeer(peerId);
        peer.close();
      } }, peerEvents.signal);
      chat = bindDeviceChannel(peer, callbacks, peerEvents.signal);
    } catch (error) {
      callbacks.close(error.message);
    }
  });
  room.onPeerLeave(({ peerId }) => losePeer(peerId));
  room.onError(({ code }) => {
    if (code === 'decrypt-failed') callbacks.notice('Could not pair. Check that the room passwords match.');
    if (code === 'relay-failed') callbacks.notice('Public relays are unavailable. Try manual pairing.');
    if (code === 'peer-connect-failed') callbacks.notice('A direct connection could not be established.');
    if (code === 'room-full') callbacks.notice('This room already has two participants.');
  });
  return {
    chat(text) {
      if (!chat) throw new Error('Wait for a peer to join the room.');
      return chat(text);
    },
    close() {
      events.abort();
      channelEvents?.abort();
      channel?.close();
      void Promise.resolve(room.leave()).catch(() => {});
    },
    async send(data) {
      if (!channel) throw new Error('Wait for a peer to join the room.');
      await channel.send(data);
    }
  };
}

export async function broadcastConnection(callbacks, roomId, password) {
  const { joinRoom } = await import('./nostr.bundle.mjs');
  const room = joinRoom({
    appId: 'gabibrawl-portfolio-broadcast-v1',
    ...(password && { password }),
    identity: 'none',
    maxUsers: 8,
    maxReceiveBytes: 4096,
    rtcConfig: { iceServers: stunServers }
  }, roomId);
  const events = new AbortController();
  const { signal } = events;
  const channel = room.makeAction('room-chat');
  const peers = new Map();
  let nextLabel = 1;

  room.onPeerJoin(({ peerId }) => {
    if (peers.has(peerId)) return;
    peers.set(peerId, `Device ${nextLabel++}`);
    callbacks.members(peers.size);
  }, { signal });
  room.onPeerLeave(({ peerId }) => {
    if (peers.delete(peerId)) callbacks.members(peers.size);
  }, { signal });
  channel.onReceive(({ byteLength, peerId }) => peers.has(peerId) && byteLength <= 4096, { signal });
  channel.onMessage((text, { peerId }) => {
    if (typeof text === 'string' && text.length <= chatLimit && peers.has(peerId)) {
      callbacks.chat(text, peers.get(peerId));
    }
  }, { signal });
  room.onError(({ code }) => {
    if (code === 'decrypt-failed') callbacks.notice('Could not join. Check that the room passwords match.');
    if (code === 'relay-failed') callbacks.notice('Public relays are unavailable. Try again later.');
    if (code === 'peer-connect-failed') callbacks.notice('A direct connection could not be established.');
    if (code === 'room-full') callbacks.notice('This room already has eight devices.');
  }, { signal });

  return {
    close() {
      events.abort();
      void room.leave().catch(() => {});
    },
    async chat(text) {
      const results = await Promise.allSettled(
        [...peers.keys()].map(target => channel.send(text, { target, signal }))
      );
      return results.filter(result => result.status === 'fulfilled').length;
    }
  };
}
