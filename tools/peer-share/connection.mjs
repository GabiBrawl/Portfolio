const stunServers = [{ urls: 'stun:stun.l.google.com:19302' }];
export const chunkSize = 16 * 1024;
export const chatLimit = 1000;
const maxSignalBytes = 64 * 1024;

const sasWords = [
  'amber', 'anchor', 'apple', 'arch', 'arrow', 'atlas', 'badge', 'bamboo',
  'basin', 'beacon', 'birch', 'blade', 'bloom', 'breeze', 'bridge', 'brook',
  'cabin', 'canyon', 'cedar', 'chalk', 'chime', 'cinder', 'cliff', 'cloud',
  'clover', 'cobalt', 'comet', 'coral', 'crane', 'crest', 'crown', 'crystal',
  'daisy', 'delta', 'dune', 'eagle', 'echo', 'ember', 'falcon', 'fern',
  'flint', 'forge', 'frost', 'garden', 'glacier', 'grain', 'grove', 'harbor',
  'haven', 'hazel', 'horizon', 'island', 'ivory', 'jasper', 'juniper', 'lantern',
  'larch', 'laurel', 'lemon', 'linden', 'lotus', 'lunar', 'maple', 'meadow'
];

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

function extractFingerprint(sdp) {
  if (!sdp || typeof sdp !== 'string') return '';
  const match = /^a=fingerprint:([^\r\n]+)/m.exec(sdp);
  return match ? match[1].trim().toLowerCase() : '';
}

