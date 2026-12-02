(function () {
  'use strict';

  const scriptUrl = document.currentScript.src;
  const connectionUrl = new URL('./connection.mjs', scriptUrl).href;
  const transferUrl = new URL('./transfer.mjs', scriptUrl).href;
  const storageUrl = new URL('./storage.mjs', scriptUrl).href;
  const inviteUrl = new URL('../../?tools=peer-share', scriptUrl).href;
  const scannerUrl = new URL('../../?tools=qr', scriptUrl).href;
  const roomPattern = /^[a-f0-9]{32}$/;
  const manualOffer = /^pf1-o[gr]\.[\w-]{1,88000}$/;
  const manualAnswer = /^pf1-a[gr]\.[\w-]{1,88000}$/;
  const deviceLabels = { phone: 'phone', tablet: 'tablet', computer: 'computer', unknown: 'device' };

  function localDeviceType() {
    const { userAgent, userAgentData, platform, maxTouchPoints } = window.navigator;
    if (/iPad|Tablet/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)) return 'tablet';
    if (userAgentData?.mobile || /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(userAgent)) return 'phone';
    if (/Android/i.test(userAgent)) return 'tablet';
    return userAgent ? 'computer' : 'unknown';
  }
  const formatBytes = bytes => {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    const unit = Math.min(units.length - 1, bytes ? Math.max(0, Math.floor(Math.log(bytes) / Math.log(1024))) : 0);
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / 1024 ** unit)} ${units[unit]}`;
  };

  function render() {
    return `
      <section class="tool-workspace peer-share">
        <div class="tool-toolbar">
          <div class="tool-button-group" data-peer-modes role="group" aria-label="Pairing method">
            <button type="button" class="tool-button" data-peer-mode="relay">Quick room</button>
            <button type="button" class="tool-button" data-peer-mode="manual">Manual pairing</button>
            <button type="button" class="tool-button" data-peer-mode="broadcast">Broadcast room</button>
          </div>
          <button type="button" class="tool-text-button" data-peer-back hidden>Back</button>
          <button type="button" class="tool-button" data-peer-disconnect hidden>Disconnect</button>
        </div>
        <div class="peer-stage">
          <div class="peer-stage-controls">
          <section class="tool-pane" data-peer-setup>
            <div class="peer-step" data-peer-choose>
              <h2 class="peer-stage-title">Pair two devices</h2>
              <p class="tool-workspace-note" data-peer-method-note></p>
              <div class="peer-actions">
                <button type="button" class="tool-button tool-button-primary" data-peer-choose-create>Create room</button>
                <button type="button" class="tool-button" data-peer-choose-join>Join room</button>
              </div>
            </div>
            <form class="peer-step" data-peer-relay hidden>
              <h2 class="tool-pane-title" data-peer-room-title></h2>
              <label class="tool-label" data-peer-room-field>Invite link or room ID
                <input class="tool-control" type="text" data-peer-room maxlength="2048" placeholder="Paste an invite to join" spellcheck="false">
              </label>
              <details class="tool-details peer-password" data-peer-password-options>
                <summary>Room password</summary>
                <label class="tool-label">Password
                  <input class="tool-control" type="password" data-peer-password autocomplete="off" maxlength="128">
                </label>
                <p class="tool-workspace-note" data-peer-password-hint></p>
              </details>
              <div class="peer-actions">
                <button type="submit" class="tool-button tool-button-primary" data-peer-room-submit></button>
                <a class="tool-button peer-scan-link" href="${scannerUrl}" data-tools-navigation="?tools=qr" data-peer-scan-invite>Scan an invite QR</a>
              </div>
            </form>
            <div class="peer-step" data-peer-invite-step hidden>
              <h2 class="tool-pane-title" data-peer-invite-title>Invite the other device</h2>
              <p class="tool-workspace-note">Share the invite link or have the other device scan its QR code.</p>
              <div class="peer-actions">
                <button type="button" class="tool-button tool-button-primary" data-peer-copy-invite>Copy invite</button>
                <button type="button" class="tool-button" data-peer-invite-qr-button aria-expanded="false">Show QR code</button>
              </div>
              <canvas data-peer-invite-qr role="img" aria-label="Room invite QR code" hidden></canvas>
              <details class="tool-details" data-peer-invite-field>
                <summary>View invite link</summary>
                <input class="tool-control" data-peer-invite aria-label="Invite link" readonly>
              </details>
            </div>
            <div class="peer-step" data-peer-manual hidden>
              <h2 class="tool-pane-title" data-peer-manual-title></h2>
              <label class="peer-check" data-peer-stun-field><input type="checkbox" data-peer-stun> Use STUN for different networks</label>
              <div class="peer-actions" data-peer-offer-field>
                <button type="button" class="tool-button tool-button-primary" data-peer-offer>Create offer</button>
              </div>
              <div data-peer-code-field hidden>
                <label class="tool-label"><span data-peer-code-label>Offer from the other device</span>
                  <textarea class="tool-control" data-peer-code rows="3" maxlength="90000" spellcheck="false"></textarea>
                </label>
                <div class="peer-actions">
                  <button type="button" class="tool-button tool-button-primary" data-peer-answer>Answer offer</button>
                  <button type="button" class="tool-button" data-peer-import-qr>Read QR image</button>
                  <a class="tool-button peer-scan-link" href="${scannerUrl}" data-tools-navigation="?tools=qr" data-peer-scan-offer>Scan offer</a>
                  <a class="tool-button peer-scan-link" href="${scannerUrl}" target="_blank" rel="noopener" data-peer-scan-answer hidden>Scan answer</a>
                  <button type="button" class="tool-text-button" data-peer-return-offer hidden>Show offer again</button>
                  <input data-peer-qr-file type="file" accept="image/*" hidden>
                </div>
              </div>
              <div data-peer-local-code-field hidden>
                <label class="tool-label"><span data-peer-local-label></span>
                  <textarea class="tool-control" data-peer-local-code rows="3" readonly></textarea>
                </label>
                <div class="peer-actions">
                  <button type="button" class="tool-button" data-peer-copy-code>Copy code</button>
                  <button type="button" class="tool-button" data-peer-show-qr aria-expanded="false">Show QR</button>
                  <button type="button" class="tool-button tool-button-primary" data-peer-enter-answer hidden>Enter answer</button>
                </div>
                <canvas data-peer-qr role="img" aria-label="QR pairing code" hidden></canvas>
              </div>
            </div>
          </section>
          <section class="tool-pane" data-peer-transfer-step hidden>
            <div class="peer-step" data-peer-send-fields>
              <h2 class="tool-pane-title">Send files</h2>
              <label class="tool-label">Files to send
                <input class="tool-control" type="file" multiple data-peer-file>
              </label>
              <div class="peer-actions">
                <button type="button" class="tool-button tool-button-primary" data-peer-send disabled>Send file</button>
              </div>
            </div>
            <div class="peer-incoming" data-peer-incoming hidden>
              <strong>Incoming file</strong>
              <p data-peer-incoming-name></p>
              <div class="peer-actions">
                <button type="button" class="tool-button tool-button-primary" data-peer-accept>Accept file</button>
                <button type="button" class="tool-button" data-peer-restart hidden>Start over</button>
                <button type="button" class="tool-button" data-peer-reject>Decline</button>
              </div>
            </div>
            <div class="peer-transfer-feedback">
              <progress data-peer-progress max="1" value="0" aria-label="Transfer progress" hidden></progress>
              <p class="tool-status peer-status" data-peer-transfer role="status"></p>
              <button type="button" class="tool-button peer-cancel" data-peer-cancel hidden>Cancel transfer</button>
            </div>
            <div class="peer-downloads" data-peer-downloads-box hidden>
              <div class="peer-actions">
                <button type="button" class="tool-button tool-button-primary" data-peer-download-all hidden>Download all</button>
              </div>
              <ul class="peer-download-list" data-peer-downloads></ul>
            </div>
          </section>
          <section class="tool-pane peer-chat" data-peer-chat-step hidden>
            <h2 class="tool-pane-title" data-peer-chat-title>Messages</h2>
            <ol class="peer-chat-log" data-peer-chat-log role="log" aria-label="Messages" tabindex="0"></ol>
            <form class="peer-chat-form" data-peer-chat-form>
              <label class="sr-only" for="peer-chat-input">Message</label>
              <input class="tool-control" id="peer-chat-input" data-peer-chat-input maxlength="1000" placeholder="Type a message">
              <button type="submit" class="tool-button tool-button-primary" data-peer-chat-send disabled>Send</button>
            </form>
            <p class="tool-status peer-status" data-peer-chat-status role="status"></p>
          </section>
          </div>
          <aside class="peer-diagram" aria-label="Connection status">
            <div class="peer-device-map">
              <span class="peer-device" data-peer-local-device><i></i><span>This device</span></span>
              <span class="peer-device-line"></span>
              <span class="peer-device" data-peer-remote-device><i></i><span>Other device</span></span>
            </div>
            <p class="peer-connection-label" data-peer-stage-label>Ready to pair</p>
          </aside>
        </div>
        <div class="tool-footer peer-feedback">
          <p class="tool-status peer-status" data-peer-connection role="status"></p>
          <p class="tool-status peer-status" data-peer-copy-status role="status"></p>
        </div>
      </section>`;
  }

  function mount(container) {
    const root = container.querySelector('.peer-share');
    const get = name => root.querySelector(`[data-peer-${name}]`);
    const status = get('connection');
    const copyStatus = get('copy-status');
    const transferStatus = get('transfer');
    const invite = get('invite');
    const password = get('password');
    const code = get('code');
    const localCode = get('local-code');
    const canvas = get('qr');
    const inviteQr = get('invite-qr');
    const codeQrButton = get('show-qr');
    const inviteQrButton = get('invite-qr-button');
    const passwordOptions = get('password-options');
    const progress = get('progress');
    const savePicker = typeof window.showSaveFilePicker === 'function';
    const params = window.readToolState();
    const roomInput = get('room');
    const file = get('file');
    const chatInput = get('chat-input');
    const chatLog = get('chat-log');
    const chatStatus = get('chat-status');
    const downloadsBox = get('downloads-box');
    const downloadsList = get('downloads');
    const downloadAllButton = get('download-all');
    const events = new AbortController();
    const options = { signal: events.signal };
    const deviceType = localDeviceType();
    const localDevice = get('local-device');
    const remoteDevice = get('remote-device');
    const pausedIncoming = new Map();
    const autoConsentedIds = new Set();
    const downloads = [];
    let connection;
    let transfer;
    let transferApi;
    let storageApi;
    let openReceiveStorage;
    let incoming;
    let incomingBatch;
    let batchAutoAccept = false;
    let sendBatch;
    let pausedSendBatch;
    let lastRelaySession;
    let reconnectTimer;
    let wakeLock;
    let wakeLockPending = false;
    let session = 0;
    let offerSeq = 0;
    let connected = false;
    let chatReady = false;
    let sendingChat = false;
    let members = 0;
    let pairing = false;
    let pending = false;
    let manualStage = '';
    let enteringAnswer = false;
    let answerChannel;
    const sharedOffer = params.get('offer') ?? '';
    const prefilledOffer = manualOffer.test(sharedOffer) ? sharedOffer : '';
    let mode = prefilledOffer ? 'manual' : params.get('broadcast') === '1' ? 'broadcast' : 'relay';
    const prefilledRoom = roomPattern.test(params.get('room') || '') ? params.get('room') : '';
    let intent = prefilledRoom || prefilledOffer ? 'join' : '';
    roomInput.value = prefilledRoom;
    code.value = prefilledOffer;

    function showDevice(element, side, type) {
      element.dataset.device = type;
      element.querySelector('span').textContent = `${side} ${deviceLabels[type]}`;
    }

    showDevice(localDevice, 'This', deviceType);
    showDevice(remoteDevice, 'Other', 'unknown');

    function updateChatButton() {
      get('chat-send').disabled = !chatReady || sendingChat || !chatInput.value.trim();
    }

    function syncWakeLock() {
      const wantLock = !events.signal.aborted && document.visibilityState === 'visible' &&
        Boolean(transfer?.busy || sendBatch);
      if (wantLock) {
        if (wakeLock || wakeLockPending || typeof navigator.wakeLock?.request !== 'function') return;
        wakeLockPending = true;
        navigator.wakeLock.request('screen').then(sentinel => {
          wakeLockPending = false;
          if (events.signal.aborted || document.visibilityState !== 'visible' || !(transfer?.busy || sendBatch)) {
            void sentinel.release().catch(() => {});
            return;
          }
          wakeLock = sentinel;
          sentinel.addEventListener('release', () => {
            if (wakeLock === sentinel) wakeLock = undefined;
          }, { once: true });
        }, () => {
          wakeLockPending = false;
        });
      } else if (wakeLock) {
        const current = wakeLock;
        wakeLock = undefined;
        void current.release().catch(() => {});
      }
    }

    function appendMessage(from, text) {
      if (!text.trim()) return;
      const item = document.createElement('li');
      const name = document.createElement('strong');
      const message = document.createElement('p');
      name.textContent = from;
      message.textContent = text;
      item.append(name, message);
      if (from === 'You') item.classList.add('is-own');
      chatLog.append(item);
      if (chatLog.childElementCount > 100) chatLog.firstElementChild.remove();
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    function addDownload(entry) {
      const row = document.createElement('li');
      const label = document.createElement('span');
      const button = document.createElement('button');
      const item = { ...entry, started: false };
      label.textContent = `${entry.name} (${formatBytes(entry.blob.size)})`;
      button.type = 'button';
      button.className = 'tool-button';
      button.textContent = 'Download';
      button.addEventListener('click', () => {
        window.downloadToolBlob(item.blob, item.name);
        item.started = true;
      }, options);
      row.append(label, button);
      downloadsList.append(row);
      downloads.push(item);
      downloadsBox.hidden = false;
      downloadAllButton.hidden = downloads.length < 2;
    }

    function discardAllDownloads() {
      for (const item of downloads) {
        if (item.started) item.storage?.release?.();
        else void item.storage?.discard?.();
      }
      downloads.length = 0;
      downloadsList.replaceChildren();
      downloadsBox.hidden = true;
      downloadAllButton.hidden = true;
    }

    function drawState() {
      const broadcast = mode === 'broadcast';
      const relay = mode !== 'manual';
      const creating = intent === 'create';
      const enterCode = (!pairing && intent === 'join') || (manualStage === 'offer' && enteringAnswer);
      const showInvite = relay && creating && pairing && Boolean(invite.value);
      const selectedFiles = [...file.files];
      const selectedTotal = selectedFiles.reduce((sum, item) => sum + item.size, 0);
      root.dataset.peerPhase = connected ? 'connected' : pairing ? 'pairing' : 'idle';
      get('stage-label').textContent = connected ? 'Connected' : pairing ? 'Waiting for peers' : 'Ready to pair';
      get('method-note').textContent = broadcast ? 'Invite up to seven other devices and send a message to everyone connected.'
        : relay ? 'Share a room link or scan an invite QR to connect.'
          : 'Exchange an offer and answer to connect without a relay.';
      root.querySelectorAll('[data-peer-mode]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.peerMode === mode));
      });
      get('modes').hidden = Boolean(intent);
      get('back').hidden = !intent || pairing;
      get('setup').hidden = (connected && !(broadcast && showInvite)) ||
        (relay && pairing && !showInvite) || manualStage === 'finished';
      get('choose').hidden = Boolean(intent);
      get('choose-create').textContent = relay ? 'Create room' : 'Create offer';
      get('choose-join').textContent = relay ? 'Join room' : 'Join with an offer';
      get('relay').hidden = !relay || !intent || pairing;
      get('room-title').textContent = creating ? 'Create an invite' : 'Join a room';
      get('room-field').hidden = creating;
      get('room-submit').textContent = creating ? 'Create invite' : 'Join room';
      get('scan-invite').hidden = creating;
      get('password-hint').textContent = creating ? 'If you set a password, share it separately.' : 'Enter a password if the sender set one.';
      get('invite-step').hidden = !showInvite;
      get('invite-title').textContent = broadcast ? 'Invite devices to this room' : 'Invite the other device';
      get('manual').hidden = relay || !intent;
      get('disconnect').hidden = !pairing;
      get('disconnect').textContent = relay ? 'Leave room' : connected ? 'Disconnect' : 'Cancel pairing';
      get('stun-field').hidden = pairing;
      get('offer-field').hidden = !creating || pairing;
      get('offer').disabled = pending || pairing;
      get('code-field').hidden = !enterCode;
      get('answer').disabled = pending;
      get('answer').textContent = manualStage === 'offer' ? 'Connect with answer' : 'Answer offer';
      get('code-label').textContent = manualStage === 'offer' ? 'Answer from the other device' : 'Offer from the other device';
      get('return-offer').hidden = manualStage !== 'offer';
      get('scan-offer').hidden = manualStage === 'offer';
      get('scan-answer').hidden = manualStage !== 'offer' || typeof BroadcastChannel !== 'function' ||
        typeof window.crypto?.randomUUID !== 'function';
      get('local-code-field').hidden = !localCode.value || enteringAnswer || manualStage === 'finished';
      get('enter-answer').hidden = manualStage !== 'offer';
      get('manual-title').textContent = manualStage === 'answer' ? 'Send back the answer'
        : enteringAnswer ? 'Connect with the answer'
        : manualStage === 'offer' ? 'Share the offer'
        : creating ? 'Create a pairing offer' : 'Join with a pairing offer';
      code.disabled = pending;
      get('transfer-step').hidden = broadcast || (!connected && !downloads.length && !transferStatus.textContent);
      get('send-fields').hidden = !connected || Boolean(transfer?.busy || sendBatch);
      get('send').disabled = !selectedFiles.length;
      get('send').textContent = selectedFiles.length > 1
        ? `Send ${selectedFiles.length} files (${formatBytes(selectedTotal)})`
        : 'Send file';
      get('cancel').hidden = !transfer?.canCancel;
      get('chat-step').hidden = !connected && !chatLog.childElementCount;
      get('chat-title').textContent = broadcast ? 'Room messages' : 'Messages';
      chatInput.placeholder = !chatReady ? 'Waiting for chat to connect…'
        : broadcast ? 'Message everyone in the room' : 'Type a message';
      chatInput.disabled = !chatReady;
      if (broadcast) {
        remoteDevice.dataset.device = 'unknown';
        remoteDevice.querySelector('span').textContent = members ? `${members} connected` : 'Room devices';
      } else if (remoteDevice.dataset.device === 'unknown') {
        showDevice(remoteDevice, 'Other', 'unknown');
      }
      updateChatButton();
    }

    function showQr(button, image, show) {
      image.hidden = !show;
      button.setAttribute('aria-expanded', String(show));
      button.textContent = show ? 'Hide QR code' : 'Show QR code';
    }

    function reset(message = '', keepIntent = false, preserveRecovery = false) {
      session += 1;
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      transfer?.close({ preserve: preserveRecovery });
      connection?.close();
      answerChannel?.close();
      answerChannel = undefined;
      transfer = undefined;
      connection = undefined;
      incoming = undefined;
      incomingBatch = null;
      if (!preserveRecovery) {
        sendBatch = null;
        pausedSendBatch = null;
        batchAutoAccept = false;
        pausedIncoming.clear();
        autoConsentedIds.clear();
        lastRelaySession = null;
      }
      pairing = false;
      pending = false;
      connected = false;
      chatReady = false;
      sendingChat = false;
      members = 0;
      chatInput.value = '';
      chatLog.replaceChildren();
      chatStatus.textContent = '';
      showDevice(remoteDevice, 'Other', 'unknown');
      manualStage = '';
      enteringAnswer = false;
      if (!keepIntent) {
        intent = '';
        roomInput.value = '';
        code.value = '';
        passwordOptions.open = false;
      }
      password.value = '';
      invite.value = '';
      localCode.value = '';
      copyStatus.textContent = '';
      status.textContent = message;
      get('incoming').hidden = true;
      get('restart').hidden = true;
      get('reject').disabled = false;
      get('invite-field').open = false;
      showQr(codeQrButton, canvas, false);
      showQr(inviteQrButton, inviteQr, false);
      syncWakeLock();
      drawState();
    }

    async function libraries() {
      const [transport, receiver, storage] = await Promise.all([import(connectionUrl), import(transferUrl), import(storageUrl)]);
      transferApi = receiver;
      storageApi = storage;
      openReceiveStorage = storage.openReceiveStorage;
      return transport;
    }

    function startNextSend(autoResume = false) {
      if (!transfer || !sendBatch || sendBatch.index >= sendBatch.total) return;
      const currentFile = sendBatch.files[sendBatch.index];
      const batch = sendBatch.total > 1
        ? { index: sendBatch.index + 1, total: sendBatch.total, totalSize: sendBatch.totalSize }
        : null;
      progress.hidden = true;
      transferStatus.textContent = batch
        ? `${autoResume ? 'Resuming' : 'Waiting for receiver'} (${batch.index} of ${batch.total}: ${currentFile.name})…`
        : autoResume ? `Resuming ${currentFile.name}…` : 'Waiting for the receiver to accept…';
      void transfer.offer(currentFile, { batch, autoResume });
      syncWakeLock();
      drawState();
    }

    async function acceptIncoming(item, { forceRestart = false, preferStaging = false } = {}) {
      if (!incoming || incoming !== item || !transfer) return;
      const current = transfer;
      const acceptButton = get('accept');
      const restartButton = get('restart');
      acceptButton.disabled = true;
      restartButton.disabled = true;
      get('reject').disabled = true;
      const offset = forceRestart ? 0 : item.partialOffset || 0;
      const chunks = forceRestart ? null : item.partialChunks || null;
      if (forceRestart && item.id) pausedIncoming.delete(item.id);
      if (item.batch?.total > 1) batchAutoAccept = true;
      if (item.id) autoConsentedIds.add(item.id);

      let writer = null;
      let tailHash = '';
      try {
        transferStatus.textContent = offset > 0 ? 'Preparing to resume…' : 'Preparing to receive…';
        if (offset > 0) {
          if (chunks) {
            tailHash = await transferApi.sliceDigest(new Blob(chunks), offset);
          } else if (item.id) {
            const diskPartial = await storageApi.findPartialReceive(item.id, item.size);
            if (diskPartial) tailHash = await transferApi.sliceDigest(diskPartial.file, offset);
          }
        }
        if (!(offset > 0 && chunks)) {
          writer = await openReceiveStorage({
            name: item.name,
            size: item.size,
            id: item.id,
            offset,
            preferStaging: preferStaging || Boolean(item.batch?.total > 1) || offset > 0
          }, transferApi.memoryLimit);
        }
        if (current !== transfer || incoming !== item) {
          if (writer) await writer.abort().catch(() => {});
          return;
        }
        incoming = undefined;
        get('incoming').hidden = true;
        get('restart').hidden = true;
        await current.accept(writer, { offset, tailHash, chunks });
        syncWakeLock();
      } catch (error) {
        if (current === transfer) {
          if (error.name === 'AbortError') {
            batchAutoAccept = false;
            transferStatus.textContent = '';
          } else {
            transferStatus.textContent = error.message;
          }
        }
      } finally {
        if (current === transfer) {
          acceptButton.disabled = false;
          restartButton.disabled = false;
          get('reject').disabled = false;
        }
      }
    }

    function callbacks(ticket) {
      return {
        deviceType,
        device(type) {
          if (session === ticket) showDevice(remoteDevice, 'Other', type);
        },
        chatReady(ready = true) {
          if (session !== ticket) return;
          chatReady = ready;
          drawState();
        },
        chat(text, from = 'Other device') {
          if (session === ticket) appendMessage(from, text);
        },
        members(count) {
          if (session !== ticket) return;
          members = count;
          connected = count > 0;
          chatReady = connected;
          status.textContent = connected ? `${count} other ${count === 1 ? 'device' : 'devices'} connected.`
            : 'Waiting for devices to join.';
          drawState();
        },
        open() {
          if (session !== ticket) return;
          clearTimeout(reconnectTimer);
          reconnectTimer = undefined;
          connected = true;
          status.textContent = 'Connected to one device.';
          transfer = transferApi.createTransfer({
            send: payload => connection.send(payload),
            update(message) {
              const prefix = sendBatch?.total > 1
                ? `File ${sendBatch.index + 1} of ${sendBatch.total} · `
                : incomingBatch?.total > 1
                  ? `File ${incomingBatch.index} of ${incomingBatch.total} · `
                  : '';
              transferStatus.textContent = `${prefix}${message}`;
              progress.hidden = false;
              syncWakeLock();
              drawState();
            },
            async offer(name, size, meta = {}) {
              const { id = '', batch = null, autoResume = false } = meta;
              const offerTicket = ++offerSeq;
              incomingBatch = batch;
              const memPartial = id ? pausedIncoming.get(id) : null;
              const diskPartial = (!memPartial && id && storageApi?.findPartialReceive)
                ? await storageApi.findPartialReceive(id, size)
                : null;
              if (session !== ticket || offerSeq !== offerTicket || !transfer) return;
              const partialOffset = memPartial ? memPartial.received : (diskPartial ? diskPartial.offset : 0);
              const partialChunks = memPartial?.chunks || null;
              const item = { name, size, id, batch, partialOffset, partialChunks };
              incoming = item;
              if (batchAutoAccept || (autoResume && id && autoConsentedIds.has(id))) {
                await acceptIncoming(item, {
                  forceRestart: false,
                  preferStaging: batchAutoAccept || partialOffset > 0
                });
                return;
              }
              progress.hidden = true;
              const resumeNote = partialOffset > 0 ? ` (${formatBytes(partialOffset)} already saved)` : '';
              get('incoming-name').textContent = batch?.total > 1
                ? `${batch.total} files · ${formatBytes(batch.totalSize)} (starting with ${name} · ${formatBytes(size)})${resumeNote}`
                : `${name} · ${formatBytes(size)}${resumeNote}`;
              get('accept').disabled = false;
              get('restart').disabled = false;
              get('restart').hidden = partialOffset === 0;
              get('accept').textContent = batch?.total > 1 ? 'Accept all'
                : partialOffset > 0 ? 'Resume file'
                : savePicker ? 'Choose save location' : 'Accept file';
              get('incoming').hidden = false;
              transferStatus.textContent = '';
              drawState();
            },
            progress(bytes, total) {
              progress.hidden = false;
              progress.value = total ? bytes / total : 1;
              const prefix = sendBatch?.total > 1
                ? `File ${sendBatch.index + 1} of ${sendBatch.total} · `
                : incomingBatch?.total > 1
                  ? `File ${incomingBatch.index} of ${incomingBatch.total} · `
                  : '';
              transferStatus.textContent = `${prefix}${formatBytes(bytes)} of ${formatBytes(total)}`;
            },
            done(message, blob, name, storage, completedId) {
              if (sendBatch) {
                if (message.startsWith('Sent ')) {
                  sendBatch.index += 1;
                  if (sendBatch.index < sendBatch.total) {
                    startNextSend(false);
                    return;
                  }
                  const count = sendBatch.total;
                  sendBatch = null;
                  pausedSendBatch = null;
                  file.value = '';
                  progress.hidden = true;
                  transferStatus.textContent = count > 1 ? `Sent ${count} files.` : message;
                  syncWakeLock();
                  drawState();
                  return;
                }
                sendBatch = null;
                pausedSendBatch = null;
              }
              if (name) {
                if (completedId) {
                  pausedIncoming.delete(completedId);
                  autoConsentedIds.delete(completedId);
                }
                if (blob) addDownload({ blob, name, storage });
                if (incomingBatch && incomingBatch.index >= incomingBatch.total) {
                  batchAutoAccept = false;
                  incomingBatch = null;
                }
              } else {
                batchAutoAccept = false;
                incomingBatch = null;
              }
              progress.hidden = true;
              transferStatus.textContent = message;
              syncWakeLock();
              drawState();
            },
            paused(partial) {
              if (partial?.id) pausedIncoming.set(partial.id, partial);
            },
            failed(error) {
              if (sendBatch) {
                pausedSendBatch = sendBatch;
                sendBatch = null;
              }
              batchAutoAccept = false;
              progress.hidden = true;
              transferStatus.textContent = error.message;
              syncWakeLock();
              if (mode === 'relay' && lastRelaySession) {
                reset('Connection interrupted. Reconnect or wait to resume…', true, true);
                reconnectTimer = setTimeout(() => {
                  if (!events.signal.aborted && !connected && lastRelaySession) void rejoinRelay(lastRelaySession);
                }, 1500);
              } else {
                reset('Disconnected. Pair again to retry.', false, true);
              }
            }
          });
          if (pausedSendBatch) {
            sendBatch = pausedSendBatch;
            pausedSendBatch = null;
            startNextSend(true);
          }
          drawState();
        },
        message(data) { if (session === ticket) transfer?.receive(data); },
        close(message) {
          if (session !== ticket) return;
          if (sendBatch) {
            pausedSendBatch = sendBatch;
            sendBatch = null;
          }
          if (transfer?.busy) transferStatus.textContent = 'Transfer paused.';
          reset(message, mode === 'relay' && Boolean(lastRelaySession), mode === 'relay' && Boolean(lastRelaySession));
        },
        interrupted() {
          if (session !== ticket) return;
          if (sendBatch) {
            pausedSendBatch = sendBatch;
            sendBatch = null;
          }
          if (transfer?.busy) {
            transferStatus.textContent = 'Transfer paused. It will resume automatically when reconnected.';
          }
          transfer?.close({ preserve: true });
          transfer = undefined;
          incoming = undefined;
          batchAutoAccept = false;
          connected = false;
          chatReady = false;
          showDevice(remoteDevice, 'Other', 'unknown');
          get('incoming').hidden = true;
          get('restart').hidden = true;
          get('reject').disabled = false;
          status.textContent = 'Connection lost. This room is still open for the other device to rejoin.';
          syncWakeLock();
          drawState();
        },
        notice(message) { if (session === ticket && !connected) status.textContent = message; }
      };
    }

    function parseRoom() {
      const value = roomInput.value.trim();
      if (roomPattern.test(value)) return { room: value, protectedRoom: value === prefilledRoom && params.get('protected') === '1' };
      try {
        const query = new URLSearchParams(new URL(value).hash.slice(1));
        const room = query.get('room');
        if (roomPattern.test(room || '')) return {
          room, protectedRoom: query.get('protected') === '1', broadcast: query.get('broadcast') === '1'
        };
      } catch {}
      throw new Error('Paste a valid invite link or room ID.');
    }

    async function join(create) {
      if (pairing) return;
      let room;
      try {
        if (create) {
          room = window.crypto.randomUUID().replaceAll('-', '');
        } else {
          const parsed = parseRoom();
          room = parsed.room;
          if (parsed.broadcast !== undefined) mode = parsed.broadcast ? 'broadcast' : 'relay';
          if (parsed.protectedRoom && !password.value) {
            passwordOptions.open = true;
            password.focus();
            throw new Error('Enter the room password to join.');
          }
        }
      } catch (error) {
        status.textContent = error.message;
        return;
      }
      const ticket = ++session;
      pairing = true;
      drawState();
      status.textContent = 'Connecting to public relays…';
      const secret = password.value;
      password.value = '';
      try {
        const { relayConnection, broadcastConnection } = await libraries();
        if (session !== ticket) return;
        const broadcast = mode === 'broadcast';
        if (!broadcast) lastRelaySession = { room, secret };
        const connect = broadcast ? broadcastConnection : relayConnection;
        const next = await connect(callbacks(ticket), room, secret);
        if (session !== ticket) { next.close(); return; }
        connection = next;
        roomInput.value = room;
        const link = new URL(inviteUrl);
        link.hash = new URLSearchParams({ room, ...(secret && { protected: '1' }), ...(broadcast && { broadcast: '1' }) });
        invite.value = link.href;
        drawState();
        if (!connected) status.textContent = broadcast ? 'Waiting for devices to join.' : 'Waiting for the other device to join.';
      } catch (error) {
        if (session === ticket) reset(error.message, true, Boolean(lastRelaySession));
      }
    }

    async function rejoinRelay(saved) {
      if (events.signal.aborted || connected || mode !== 'relay' || !saved) return;
      reset('Reconnecting to room…', true, true);
      mode = 'relay';
      intent = 'join';
      roomInput.value = saved.room;
      password.value = saved.secret;
      await join(false);
    }

    function showCode(value, type) {
      localCode.value = value;
      get('local-label').textContent = `Send this ${type} to the other device`;
      showQr(codeQrButton, canvas, false);
    }

    async function pair(operation) {
      if (pending) return;
      const continuing = operation === 'finish';
      const ticket = continuing ? session : ++session;
      pending = true;
      pairing = true;
      drawState();
      status.textContent = continuing ? 'Connecting to the other device…' : 'Preparing pairing code…';
      try {
        if (!continuing) {
          const { manualConnection } = await libraries();
          if (session !== ticket) return;
          connection = manualConnection(callbacks(ticket), get('stun').checked);
        }
        const outgoing = await connection[operation](code.value);
        if (session !== ticket) return;
        if (continuing) {
          manualStage = 'finished';
          answerChannel?.close();
          answerChannel = undefined;
        } else {
          manualStage = operation;
          showCode(outgoing, operation);
          code.value = '';
        }
        if (!connected) status.textContent = operation === 'offer'
          ? 'Share this offer, then paste the answer here.'
          : 'Waiting for the sender to finish pairing.';
      } catch (error) {
        if (session !== ticket) return;
        if (continuing) status.textContent = error.message;
        else reset(error.message, true);
      } finally {
        if (session === ticket) {
          pending = false;
          drawState();
        }
      }
    }

    document.addEventListener('visibilitychange', () => {
      syncWakeLock();
      if (document.visibilityState !== 'visible' || connected || mode !== 'relay' || !lastRelaySession) return;
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        if (events.signal.aborted || connected || mode !== 'relay' || !lastRelaySession) return;
        void rejoinRelay(lastRelaySession);
      }, 2500);
    }, options);

    root.querySelectorAll('[data-peer-mode]').forEach(button => button.addEventListener('click', () => {
      if (mode === button.dataset.peerMode) return;
      if (transfer?.busy) transferStatus.textContent = 'Transfer interrupted.';
      reset();
      mode = button.dataset.peerMode;
      drawState();
    }, options));
    function choose(next) {
      intent = next;
      status.textContent = '';
      drawState();
      if (next === 'join') (mode === 'manual' ? code : roomInput).focus();
      else get(mode === 'manual' ? 'offer' : 'room-submit').focus();
    }

    get('choose-create').addEventListener('click', () => choose('create'), options);
    get('choose-join').addEventListener('click', () => choose('join'), options);
    get('back').addEventListener('click', () => {
      reset();
      get('choose-create').focus();
    }, options);
    get('relay').addEventListener('submit', event => {
      event.preventDefault();
      void join(intent === 'create');
    }, options);
    roomInput.addEventListener('input', () => {
      try {
        if (parseRoom().protectedRoom) passwordOptions.open = true;
      } catch {}
    }, options);
    get('disconnect').addEventListener('click', () => {
      if (transfer?.busy) transferStatus.textContent = 'Transfer interrupted.';
      reset();
    }, options);
    get('copy-invite').addEventListener('click', () => window.copyToolText(invite.value, copyStatus, invite), options);
    get('offer').addEventListener('click', () => pair('offer'), options);
    get('answer').addEventListener('click', () => pair(manualStage === 'offer' ? 'finish' : 'answer'), options);
    get('enter-answer').addEventListener('click', () => {
      enteringAnswer = true;
      drawState();
      code.focus();
    }, options);
    get('return-offer').addEventListener('click', () => {
      enteringAnswer = false;
      drawState();
    }, options);
    get('scan-answer').addEventListener('click', () => {
      if (manualStage !== 'offer') return;
      answerChannel?.close();
      const handoff = window.crypto.randomUUID().replaceAll('-', '');
      const bridge = new BroadcastChannel(`portfolio-peer-answer:${handoff}`);
      answerChannel = bridge;
      bridge.addEventListener('message', event => {
        if (answerChannel !== bridge || manualStage !== 'offer' || pending ||
            typeof event.data?.answer !== 'string' || !manualAnswer.test(event.data.answer)) return;
        code.value = event.data.answer;
        bridge.postMessage({ received: true });
        void pair('finish');
      }, options);
      const url = new URL(scannerUrl);
      url.hash = new URLSearchParams({ handoff });
      get('scan-answer').href = url.href;
    }, options);
    get('copy-code').addEventListener('click', () => window.copyToolText(localCode.value, copyStatus, localCode), options);
    function toggleQr(button, image, text) {
      if (!image.hidden) { showQr(button, image, false); return; }
      try {
        const qr = window.qrcodegen.QrCode.encodeText(text, window.qrcodegen.QrCode.Ecc.LOW);
        const scale = 4;
        image.width = image.height = (qr.size + 8) * scale;
        const context = image.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, image.width, image.height);
        context.fillStyle = '#000';
        for (let y = 0; y < qr.size; y += 1) {
          for (let x = 0; x < qr.size; x += 1) {
            if (qr.getModule(x, y)) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
          }
        }
        showQr(button, image, true);
      } catch {
        copyStatus.textContent = 'This code does not fit in a QR image. Use the copy button.';
      }
    }
    codeQrButton.addEventListener('click', () => toggleQr(codeQrButton, canvas, localCode.value), options);
    inviteQrButton.addEventListener('click', () => toggleQr(inviteQrButton, inviteQr, invite.value), options);
    const qrFile = get('qr-file');
    get('import-qr').addEventListener('click', () => qrFile.click(), options);
    qrFile.addEventListener('change', async () => {
      const image = qrFile.files[0];
      qrFile.value = '';
      if (!image) return;
      const ticket = session;
      let bitmap;
      try {
        if (image.size > 20 * 1024 * 1024) throw new Error('Choose a QR image under 20 MiB.');
        bitmap = await createImageBitmap(image);
        if (session !== ticket) return;
        const sample = document.createElement('canvas');
        const ratio = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        sample.width = Math.max(1, Math.round(bitmap.width * ratio));
        sample.height = Math.max(1, Math.round(bitmap.height * ratio));
        const context = sample.getContext('2d');
        context.drawImage(bitmap, 0, 0, sample.width, sample.height);
        const pixels = context.getImageData(0, 0, sample.width, sample.height);
        const decoded = window.jsQR(pixels.data, pixels.width, pixels.height);
        if (!decoded?.data.startsWith('pf1-')) throw new Error('No pairing QR code was found in the image.');
        code.value = decoded.data;
        status.textContent = 'Pairing code loaded.';
      } catch (error) {
        if (session === ticket) status.textContent = error.message;
      } finally {
        bitmap?.close();
      }
    }, options);

    file.addEventListener('change', drawState, options);
    get('send').addEventListener('click', () => {
      const selected = [...file.files];
      if (!connected || transfer?.busy || sendBatch || !selected.length) return;
      sendBatch = {
        files: selected,
        index: 0,
        total: selected.length,
        totalSize: selected.reduce((sum, item) => sum + item.size, 0)
      };
      pausedSendBatch = null;
      startNextSend(false);
    }, options);
    get('accept').addEventListener('click', () => {
      if (incoming) void acceptIncoming(incoming, { forceRestart: false });
    }, options);
    get('restart').addEventListener('click', () => {
      if (incoming) void acceptIncoming(incoming, { forceRestart: true });
    }, options);
    get('reject').addEventListener('click', () => {
      if (incoming?.id) {
        pausedIncoming.delete(incoming.id);
        autoConsentedIds.delete(incoming.id);
      }
      incoming = undefined;
      incomingBatch = null;
      batchAutoAccept = false;
      get('incoming').hidden = true;
      get('restart').hidden = true;
      void transfer?.reject();
      transferStatus.textContent = 'File declined.';
      drawState();
    }, options);
    get('cancel').addEventListener('click', () => {
      if (incoming?.id) pausedIncoming.delete(incoming.id);
      sendBatch = null;
      pausedSendBatch = null;
      batchAutoAccept = false;
      incomingBatch = null;
      void transfer?.cancel();
      syncWakeLock();
    }, options);
    chatInput.addEventListener('input', updateChatButton, options);
    get('chat-form').addEventListener('submit', async event => {
      event.preventDefault();
      const draft = chatInput.value;
      const text = draft.trim();
      if (!text || !chatReady || sendingChat || !connection) return;
      if (text.length > chatInput.maxLength) {
        chatStatus.textContent = `Messages can be up to ${chatInput.maxLength} characters.`;
        return;
      }
      const ticket = session;
      sendingChat = true;
      updateChatButton();
      chatStatus.textContent = '';
      try {
        const targets = mode === 'broadcast' ? members : 1;
        const count = await connection.chat(text);
        if (ticket !== session) return;
        if (!count) throw new Error('No connected device received the message. Try again.');
        appendMessage('You', text);
        if (chatInput.value === draft) chatInput.value = '';
        if (mode === 'broadcast') chatStatus.textContent = count < targets
          ? `Sent to ${count} of ${targets} devices.`
          : `Sent to ${count} ${count === 1 ? 'device' : 'devices'}.`;
      } catch (error) {
        if (ticket === session) chatStatus.textContent = error.message;
      } finally {
        if (ticket === session) {
          sendingChat = false;
          updateChatButton();
        }
      }
    }, options);
    downloadAllButton.addEventListener('click', () => {
      for (const item of downloads) {
        window.downloadToolBlob(item.blob, item.name);
        item.started = true;
      }
    }, options);

    drawState();
    if (prefilledOffer) {
      status.textContent = 'Pairing offer loaded. Answer it, then send the answer back.';
    } else if (roomInput.value) {
      if (params.get('protected') === '1') {
        passwordOptions.open = true;
        status.textContent = 'Enter the room password, then join.';
      }
      else void join(false);
    }
    return () => { events.abort(); discardAllDownloads(); reset(); };
  }

  window.portfolioTools.set('peer-share', {
    title: 'Peer-to-Peer File Share',
    description: 'Send files directly between browsers using a private invite or manual pairing codes.',
    pageClass: 'compact-tool-page',
    share: false,
    render,
    mount
  });
})();
