import { compareHostRoles, grantHostRole, roomPublicKey, roomUserId, verifyHostRole } from './room-authority.mjs';

const stunServers = [{ urls: 'stun:stun.l.google.com:19302' }];
export const chunkSize = 16 * 1024;
export const chatLimit = 1000;
const maxSignalBytes = 64 * 1024;
const roomDiscoveryMs = 20000;
const roomReadyMarker = 'portfolio-room-ready-v1';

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

async function roomConnection({ appId, maxUsers, callbacks, roomId, password, lockOnJoin = false, hostId, identity, hosting = false, savedRoom }) {
  const { joinRoom, clearUserIdentity, getRelaySockets } = await import('./nostr.bundle.mjs');
  let isHost = hosting;
  let authority = savedRoom?.authority ?? null;
  if (isHost && (authority
    ? !await verifyHostRole(roomId, authority, identity.userId)
    : identity.userId !== hostId)) throw new Error('The saved host identity does not match this room.');
  let activeHost = hostId;
  if (authority) activeHost = await roomUserId(authority.path.at(-1)?.[0] ?? authority.root);
  if (!hostId) await clearUserIdentity(appId).catch(() => {});
  const room = joinRoom({
    appId,
    ...(password && { password }),
    identity: identity || 'none',
    ...(!hostId && { maxUsers }),
    rtcConfig: { iceServers: stunServers }
  }, roomId);
  const events = new AbortController();
  const peers = new Map();
  const membership = hostId && room.makeAction('portfolio-room-members-v1');
  const retryTimers = new Map();
  const candidateKeys = new Map();
  const waitingPeers = new Set();
  const reopenOffers = new Map();
  const grantedPeers = new Set();
  const pendingClaims = new Map();
  let membershipQueue = Promise.resolve();
  let claimGrant;
  let observedHost = hosting || Boolean(authority);
  let discoveryFinished = false;
  let discoveryFailed = false;
  let discoveryAfter = Date.now() + roomDiscoveryMs;
  let discoveryTimer;
  let hostAbsent = false;
  let absenceTimer;
  let hostPeerId;
  let finishRetry;
  let admittedPeers = new Set();
  let nextLabel = 1;
  let locked = Boolean(savedRoom?.locked);
  let lockAfterFirst = Boolean(lockOnJoin);
  const recoveringPeers = new Set(isHost ? savedRoom?.members : undefined);
  const lockedMembers = new Set(isHost ? savedRoom?.lockedMembers : undefined);
  const recoveryTimer = recoveringPeers.size > 0 ? setTimeout(() => {
    recoveringPeers.clear();
    publishRoster();
  }, 30000) : undefined;

  function roomMembers() {
    return [...peers.keys(), ...recoveringPeers];
  }

  function publishRoster() {
    if (!isHost) return;
    const members = roomMembers();
    callbacks.roomOccupancy?.(members.length + 1, members, [...lockedMembers]);
    for (const target of peers.keys()) {
      sendMembership(target, { members, authority, maxUsers, locked, lockAfterFirst });
      offerHostGrant(target);
    }
  }

  function sendMembership(target, message) {
    void membership.send(message, { target, signal: events.signal }).catch(() => {});
  }

  function updateClaimButton() {
    callbacks.canClaimHost?.(Boolean(!isHost && hostAbsent && claimGrant));
  }

  function rememberHost(peerId) {
    if (!observedHost) {
      observedHost = true;
      reopenOffers.clear();
      for (const id of Object.keys(room.getPeers())) announceCandidate(id);
    }
    hostPeerId = peerId;
    hostAbsent = false;
    clearTimeout(absenceTimer);
    updateClaimButton();
  }

  function announceCandidate(peerId) {
    if (identity) sendMembership(peerId, { candidateKey: roomPublicKey(identity), waiting: !observedHost && !discoveryFailed });
  }

  async function finishDiscovery() {
    discoveryFinished = true;
    if (observedHost || events.signal.aborted) return;
    for (const { message, sender } of [...reopenOffers.values()]) await handleMembership(message, sender);
    if (observedHost || discoveryFailed || events.signal.aborted) return;
    if (Date.now() < discoveryAfter) {
      clearTimeout(discoveryTimer);
      discoveryTimer = setTimeout(queueDiscovery, discoveryAfter - Date.now());
      return;
    }
    if (!Object.values(getRelaySockets()).some(socket => socket.readyState === WebSocket.OPEN)) return;
    const key = roomPublicKey(identity);
    // Let an existing participant answer first. Simultaneous fresh visitors
    // agree on the lowest public key among peers who are also still waiting.
    const present = Object.keys(room.getPeers());
    if (present.some(id => !waitingPeers.has(id) || candidateKeys.get(id) < key)) return;
    maxUsers = 2;
    becomeHost({ root: key, path: [], recovered: true });
  }

  function queueDiscovery() {
    membershipQueue = membershipQueue.then(finishDiscovery).catch(() => {});
  }

  async function offerHostGrant(peerId) {
    const key = candidateKeys.get(peerId);
    if (!isHost || !key || grantedPeers.has(peerId) || !peers.has(peerId)) return;
    const parent = authority;
    grantedPeers.add(peerId);
    try {
      const grant = await grantHostRole(roomId, parent, identity, key);
      if (grant && isHost && authority === parent && peers.has(peerId)) {
        await membership.send({ grant }, { target: peerId, signal: events.signal });
      }
    } catch {
      if (authority === parent) grantedPeers.delete(peerId);
    }
  }

  function adoptHost(nextAuthority, userId, peerId) {
    const wasHost = isHost;
    authority = nextAuthority;
    activeHost = userId;
    isHost = userId === identity?.userId;
    if (!isHost) {
      recoveringPeers.clear();
      lockedMembers.clear();
    }
    claimGrant = undefined;
    grantedPeers.clear();
    rememberHost(peerId);
    callbacks.roomAuthority?.(authority);
    if (wasHost !== isHost) callbacks.hostRole?.(isHost, { authority, maxUsers, locked, lockOnJoin: lockAfterFirst });
    if (peerId) announceCandidate(peerId);
  }

  function becomeHost(nextAuthority) {
    adoptHost(nextAuthority, identity.userId);
    publishRoster();
    for (const peerId of Object.keys(room.getPeers())) admitPeer(peerId);
  }

  function losePeer(peerId, reason = 'left') {
    const entry = peers.get(peerId);
    if (!entry || events.signal.aborted) return;
    peers.delete(peerId);
    lockedMembers.delete(peerId);
    entry.events.abort();
    entry.channel?.close();
    callbacks.peerLeave(peerId, entry.label, reason);
    publishRoster();
  }

  function attachPeer(peerId, peer) {
    if (!peer) return;
    const peerEvents = new AbortController();
    const label = !hostId && maxUsers <= 2 ? 'Other device' : `Device ${nextLabel++}`;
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

      peer.addEventListener('connectionstatechange', () => {
        if (peer.connectionState === 'failed') {
          losePeer(peerId, 'failed');
        } else if (peer.connectionState === 'closed') {
          losePeer(peerId, 'left');
        }
      }, { signal: peerEvents.signal });

      let opened = false;
      let remoteReady = false;
      let device = '';
      // Wait until both ends have installed the file channel after admission.
      function openPeer() {
        if (opened || data.readyState !== 'open' || (hostId && !remoteReady)) return;
        opened = true;
        callbacks.peerOpen({ peerId, label, send: payload => entry.channel.send(payload) });
        if (device) callbacks.peerDevice(peerId, device);
        if (entry.deviceChannel?.ready) callbacks.peerChatReady(peerId, true);
        attachPeerTelemetry(peer, peerId, callbacks, peerEvents.signal);
      }

      entry.channel = bindFileChannel(data, {
        open() {
          if (hostId) data.send(roomReadyMarker);
          openPeer();
        },
        message(payload) {
          if (hostId && payload === roomReadyMarker) {
            if (!remoteReady) {
              remoteReady = true;
              if (data.readyState === 'open') data.send(roomReadyMarker);
              openPeer();
            }
            return;
          }
          if (opened) callbacks.peerMessage(peerId, payload);
        },
        close: () => {
          losePeer(peerId, 'left');
          try { peer.close(); } catch {}
        }
      }, peerEvents.signal);

      entry.deviceChannel = bindDeviceChannel(peer, {
        deviceType: callbacks.deviceType,
        device(type) {
          device = type;
          if (opened) callbacks.peerDevice(peerId, type);
        },
        chatReady: ready => { if (opened) callbacks.peerChatReady(peerId, ready); },
        chat: text => { if (opened) callbacks.peerChat(peerId, text); },
        rejected(reasonCode) {
          if (hostId) return;
          losePeer(peerId, 'left');
          try { peer.close(); } catch {}
          if (reasonCode === 'room-locked') {
            callbacks.notice('The host locked this room and is not accepting new devices.', { code: 'room-locked', level: 'error' });
          } else if (reasonCode === 'room-full') {
            callbacks.notice(`This room is full (maximum ${maxUsers} devices).`, { code: 'room-full', level: 'error' });
          }
        }
      }, peerEvents.signal);
      entry.isOpen = () => opened;
      if (lockAfterFirst) {
        locked = true;
        if (isHost) lockedMembers.add(peerId);
        callbacks.roomLocked?.(true);
      }
    } catch (error) {
      peerEvents.abort();
      peers.delete(peerId);
      peer.close();
      callbacks.notice(error.message, { code: 'peer-error', level: 'error' });
    }
  }

  function rejectLegacyPeer(peer, reasonCode) {
    try {
      const channel = peer.createDataChannel('portfolio-device-v1', { negotiated: true, id: 62 });
      const timer = setTimeout(() => peer.close(), 600);
      channel.addEventListener('open', () => {
        try { channel.send(`rejected:${reasonCode}`); } catch {}
        setTimeout(() => { clearTimeout(timer); peer.close(); }, 100);
      }, { once: true });
    } catch {
      peer.close();
    }
  }

  async function handleMembership(message, { peerId, userId }) {
    if (events.signal.aborted || !message) return;
    if (message === 'retry') {
      if (isHost && retryTimers.has(peerId)) admitPeer(peerId);
      return;
    }
    if (message.candidateKey) {
      if (await roomUserId(message.candidateKey) !== userId || !room.getPeers()[peerId]) return;
      candidateKeys.set(peerId, message.candidateKey);
      if (message.waiting === true) waitingPeers.add(peerId);
      else waitingPeers.delete(peerId);
      if (discoveryFinished && !observedHost && !discoveryFailed) queueDiscovery();
      grantedPeers.delete(peerId);
      void offerHostGrant(peerId);
      return;
    }
    if (message.grant) {
      const grant = message.grant;
      if (!isHost && userId === activeHost && identity &&
          await verifyHostRole(roomId, grant, identity.userId) && userId === activeHost &&
          compareHostRoles({ ...grant, path: grant.path.slice(0, -1) }, authority) === 0) {
        claimGrant = grant;
        updateClaimButton();
      }
      return;
    }
    const offered = message.authority ?? null;
    if (offered?.recovered && !observedHost && !discoveryFinished) {
      reopenOffers.set(peerId, { message, sender: { peerId, userId } });
      return;
    }
    const isBetterOffer = () => (offered?.recovered && !observedHost) ||
      compareHostRoles(offered, authority) > 0;
    if ((offered || (authority?.recovered && userId === hostId)) && isBetterOffer()) {
      if ((offered && !await verifyHostRole(roomId, offered, userId)) || events.signal.aborted ||
          !isBetterOffer() || !room.getPeers()[peerId]) return;
      const extendsCurrentHost = offered &&
        compareHostRoles({ ...offered, path: offered.path.slice(0, authority?.path.length ?? 0) }, authority) === 0;
      if (extendsCurrentHost && isHost && !savedRoom) return;
      if (extendsCurrentHost && hostPeerId && room.getPeers()[hostPeerId]) {
        pendingClaims.set(peerId, { message, userId });
        return;
      }
      adoptHost(offered, userId, peerId);
    }
    if (isHost || userId !== activeHost || compareHostRoles(message.authority, authority) !== 0) return;
    rememberHost(peerId);
    if (message.rejected === 'room-full' || message.rejected === 'room-locked') {
      finishRetry?.(true);
      const detail = message.rejected === 'room-full'
        ? `This room is full (maximum ${message.maxUsers} people, including the host).`
        : 'The host locked this room and is not accepting new devices.';
      callbacks.notice(detail, { code: message.rejected, level: 'error' });
      return;
    }
    if (!Array.isArray(message.members) || message.members.length >= groupMaxUsers) return;
    finishRetry?.(true);
    if (Number.isInteger(message.maxUsers) && message.maxUsers >= 2 && message.maxUsers <= groupMaxUsers) {
      maxUsers = message.maxUsers;
      locked = Boolean(message.locked);
      lockAfterFirst = Boolean(message.lockAfterFirst);
    }
    admittedPeers = new Set([peerId, ...message.members]);
    for (const id of peers.keys()) {
      if (!admittedPeers.has(id)) losePeer(id);
    }
    for (const [id, entry] of Object.entries(room.getPeers())) {
      if (admittedPeers.has(id) && !peers.has(id)) attachPeer(id, entry.connection);
    }
  }

  function enqueueMembership(message, sender) {
    membershipQueue = membershipQueue.then(() => handleMembership(message, sender)).catch(() => {});
  }
  membership?.onMessage(enqueueMembership);

  function clearRetryTimer(peerId) {
    clearTimeout(retryTimers.get(peerId));
    retryTimers.delete(peerId);
  }

  function admitPeer(peerId) {
    if (peers.has(peerId) || events.signal.aborted) return;
    clearRetryTimer(peerId);
    const peer = room.getPeers()[peerId]?.connection;
    if (!peer) return;
    if (hostId && !isHost) {
      if (admittedPeers.has(peerId)) attachPeer(peerId, peer);
      return;
    }
    const blockedByLock = locked && !lockedMembers.has(peerId);
    const atCapacity = !recoveringPeers.has(peerId) && roomMembers().length >= maxUsers - 1;
    if (blockedByLock || atCapacity) {
      const reasonCode = blockedByLock ? 'room-locked' : 'room-full';
      callbacks.notice(
        blockedByLock ? 'Room is locked; blocked a new join attempt.' : `This room already has ${maxUsers} people.`,
        { code: reasonCode, level: 'warning' }
      );
      if (membership) {
        // Keep signaling open briefly so a guest can retry after a live limit change.
        const timer = setTimeout(() => {
          retryTimers.delete(peerId);
          peer.close();
        }, 60000);
        retryTimers.set(peerId, timer);
        void membership.send({ rejected: reasonCode, maxUsers, authority }, { target: peerId, signal: events.signal })
          .catch(() => {
            if (retryTimers.get(peerId) !== timer) return;
            clearRetryTimer(peerId);
            peer.close();
          });
      } else {
        rejectLegacyPeer(peer, reasonCode);
      }
      return;
    }
    recoveringPeers.delete(peerId);
    attachPeer(peerId, peer);
    publishRoster();
  }

  room.onPeerJoin(({ peerId, userId }) => {
    if (membership && !isHost && userId === activeHost) rememberHost(peerId);
    if (membership) announceCandidate(peerId);
    admitPeer(peerId);
  }, { replay: true });
  room.onPeerLeave(({ peerId }) => {
    candidateKeys.delete(peerId);
    waitingPeers.delete(peerId);
    reopenOffers.delete(peerId);
    grantedPeers.delete(peerId);
    pendingClaims.delete(peerId);
    clearRetryTimer(peerId);
    if (peerId === hostPeerId) {
      finishRetry?.(false);
      hostPeerId = undefined;
      for (const [candidate, { message, userId }] of pendingClaims) {
        enqueueMembership(message, { peerId: candidate, userId });
      }
      pendingClaims.clear();
      absenceTimer = setTimeout(() => {
        hostAbsent = !hostPeerId;
        updateClaimButton();
      }, 2000);
    }
    losePeer(peerId, 'left');
    if (discoveryFinished && !observedHost && !discoveryFailed) queueDiscovery();
  });
  room.onError(({ code, peerId }) => {
    if (['decrypt-failed', 'relay-failed', 'room-full'].includes(code)) {
      discoveryFailed = true;
    }
    if (code === 'peer-connect-failed' && membership && !observedHost && !discoveryFailed) {
      // Stale announcements can briefly look like a connection attempt after
      // everyone leaves. Give a responding peer another discovery window.
      discoveryAfter = Date.now() + roomDiscoveryMs;
      if (discoveryFinished) queueDiscovery();
    }
    const hasPeers = peers.size > 0 || isHost;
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
      if (hostId && !isHost && hostPeerId && peerId !== hostPeerId && !admittedPeers.has(peerId)) return;
      if ((peerId && peers.has(peerId)) || ((!hostId || isHost) && peers.size >= maxUsers - 1)) return;
      callbacks.notice(
        hasPeers
          ? 'Another device could not complete a direct WebRTC connection (existing connections remain active).'
          : 'Could not connect directly (strict NAT or firewall blocked WebRTC; no TURN server is configured).',
        { code, level }
      );
    }
    if (code === 'room-full') callbacks.notice(`This room is full (maximum ${maxUsers} devices).`, { code, level });
  });

  if (membership && identity && !observedHost) {
    discoveryTimer = setTimeout(queueDiscovery, roomDiscoveryMs);
  }

  return {
    claimHost() {
      if (!claimGrant || !hostAbsent || isHost) return;
      if (locked) for (const peerId of admittedPeers) lockedMembers.add(peerId);
      becomeHost(claimGrant);
    },
    retryAdmission() {
      if (!hostPeerId || !room.getPeers()[hostPeerId]) return false;
      return new Promise(resolve => {
        const timer = setTimeout(() => finish(false), 3000);
        const finish = handled => {
          if (finishRetry !== finish) return;
          clearTimeout(timer);
          finishRetry = undefined;
          resolve(handled);
        };
        finishRetry = finish;
        void membership.send('retry', { target: hostPeerId, signal: events.signal })
          .catch(() => finish(false));
      });
    },
    setMaxUsers(next) {
      if (!isHost) throw new Error('Only the host can change the room limit.');
      if (!Number.isInteger(next) || next < 2 || next > groupMaxUsers) {
        throw new Error(`Enter a whole number from 2 to ${groupMaxUsers}.`);
      }
      const occupants = roomMembers().length + 1;
      if (next < occupants) throw new Error(`There are already ${occupants} people in the room.`);
      maxUsers = next;
      publishRoster();
    },
    setLocked(next) {
      if (hostId && !isHost) return false;
      lockAfterFirst = Boolean(next);
      const members = roomMembers();
      locked = Boolean(next) && (locked || members.length > 0);
      lockedMembers.clear();
      if (locked) members.forEach(id => lockedMembers.add(id));
      publishRoster();
      return locked;
    },
    chat(text) {
      let sent = 0;
      for (const entry of peers.values()) {
        if (!entry.isOpen() || !entry.deviceChannel?.ready) continue;
        try {
          sent += entry.deviceChannel.sendChat(text);
        } catch {}
      }
      if (!sent && peers.size === 0) throw new Error('Wait for a peer to join the room.');
      return sent;
    },
    close() {
      events.abort();
      clearTimeout(absenceTimer);
      clearTimeout(discoveryTimer);
      clearTimeout(recoveryTimer);
      finishRetry?.(false);
      for (const peerId of retryTimers.keys()) clearRetryTimer(peerId);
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

export const groupMaxUsers = 25;

export async function createRoomIdentity() {
  const { createUserIdentity } = await import('./nostr.bundle.mjs');
  return createUserIdentity();
}

export async function restoreRoomIdentity(key) {
  const { importUserIdentity } = await import('./nostr.bundle.mjs');
  return importUserIdentity(key);
}

export async function exportRoomIdentity(identity) {
  const { exportUserIdentity } = await import('./nostr.bundle.mjs');
  return exportUserIdentity(identity);
}

export function hostedConnection(callbacks, roomId, password, { identity, maxUsers, lockOnJoin, hosting, savedRoom }) {
  return roomConnection({
    appId: 'gabibrawl-portfolio-hosted-v1',
    hostId: roomId.slice(1),
    identity,
    maxUsers,
    callbacks,
    roomId,
    password,
    lockOnJoin,
    hosting,
    savedRoom
  });
}

export function groupConnection(callbacks, roomId, password, options = {}) {
  return roomConnection({
    appId: 'gabibrawl-portfolio-group-v1',
    maxUsers: groupMaxUsers,
    callbacks,
    roomId,
    password,
    lockOnJoin: options.lockOnJoin
  });
}