async function computeSas(peer) {
  const localFp = extractFingerprint(peer.localDescription?.sdp);
  const remoteFp = extractFingerprint(peer.remoteDescription?.sdp);
  if (!localFp || !remoteFp || !globalThis.crypto?.subtle) return '';
  const pair = [localFp, remoteFp].sort().join('|');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sas-v1:${pair}`)));
  return [
    sasWords[digest[0] & 63],
    sasWords[digest[1] & 63],
    sasWords[digest[2] & 63],
    sasWords[digest[3] & 63]
  ].join(' · ');
}

async function inspectQuality(peer) {
  if (typeof peer.getStats !== 'function') return { kind: 'unknown', detail: '' };
  try {
    const stats = await peer.getStats();
    let selected;
    for (const report of stats.values()) {
      if (report.type === 'transport' && report.selectedCandidatePairId) {
        selected = stats.get(report.selectedCandidatePairId);
        break;
      }
    }
    if (!selected) {
      for (const report of stats.values()) {
        if (report.type === 'candidate-pair' && (report.nominated || report.state === 'succeeded')) {
          selected = report;
          if (report.nominated) break;
        }
      }
    }
    if (!selected) return { kind: 'unknown', detail: '' };
    const local = stats.get(selected.localCandidateId);
    const remote = stats.get(selected.remoteCandidateId);
    const localType = local?.candidateType || 'unknown';
    const remoteType = remote?.candidateType || 'unknown';
    const relayed = localType === 'relay' || remoteType === 'relay';
    return {
      kind: relayed ? 'relayed' : 'direct',
      detail: `${localType} → ${remoteType}`
    };
  } catch {
    return { kind: 'unknown', detail: '' };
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
  channel.bufferedAmountLowThreshold = 256 * 1024;
  channel.addEventListener('open', callbacks.open, { signal });
  channel.addEventListener('message', event => callbacks.message(event.data), { signal });
  channel.addEventListener('close', callbacks.close, { signal });
  channel.addEventListener('error', callbacks.close, { signal });
  return {
    close: () => channel.close(),
    async send(data) {
      if (channel.readyState !== 'open') throw new Error('Connect a peer first.');
      if (channel.bufferedAmount > 512 * 1024) {
        await waitEvent(channel, 'bufferedamountlow', () => channel.bufferedAmount <= channel.bufferedAmountLowThreshold, signal, 30000);
      }
      channel.send(data);
    }
  };
}

function bindDeviceChannel(peer, callbacks, signal) {
  let channel;
  try {
    channel = peer.createDataChannel('portfolio-device-v1', { negotiated: true, id: 62 });
  } catch {
    return null;
  }
  const { deviceType, device, chatReady, chat, rejected } = callbacks;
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
    if (data === 'rejected:room-locked' || data === 'rejected:room-full') {
      rejected?.(data.slice('rejected:'.length));
      return;
    }
    if (data === 'chat-ready?' || data === 'chat-ready') {
      if (!canChat) chatReady(true);
      canChat = true;
      if (data.endsWith('?')) notify('chat-ready');
      return;
    }
    if (canChat && data.startsWith('chat:') && data.length <= chatLimit + 5) {
      chat(data.slice(5));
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
  channel.addEventListener('close', () => chatReady(false), { signal });
  return {
    get ready() { return canChat && channel.readyState === 'open'; },
    sendChat(text) {
      if (!canChat || channel.readyState !== 'open') throw new Error('Chat is unavailable on this connection.');
      if (channel.bufferedAmount > 64 * 1024) throw new Error('The chat is busy. Try again in a moment.');
      channel.send('chat:' + text);
      return 1;
    }
  };
}

function attachPeerTelemetry(peer, peerId, callbacks, signal) {
  const refresh = async () => {
    if (signal.aborted) return;
    const [sas, quality] = await Promise.all([computeSas(peer), inspectQuality(peer)]);
    if (signal.aborted) return;
    if (sas) callbacks.peerSas?.(peerId, sas);
    if (quality.kind !== 'unknown') callbacks.peerQuality?.(peerId, quality);
  };
  void refresh();
  const timer = setInterval(() => void refresh(), 5000);
  signal.addEventListener('abort', () => clearInterval(timer), { once: true });
}

export function manualConnection(callbacks, useStun) {
  const peer = new RTCPeerConnection({ iceServers: useStun ? stunServers : [] });
  const events = new AbortController();
  const { signal } = events;
  const peerId = 'manual';
  const label = 'Other device';
  let channel;
  let deviceChannel;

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
    channel = bindFileChannel(dataChannel, {
      open() {
        callbacks.peerOpen({
          peerId,
          label,
          send: payload => channel.send(payload)
        });
        attachPeerTelemetry(peer, peerId, callbacks, signal);
      },
      message: data => callbacks.peerMessage(peerId, data),
      close: disconnected
    }, signal);
  }

  deviceChannel = bindDeviceChannel(peer, {
    deviceType: callbacks.deviceType,
    device: type => callbacks.peerDevice(peerId, type),
    chatReady: ready => callbacks.peerChatReady(peerId, ready),
    chat: text => callbacks.peerChat(peerId, text)
  }, signal);

  peer.addEventListener('datachannel', event => bind(event.channel), { signal });
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed') {
      if (!signal.aborted) {
        close();
        callbacks.close('Direct connection failed (strict NAT or firewall blocked WebRTC; no TURN server is configured).');
      }
    } else if (peer.connectionState === 'closed') {
      disconnected();
    }
  }, { signal });

  async function local(description) {
    await peer.setLocalDescription(description);
    await waitEvent(peer, 'icegatheringstatechange', () => peer.iceGatheringState === 'complete', signal, 20000);
    return encodeSignal(peer.localDescription);
  }

  return {
    close,
    setLocked() {},
    chat(text) {
      if (!deviceChannel?.ready) throw new Error('Wait for a peer to join the room.');
      return deviceChannel.sendChat(text);
    },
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
    async send(targetPeerId, data) {
      if (!channel) throw new Error('Connect a peer first.');
      await channel.send(data);
    }
  };
}

async function roomConnection({ appId, maxUsers, callbacks, roomId, password, lockOnJoin = false }) {
  const { joinRoom, clearUserIdentity } = await import('./nostr.bundle.mjs');
  await clearUserIdentity(appId).catch(() => {});
  const room = joinRoom({
    appId,
    ...(password && { password }),
    identity: 'none',
    maxUsers,
    rtcConfig: { iceServers: stunServers }
  }, roomId);
  const events = new AbortController();
  const peers = new Map();
  let nextLabel = 1;
  let locked = false;
  let lockAfterFirst = Boolean(lockOnJoin);

  function losePeer(peerId, reason = 'left') {
    const entry = peers.get(peerId);
    if (!entry || events.signal.aborted) return;
    peers.delete(peerId);
    entry.events.abort();
    entry.channel?.close();
    callbacks.peerLeave(peerId, entry.label, reason);
  }

  room.onPeerJoin(({ peerId }) => {
    if (peers.has(peerId) || events.signal.aborted) return;
    const peer = room.getPeers()[peerId]?.connection;
    if (!peer) return;
    if (locked || peers.size >= maxUsers - 1) {
      const reasonCode = locked ? 'room-locked' : 'room-full';
      callbacks.notice(
        locked ? 'Room is locked; blocked a new join attempt.' : `This room already has ${maxUsers} devices.`,
        { code: reasonCode, level: 'warning' }
      );
      try {
        const ch = peer.createDataChannel('portfolio-device-v1', { negotiated: true, id: 62 });
        let closed = false;
        const finishClose = () => {
          if (closed) return;
          closed = true;
          try { ch.close(); } catch {}
          try { peer.close(); } catch {}
        };
        const timer = setTimeout(finishClose, 600);
        ch.addEventListener('open', () => {
          try { ch.send(`rejected:${reasonCode}`); } catch {}
          setTimeout(() => { clearTimeout(timer); finishClose(); }, 100);
        }, { once: true });
      } catch {
        try { peer.close(); } catch {}
      }
      return;
    }
    const peerEvents = new AbortController();
    const label = maxUsers <= 2 ? 'Other device' : `Device ${nextLabel++}`;
    try {
      const data = peer.createDataChannel('portfolio-file-v1', { negotiated: true, id: 60, ordered: true });
      const entry = {
        peerId,
        label,
        peer,
        events: peerEvents,
        channel: null,
        deviceChannel: null
      };
      peers.set(peerId, entry);

      if (lockAfterFirst) {
        locked = true;
        callbacks.roomLocked?.(true);
      }

      peer.addEventListener('connectionstatechange', () => {
        if (peer.connectionState === 'failed') {
          losePeer(peerId, 'failed');
        } else if (peer.connectionState === 'closed') {
          losePeer(peerId, 'left');
        }
      }, { signal: peerEvents.signal });

      entry.channel = bindFileChannel(data, {
        open() {
          callbacks.peerOpen({
            peerId,
            label,
            send: payload => entry.channel.send(payload)
          });
          attachPeerTelemetry(peer, peerId, callbacks, peerEvents.signal);
        },
        message: payload => callbacks.peerMessage(peerId, payload),
        close: () => {
          losePeer(peerId, 'left');
          try { peer.close(); } catch {}
        }
      }, peerEvents.signal);

      entry.deviceChannel = bindDeviceChannel(peer, {
        deviceType: callbacks.deviceType,
        device: type => callbacks.peerDevice(peerId, type),
        chatReady: ready => callbacks.peerChatReady(peerId, ready),
        chat: text => callbacks.peerChat(peerId, text),
        rejected(reasonCode) {
          losePeer(peerId, 'left');
          try { peer.close(); } catch {}
          if (reasonCode === 'room-locked') {
            callbacks.notice('The host locked this room and is not accepting new devices.', { code: 'room-locked', level: 'error' });
          } else if (reasonCode === 'room-full') {
            callbacks.notice(`This room is full (maximum ${maxUsers} devices).`, { code: 'room-full', level: 'error' });
          }
        }
      }, peerEvents.signal);
    } catch (error) {
      peerEvents.abort();
      peers.delete(peerId);
      callbacks.notice(error.message, { code: 'peer-error', level: 'error' });
    }
  });

  room.onPeerLeave(({ peerId }) => losePeer(peerId, 'left'));
  room.onError(({ code, peerId }) => {
    const hasPeers = peers.size > 0;
    const level = hasPeers ? 'warning' : 'error';
    if (code === 'decrypt-failed') {
      callbacks.notice(
        hasPeers
          ? 'Blocked a handshake using the wrong room password.'
          : 'Wrong room password or corrupted handshake. Check the password and try again.',
        { code, level }
      );
    }
    if (code === 'relay-failed') {
      callbacks.notice(
        hasPeers
          ? 'Public signaling relays are unavailable; existing peer connections remain active.'
          : 'Public signaling relays are unavailable. Try Manual pairing.',
        { code, level }
      );
    }
    if (code === 'peer-connect-failed') {
      if ((peerId && peers.has(peerId)) || peers.size >= maxUsers - 1) return;
      callbacks.notice(
        hasPeers
          ? 'Another device could not complete a direct WebRTC connection (existing connections remain active).'
          : 'Could not connect directly (strict NAT or firewall blocked WebRTC; no TURN server is configured).',
        { code, level }
      );
    }
    if (code === 'room-full') callbacks.notice(`This room is full (maximum ${maxUsers} devices).`, { code, level });
  });

  return {
    setLocked(next) {
      lockAfterFirst = Boolean(next);
      locked = Boolean(next) && peers.size > 0;
    },
    chat(text) {
      let sent = 0;
      for (const entry of peers.values()) {
        if (!entry.deviceChannel?.ready) continue;
        try {
          sent += entry.deviceChannel.sendChat(text);
        } catch {}
      }
      if (!sent && peers.size === 0) throw new Error('Wait for a peer to join the room.');
      return sent;
    },
    close() {
      events.abort();
      for (const entry of peers.values()) {
        entry.events.abort();
        entry.channel?.close();
      }
      peers.clear();
      return Promise.resolve(room.leave()).catch(() => {});
    },
    async send(targetPeerId, data) {
      const entry = peers.get(targetPeerId);
      if (!entry?.channel) throw new Error('Connect a peer first.');
      await entry.channel.send(data);
    }
  };
}

export function relayConnection(callbacks, roomId, password, options = {}) {
  return roomConnection({
    appId: 'gabibrawl-portfolio-peer-share-v1',
    maxUsers: 2,
    callbacks,
    roomId,
    password,
    lockOnJoin: options.lockOnJoin
  });
}

export function groupConnection(callbacks, roomId, password, options = {}) {
  return roomConnection({
    appId: 'gabibrawl-portfolio-group-v1',
    maxUsers: 4,
    callbacks,
    roomId,
    password,
    lockOnJoin: options.lockOnJoin
  });
}
