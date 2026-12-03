(function () {
  'use strict';

  const scriptUrl = document.currentScript.src;
  const connectionUrl = new URL('./connection.mjs', scriptUrl).href;
  const transferUrl = new URL('./transfer.mjs', scriptUrl).href;
  const storageUrl = new URL('./storage.mjs', scriptUrl).href;
  const inviteUrl = new URL('../../?tools=peer-share', scriptUrl).href;
  const scannerUrl = new URL('../../?tools=qr', scriptUrl).href;
  const roomPattern = /^(?:g?[a-f0-9]{32}|r[0-9A-Za-z]{22})$/;
  const hostedRoomStorageKey = 'portfolio-peer-share-host';
  const manualOffer = /^pf1-o[gr]\.[\w-]{1,88000}$/;
  const manualAnswer = /^pf1-a[gr]\.[\w-]{1,88000}$/;
  const largeBroadcastThreshold = 10 * 1024 * 1024;
  const groupMaxUsers = 25;
  const deviceLabels = { phone: 'Phone', tablet: 'Tablet', computer: 'Computer', unknown: 'Other device' };
  const phaseIcons = {
    ready: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
    waiting: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5V8l2.5 1.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    reconnecting: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    connected: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    failed: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'
  };

  function localDeviceType() {
    const { userAgent, userAgentData, platform, maxTouchPoints } = window.navigator;
    if (/iPad|Tablet/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)) return 'tablet';
    if (userAgentData?.mobile || /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(userAgent)) return 'phone';
    if (/Android/i.test(userAgent)) return 'tablet';
    return userAgent ? 'computer' : 'unknown';
  }

  function formatBytes(bytes) {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    const unit = Math.min(units.length - 1, bytes ? Math.max(0, Math.floor(Math.log(bytes) / Math.log(1024))) : 0);
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / 1024 ** unit)} ${units[unit]}`;
  }

  function formatEta(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    if (seconds < 60) return `~${seconds}s left`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `~${mins}m ${secs}s left`;
  }

  function formatTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function evaluatePassword(pw) {
    if (!pw) return null;
    let score = 0;
    if (pw.length >= 8) score += 1;
    if (pw.length >= 14) score += 1;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
    if (pw.length < 6 || score <= 1) return { level: 'weak', label: 'Strength: Weak — use 8+ characters with mixed types.' };
    if (score <= 3) return { level: 'fair', label: 'Strength: Fair — add length or symbols for stronger rooms.' };
    return { level: 'strong', label: 'Strength: Strong.' };
  }

  function renderCapacityInput(name, disabled = false) {
    const id = `peer-${name}`;
    return `
      <div class="peer-capacity-field" data-peer-${name}-field ${disabled ? 'hidden' : ''}>
        <label class="tool-label" for="${id}">Max users (including you)</label>
        <div class="tool-number-stepper">
          <button type="button" class="tool-button" data-peer-capacity-step="-1" aria-label="Decrease max users">−</button>
          <input id="${id}" class="tool-control" type="number" data-peer-${name} min="2" max="${groupMaxUsers}" step="1" value="2" required aria-describedby="${id}-range" ${disabled ? 'disabled' : ''}>
          <button type="button" class="tool-button" data-peer-capacity-step="1" aria-label="Increase max users">+</button>
        </div>
        <small id="${id}-range" class="tool-note">2–${groupMaxUsers} people</small>
      </div>`;
  }

  function render() {
    return `
      <section class="tool-workspace peer-share" data-peer-phase="ready">
        <div class="tool-toolbar">
          <div class="peer-toolbar-left">
            <div class="tool-button-group" data-peer-modes role="group" aria-label="Pairing method">
              <button type="button" class="tool-button" data-peer-mode="relay">Quick room</button>
              <button type="button" class="tool-button" data-peer-mode="manual">Manual pairing</button>
            </div>
            <button type="button" class="tool-button peer-toolbar-button" data-peer-back hidden>Back</button>
            <button type="button" class="tool-button peer-toolbar-button" data-peer-disconnect hidden>Leave room</button>
            <button type="button" class="tool-button tool-button-primary peer-toolbar-button" data-peer-claim-host hidden>Claim host</button>
          </div>
          <button type="button" class="tool-button peer-help-button" data-peer-help aria-expanded="false" aria-controls="peer-help-panel" aria-label="How it works" title="How it works">?</button>
        </div>
        <div class="peer-help-panel" id="peer-help-panel" data-peer-help-panel hidden>
          <p><strong>Quick room (2–${groupMaxUsers} people):</strong> WebRTC session offers and answers pass through public Nostr relays so devices can find each other by invite link or QR. The host can change the limit and resume the same room after refreshing their tab. If the host disconnects, a participant can claim host. If everyone leaves, the next visitor can reopen the same invite with the default limit. Room passwords encrypt the handshake locally and are never added to invite links or stored.</p>
          <p><strong>Manual pairing:</strong> Exchanges base64 WebRTC SDP descriptors by copy/paste or QR with zero signaling servers. Public STUN is contacted only if checked.</p>
          <p><strong>Direct transfer &amp; verification:</strong> Files stream in 16 KiB chunks over a reliable WebRTC data channel, write to browser OPFS disk storage when supported (or up to 256 MiB in memory), support byte-offset resume on reconnect, and verify a full-file SHA-256 digest on completion. Compare the 4-word verification code out-of-band to confirm DTLS keys match.</p>
        </div>
        <div class="peer-stage">
          <div class="peer-stage-controls">
            <div class="peer-alert-banner" data-peer-alert role="alert" hidden>
              <div class="peer-alert-head" data-peer-alert-head></div>
              <p data-peer-alert-detail></p>
              <div class="peer-actions" data-peer-alert-actions hidden>
                <button type="button" class="tool-button tool-button-primary peer-button-compact" data-peer-alert-retry hidden>Try again</button>
                <button type="button" class="tool-button peer-button-compact" data-peer-alert-edit hidden>Edit room / password</button>
                <button type="button" class="tool-button peer-button-compact" data-peer-alert-manual hidden>Switch to Manual pairing</button>
                <button type="button" class="tool-button peer-button-compact" data-peer-alert-dismiss hidden>Dismiss</button>
              </div>
            </div>
            <section class="tool-pane" data-peer-setup>
              <div class="peer-step peer-joining-card" data-peer-joining hidden>
                <h2 class="tool-pane-title" data-peer-joining-title>Joining room…</h2>
                <p class="tool-workspace-note" data-peer-joining-note>Connecting to public Nostr relays and looking for the host.</p>
                <p class="peer-joining-meta" data-peer-joining-room></p>
              </div>
              <div class="peer-step" data-peer-choose>
                <h2 class="peer-stage-title" data-peer-choose-title>Quick room</h2>
                <p class="tool-workspace-note" data-peer-method-note></p>
                <div class="peer-actions">
                  <button type="button" class="tool-button tool-button-primary" data-peer-choose-create>Create room</button>
                  <button type="button" class="tool-button" data-peer-choose-join>Join room</button>
                </div>
              </div>
              <form class="peer-step" data-peer-relay hidden>
                <h2 class="tool-pane-title" data-peer-room-title></h2>
                <p class="tool-workspace-note" data-peer-relay-note></p>
                <label class="tool-label" data-peer-room-field>Invite link or room ID
                  <input class="tool-control" type="text" data-peer-room maxlength="2048" placeholder="Paste an invite link or room ID" spellcheck="false">
                </label>
                ${renderCapacityInput('capacity', true)}
                <details class="tool-details peer-password" data-peer-password-options>
                  <summary data-peer-password-label>Room password (optional)</summary>
                  <label class="tool-label">Password
                    <input class="tool-control" type="password" data-peer-password autocomplete="off" maxlength="128">
                  </label>
                  <p class="peer-password-strength" data-peer-password-strength hidden></p>
                  <p class="tool-workspace-note" data-peer-password-hint></p>
                </details>
                <label class="peer-check" data-peer-lock-field hidden>
                  <input type="checkbox" data-peer-lock>
                  <span>Lock room after first peer joins<small>Enforced client-side only while this creator tab stays open.</small></span>
                </label>
                <div class="peer-actions">
                  <button type="submit" class="tool-button tool-button-primary" data-peer-room-submit></button>
                  <a class="tool-button peer-scan-link" href="${scannerUrl}" data-tools-navigation="?tools=qr" data-peer-scan-invite>Scan an invite QR</a>
                </div>
              </form>
              <div class="peer-step" data-peer-invite-step hidden>
                <form class="peer-step" data-peer-capacity-form>
                  ${renderCapacityInput('live-capacity')}
                  <div class="peer-actions">
                    <button type="submit" class="tool-button peer-capacity-submit" data-peer-capacity-submit>
                      <span>Update room limit</span><span>Updated!</span>
                    </button>
                  </div>
                  <span class="sr-only" data-peer-capacity-confirmation role="status"></span>
                  <p class="tool-status peer-status" data-peer-capacity-status role="status"></p>
                </form>
                <details class="tool-details peer-invite-collapse" data-peer-invite-details open>
                  <summary data-peer-invite-title>Invite people</summary>
                  <p class="tool-workspace-note" data-peer-invite-note>Share the invite link or scan the QR code to join.</p>
                  <label class="peer-check" data-peer-live-lock-field hidden>
                    <input type="checkbox" data-peer-live-lock>
                    <span>Lock room after first peer joins<small>Enforced client-side only while this creator tab stays open.</small></span>
                  </label>
                  <p class="peer-warning-box" data-peer-lock-banner hidden>Room is locked — new join attempts are rejected while this tab remains open.</p>
                  <div class="peer-invite-row" data-peer-invite-row data-qr-hidden="true">
                    <canvas data-peer-invite-qr role="img" aria-label="Room invite QR code" hidden></canvas>
                    <div class="peer-invite-link-box">
                      <p class="peer-invite-text" data-peer-invite aria-label="Invite link"></p>
                      <div class="peer-actions">
                        <button type="button" class="tool-button tool-button-primary" data-peer-copy-invite>Copy invite</button>
                        <button type="button" class="tool-button" data-peer-invite-qr-button aria-expanded="false">Show QR code</button>
                      </div>
                    </div>
                  </div>
                </details>
              </div>
              <div class="peer-step" data-peer-manual hidden>
                <h2 class="tool-pane-title" data-peer-manual-title></h2>
                <p class="tool-workspace-note" data-peer-manual-note></p>
                <label class="peer-check" data-peer-stun-field>
                  <input type="checkbox" data-peer-stun>
                  <span>Use STUN for different networks<small>Contacts a public STUN server only if checked.</small></span>
                </label>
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
                    <button type="button" class="tool-button" data-peer-return-offer hidden>Show offer again</button>
                    <input data-peer-qr-file type="file" accept="image/*" hidden>
                  </div>
                </div>
                <div data-peer-local-code-field hidden>
                  <label class="tool-label"><span data-peer-local-label></span>
                    <textarea class="tool-control" data-peer-local-code rows="3" readonly></textarea>
                  </label>
                  <div class="peer-actions">
                    <button type="button" class="tool-button" data-peer-copy-code>Copy code</button>
                    <button type="button" class="tool-button" data-peer-show-qr aria-expanded="false">Show QR code</button>
                    <button type="button" class="tool-button tool-button-primary" data-peer-enter-answer hidden>Enter answer</button>
                  </div>
                  <canvas data-peer-qr role="img" aria-label="QR pairing code" hidden></canvas>
                </div>
              </div>
            </section>
            <section class="tool-pane" data-peer-transfer-step hidden>
              <div class="peer-step" data-peer-send-fields>
                <div class="peer-send-head">
                  <h2 class="tool-pane-title">Send files</h2>
                  <label class="peer-recipient-bar" data-peer-recipient-bar hidden>
                    <span>To</span>
                    <select class="tool-control" data-peer-recipient aria-label="Recipient"></select>
                  </label>
                </div>
                <p class="peer-warning-box" data-peer-broadcast-warn hidden></p>
                <p class="peer-warning-box" data-peer-storage-warn hidden></p>
                <div class="peer-dropzone" data-peer-dropzone tabindex="0" role="button" aria-label="Drop files here or choose files to send">
                  <p>Drop files, paste images, or choose files</p>
                  <button type="button" class="tool-button tool-button-primary peer-button-compact" data-peer-choose-files tabindex="-1">Choose files</button>
                  <input type="file" multiple data-peer-file hidden>
                </div>
              </div>
              <div class="peer-incoming" data-peer-incoming hidden>
                <strong>Incoming file</strong>
                <p data-peer-incoming-name></p>
                <div class="peer-actions">
                  <button type="button" class="tool-button tool-button-primary peer-button-compact" data-peer-accept>Accept file</button>
                  <button type="button" class="tool-button peer-button-compact" data-peer-restart hidden>Start over</button>
                  <button type="button" class="tool-button peer-button-compact" data-peer-reject>Decline</button>
                </div>
              </div>
              <p class="peer-error-box" data-peer-transfer-error role="alert" hidden></p>
              <p class="tool-status peer-status" data-peer-transfer role="status"></p>
              <div class="peer-queue-header" data-peer-queue-header hidden>
                <strong data-peer-queue-count>Transfers</strong>
                <div class="peer-queue-bulk">
                  <button type="button" class="tool-button tool-button-primary peer-button-compact" data-peer-download-all hidden>Download all</button>
                  <button type="button" class="tool-button peer-button-compact" data-peer-clear-done hidden>Clear finished</button>
                </div>
              </div>
              <ul class="peer-queue" data-peer-queue aria-label="File transfer queue"></ul>
            </section>
          </div>
          <div class="peer-stage-aside">
            <aside class="peer-diagram" aria-label="Connection status">
              <div class="peer-status-badge" data-peer-badge role="status" aria-live="polite"></div>
              <div class="peer-diagram-nodes">
                <div class="peer-node peer-node-local" data-peer-local-device>
                  <span class="peer-device-icon" data-device="computer" aria-hidden="true"></span>
                  <div class="peer-node-meta">
                    <strong>This device</strong>
                    <small>You</small>
                  </div>
                </div>
                <span class="peer-link-line" aria-hidden="true"></span>
                <div class="peer-peer-stack" data-peer-nodes></div>
              </div>
              <div class="peer-telemetry" data-peer-telemetry hidden></div>
            </aside>
            <section class="tool-pane peer-chat" data-peer-chat-step hidden>
              <div class="peer-chat-header">
                <h2 class="tool-pane-title" data-peer-chat-title>Messages</h2>
                <button type="button" class="tool-button peer-button-compact" data-peer-chat-clear hidden>Clear history</button>
              </div>
              <ol class="peer-chat-log" data-peer-chat-log role="log" aria-label="Messages" tabindex="0">
                <li class="peer-chat-empty" data-peer-chat-empty>No messages yet. Type below or paste text/images.</li>
              </ol>
              <form class="peer-chat-form" data-peer-chat-form>
                <label class="sr-only" for="peer-chat-input">Message</label>
                <input class="tool-control" id="peer-chat-input" data-peer-chat-input maxlength="1000" placeholder="Type a message">
                <button type="submit" class="tool-button tool-button-primary peer-button-compact" data-peer-chat-send disabled>Send</button>
              </form>
              <p class="tool-status peer-status" data-peer-chat-status role="status"></p>
            </section>
          </div>
        </div>
        <div class="peer-footer-bar">
          <p class="peer-privacy-line">Quick rooms use third-party relays for signaling. File data goes directly peer-to-peer, and peers can see each other's IP addresses.</p>
        </div>
      </section>`;
  }

  function mount(container) {
    const root = container.querySelector('.peer-share');
    const get = name => root.querySelector(`[data-peer-${name}]`);
    const helpButton = get('help');
    const helpPanel = get('help-panel');
    const transferStatus = get('transfer');
    const transferError = get('transfer-error');
    const alertBox = get('alert');
    const alertHead = get('alert-head');
    const alertDetail = get('alert-detail');
    const alertActions = get('alert-actions');
    const alertRetryButton = get('alert-retry');
    const alertEditButton = get('alert-edit');
    const alertManualButton = get('alert-manual');
    const alertDismissButton = get('alert-dismiss');
    const invite = get('invite');
    const inviteRow = get('invite-row');
    const inviteDetails = get('invite-details');
    const password = get('password');
    const passwordStrength = get('password-strength');
    const lockInput = get('lock');
    const liveLockInput = get('live-lock');
    const code = get('code');
    const localCode = get('local-code');
    const canvas = get('qr');
    const inviteQr = get('invite-qr');
    const codeQrButton = get('show-qr');
    const inviteQrButton = get('invite-qr-button');
    const passwordOptions = get('password-options');
    const savePicker = typeof window.showSaveFilePicker === 'function';
    const params = window.readToolState();
    const roomInput = get('room');
    const capacityInput = get('capacity');
    const liveCapacity = get('live-capacity');
    const capacitySubmit = get('capacity-submit');
    const capacityConfirmation = get('capacity-confirmation');
    const capacityStatus = get('capacity-status');
    const fileInput = get('file');
    const dropzone = get('dropzone');
    const recipientBar = get('recipient-bar');
    const recipientSelect = get('recipient');
    const broadcastWarn = get('broadcast-warn');
    const storageWarn = get('storage-warn');
    const queueList = get('queue');
    const queueHeader = get('queue-header');
    const queueCount = get('queue-count');
    const downloadAllButton = get('download-all');
    const clearDoneButton = get('clear-done');
    const chatInput = get('chat-input');
    const chatLog = get('chat-log');
    const chatEmpty = get('chat-empty');
    const chatClearButton = get('chat-clear');
    const chatStatus = get('chat-status');
    const badge = get('badge');
    const localDevice = get('local-device');
    const nodesStack = get('nodes');
    const telemetryBox = get('telemetry');
    const events = new AbortController();
    const options = { signal: events.signal };
    const deviceType = localDeviceType();

    const peers = new Map();
    const pausedIncoming = new Map();
    const autoConsentedIds = new Set();
    const pendingOffers = [];
    const queueItems = [];
    const chatMessages = [];
    const copyTimers = new Map();
    let pausedSendItems = [];

    let connection;
    let pendingClosePromise = Promise.resolve();
    let transferApi;
    let storageApi;
    let openReceiveStorage;
    let activeOffer = null;
    let lastRelaySession = null;
    let pageUnloading = false;
    let reconnectTimer;
    let hiddenAt = 0;
    let wakeLock;
    let wakeLockPending = false;
    let session = 0;
    let offerSeq = 0;
    let qidSeq = 0;
    let phase = 'ready';
    let failedReason = '';
    let lastErrorCode = '';
    let roomLocked = false;
    let roomOccupancy = 1;
    let roomMaxUsers = 2;
    let capacityFeedbackTimer;
    let pairing = false;
    let pending = false;
    let manualStage = '';
    let manualFeedback = '';
    let enteringAnswer = false;
    let answerChannel;
    let sendingChat = false;
    let qrCollapsedOnConnect = false;

    const sharedOffer = params.get('offer') ?? '';
    const prefilledOffer = manualOffer.test(sharedOffer) ? sharedOffer : '';
    const sharedRoom = params.get('room') ?? '';
    const prefilledRoom = roomPattern.test(sharedRoom) ? sharedRoom : '';
    let hostToResume = prefilledOffer ? null : readHostedRoom();
    let roomKind = prefilledRoom ? getRoomKind(prefilledRoom, params) : 'hosted';
    let mode = prefilledOffer ? 'manual' : 'relay';
    let intent = hostToResume ? 'create' : prefilledOffer || prefilledRoom ? 'join' : '';

    if (prefilledOffer) code.value = prefilledOffer;
    if (prefilledRoom) roomInput.value = prefilledRoom;
    localDevice.querySelector('.peer-device-icon').dataset.device = deviceType;

    function readHostedRoom() {
      try {
        const saved = JSON.parse(sessionStorage.getItem(hostedRoomStorageKey));
        if (saved?.url !== window.location.href || !/^r[0-9A-Za-z]{22}$/.test(saved.room) ||
            typeof saved.identityKey !== 'string' || !Number.isInteger(saved.maxUsers) ||
            saved.maxUsers < 2 || saved.maxUsers > groupMaxUsers) return null;
        return saved;
      } catch {
        return null;
      }
    }

    function saveHostedRoom() {
      const saved = lastRelaySession;
      if (!saved?.create || pageUnloading) return;
      const { room, identityKey, maxUsers, lockOnJoin, locked, members, lockedMembers, authority } = saved;
      try {
        sessionStorage.setItem(hostedRoomStorageKey, JSON.stringify({
          url: window.location.href, room, identityKey, maxUsers, lockOnJoin, locked, members, lockedMembers, authority,
          protectedRoom: Boolean(saved.secret)
        }));
      } catch {}
    }

    function forgetHostedRoom() {
      hostToResume = null;
      try {
        if (readHostedRoom()) sessionStorage.removeItem(hostedRoomStorageKey);
      } catch {}
    }

    function supportsMultiplePeers() {
      return mode === 'relay' && roomKind !== 'legacy-quick';
    }

    function clearCapacityFeedback() {
      clearTimeout(capacityFeedbackTimer);
      capacitySubmit.classList.remove('copied');
      capacityConfirmation.textContent = '';
    }

    function resetCopyButtons() {
      for (const [button, timer] of copyTimers) {
        clearTimeout(timer);
        if (button.dataset.copyLabel) button.textContent = button.dataset.copyLabel;
        button.classList.remove('copied');
      }
      copyTimers.clear();
    }

    async function copyText(text, button, element) {
      if (!button.dataset.copyLabel) button.dataset.copyLabel = button.textContent;
      const originalLabel = button.dataset.copyLabel;
      const prevTimer = copyTimers.get(button);
      if (prevTimer) clearTimeout(prevTimer);
      try {
        await navigator.clipboard.writeText(text);
        if (events.signal.aborted || !button.isConnected) return;
        button.textContent = 'Copied!';
        button.classList.add('copied');
      } catch {
        if (element && typeof element.select === 'function') {
          element.focus();
          element.select();
        } else if (element) {
          const range = document.createRange();
          range.selectNodeContents(element);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        }
        if (events.signal.aborted || !button.isConnected) return;
        button.classList.remove('copied');
        button.textContent = 'Copy manually';
      }
      const timer = setTimeout(() => {
        copyTimers.delete(button);
        if (!events.signal.aborted && button.isConnected) {
          button.textContent = originalLabel;
          button.classList.remove('copied');
        }
      }, 2000);
      copyTimers.set(button, timer);
    }

    function hasActiveTransfers() {
      for (const peer of peers.values()) {
        if (peer.transfer?.busy || peer.sendQueue.length > 0) return true;
      }
      return false;
    }

    function syncWakeLock() {
      const needLock = hasActiveTransfers() && document.visibilityState === 'visible';
      if (needLock) {
        if (wakeLock || wakeLockPending || !navigator.wakeLock?.request) return;
        wakeLockPending = true;
        navigator.wakeLock.request('screen').then(sentinel => {
          wakeLockPending = false;
          if (events.signal.aborted || document.visibilityState !== 'visible' || !hasActiveTransfers()) {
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

    function updateStorageWarning() {
      const hasOpfs = Boolean(navigator.storage?.getDirectory);
      if (!savePicker && !hasOpfs) {
        storageWarn.hidden = false;
        storageWarn.textContent = 'Large-file disk streaming (OPFS) is unavailable here; incoming files are limited to 256 MiB in memory.';
      } else {
        storageWarn.hidden = true;
        storageWarn.textContent = '';
      }
    }

    function renderBadge() {
      const count = peers.size;
      let nextPhase = phase;
      let label = 'Ready to pair';
      if (count > 0) {
        nextPhase = 'connected';
        label = count === 1 ? '1 connected' : `${count} connected`;
      } else if (phase === 'failed') {
        label = failedReason || 'Connection failed';
      } else if (phase === 'reconnecting') {
        label = 'Reconnecting…';
      } else if (pairing || phase === 'waiting') {
        nextPhase = 'waiting';
        label = 'Waiting for peers';
      } else {
        nextPhase = 'ready';
      }
      root.dataset.peerPhase = nextPhase;
      root.dataset.peerTransferring = String(hasActiveTransfers());
      badge.innerHTML = `${phaseIcons[nextPhase] || phaseIcons.ready}<span></span>`;
      badge.querySelector('span').textContent = label;
    }

    function renderDiagramNodes() {
      nodesStack.replaceChildren();
      if (peers.size === 0) {
        const node = document.createElement('div');
        node.className = 'peer-node';
        node.dataset.nodeState = phase === 'failed' ? 'failed' : pairing ? 'waiting' : 'ready';
        const icon = document.createElement('span');
        icon.className = 'peer-device-icon';
        icon.dataset.device = 'unknown';
        icon.setAttribute('aria-hidden', 'true');
        const meta = document.createElement('div');
        meta.className = 'peer-node-meta';
        const title = document.createElement('strong');
        title.textContent = supportsMultiplePeers() ? 'Room participants' : 'Other device';
        const sub = document.createElement('small');
        sub.textContent = phase === 'failed' ? 'Failed' : phase === 'reconnecting' ? 'Reconnecting…' : pairing ? 'Waiting…' : 'Not paired';
        meta.append(title, sub);
        node.append(icon, meta);
        nodesStack.append(node);
        return;
      }
      for (const peer of peers.values()) {
        const node = document.createElement('div');
        node.className = 'peer-node';
        node.dataset.nodeState = 'connected';
        const icon = document.createElement('span');
        icon.className = 'peer-device-icon';
        icon.dataset.device = peer.deviceType || 'unknown';
        icon.setAttribute('aria-hidden', 'true');
        const meta = document.createElement('div');
        meta.className = 'peer-node-meta';
        const title = document.createElement('strong');
        title.textContent = peer.label;
        const sub = document.createElement('small');
        const typeLabel = deviceLabels[peer.deviceType] || 'Device';
        const busy = peer.transfer?.busy ? ' • transferring' : '';
        sub.textContent = `${typeLabel} • Connected${busy}`;
        meta.append(title, sub);
        node.append(icon, meta);
        nodesStack.append(node);
      }
    }

    function renderTelemetry() {
      const entries = [...peers.values()];
      if (!entries.length && !roomLocked) {
        telemetryBox.hidden = true;
        telemetryBox.replaceChildren();
        return;
      }
      telemetryBox.hidden = false;
      telemetryBox.replaceChildren();
      for (const peer of entries) {
        const row = document.createElement('div');
        row.className = 'peer-telemetry-row';
        const who = document.createElement('span');
        who.textContent = entries.length > 1 ? peer.label : 'Link';
        const qual = document.createElement('span');
        if (peer.quality?.kind === 'relayed') {
          qual.className = 'peer-telemetry-warn';
          qual.textContent = `Relayed (${peer.quality.detail || 'TURN'})`;
        } else if (peer.quality?.kind === 'direct') {
          qual.textContent = `Direct P2P (${peer.quality.detail || 'ICE'})`;
        } else {
          qual.textContent = 'Measuring route…';
        }
        row.append(who, qual);
        telemetryBox.append(row);

        if (peer.quality?.kind === 'relayed') {
          const warn = document.createElement('p');
          warn.className = 'peer-telemetry-note peer-telemetry-warn';
          warn.textContent = 'Direct connection blocked; traffic is relayed via TURN.';
          telemetryBox.append(warn);
        }

        if (peer.sas) {
          const sasRow = document.createElement('p');
          sasRow.className = 'peer-telemetry-note';
          sasRow.textContent = entries.length > 1
            ? `${peer.label} SAS: ${peer.sas}`
            : `Verify code: ${peer.sas}`;
          telemetryBox.append(sasRow);
        }
      }
      if (entries.some(p => p.sas)) {
        const explain = document.createElement('p');
        explain.className = 'peer-telemetry-note';
        explain.textContent = 'Compare these 4 words out-of-band to confirm DTLS keys match with no tampering.';
        telemetryBox.append(explain);
      }
      if (roomLocked) {
        const lockNote = document.createElement('p');
        lockNote.className = 'peer-telemetry-note';
        lockNote.textContent = 'Room locked locally while this creator tab stays open.';
        telemetryBox.append(lockNote);
      }
    }

    function refreshRecipientSelect() {
      const previous = recipientSelect.value;
      recipientSelect.replaceChildren();
      const connectedPeers = [...peers.values()].filter(p => p.transfer);
      if (connectedPeers.length <= 1) {
        recipientBar.hidden = true;
        broadcastWarn.hidden = true;
        return;
      }
      recipientBar.hidden = false;
      for (const peer of connectedPeers) {
        const opt = document.createElement('option');
        opt.value = peer.id;
        opt.textContent = `${peer.label} (${deviceLabels[peer.deviceType] || 'Device'})`;
        recipientSelect.append(opt);
      }
      const allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = `All connected devices (${connectedPeers.length})`;
      recipientSelect.append(allOpt);
      if ([...recipientSelect.options].some(o => o.value === previous)) {
        recipientSelect.value = previous;
      } else {
        recipientSelect.value = connectedPeers[0].id;
      }
      updateBroadcastWarning();
    }

    function updateBroadcastWarning() {
      const targetAll = recipientSelect.value === 'all' && peers.size > 1;
      if (!targetAll) {
        broadcastWarn.hidden = true;
        broadcastWarn.textContent = '';
        return;
      }
      const activeTotal = queueItems
        .filter(q => q.direction === 'send' && (q.status === 'queued' || q.status === 'waiting' || q.status === 'transferring'))
        .reduce((sum, q) => sum + (q.size || 0), 0);
      if (activeTotal >= largeBroadcastThreshold || peers.size >= 2) {
        broadcastWarn.hidden = false;
        broadcastWarn.textContent = activeTotal >= largeBroadcastThreshold
          ? `Sending to all ${peers.size} devices multiplies upload bandwidth (${peers.size}× each file). Prefer one recipient for large files.`
          : `Sending to all ${peers.size} connected devices sends a separate copy to each peer.`;
      } else {
        broadcastWarn.hidden = true;
      }
    }

    function updateChatScrollButton() {
      const ready = [...peers.values()].some(p => p.chatReady);
      get('chat-send').disabled = !ready || sendingChat || !chatInput.value.trim();
      chatClearButton.hidden = chatMessages.length === 0;
    }

    function appendMessage(from, text, timestamp = new Date()) {
      if (!text.trim()) return;
      const wasAtBottom = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight <= 32;
      chatEmpty.hidden = true;
      const item = document.createElement('li');
      item.className = 'peer-chat-bubble';
      if (from === 'You') item.classList.add('is-own');
      const meta = document.createElement('div');
      meta.className = 'peer-chat-bubble-meta';
      const sender = document.createElement('strong');
      sender.textContent = from;
      const time = document.createElement('time');
      time.dateTime = timestamp.toISOString();
      time.textContent = formatTime(timestamp);
      meta.append(sender, time);
      const body = document.createElement('p');
      body.textContent = text;
      item.append(meta, body);
      chatLog.append(item);
      chatMessages.push(item);
      while (chatMessages.length > 120) {
        const oldest = chatMessages.shift();
        oldest?.remove();
      }
      if (wasAtBottom) chatLog.scrollTop = chatLog.scrollHeight;
      chatClearButton.hidden = false;
    }

    function clearChatHistory() {
      for (const el of chatMessages) el.remove();
      chatMessages.length = 0;
      chatEmpty.hidden = false;
      chatClearButton.hidden = true;
      chatStatus.textContent = '';
    }

    function updateQueueHeader() {
      const total = queueItems.length;
      const downloadableCount = queueItems.filter(q => q.direction === 'receive' && q.status === 'done' && q.blob).length;
      const finishedCount = queueItems.filter(q => q.status === 'done' || q.status === 'cancelled' || q.status === 'failed').length;
      queueHeader.hidden = total === 0;
      queueCount.textContent = `Transfers (${total})`;
      downloadAllButton.hidden = downloadableCount < 2;
      clearDoneButton.hidden = finishedCount === 0;
    }

    function renderQueueItem(item) {
      if (!item.el) {
        const li = document.createElement('li');
        li.className = 'peer-queue-item';
        const row = document.createElement('div');
        row.className = 'peer-queue-row';
        const info = document.createElement('div');
        info.className = 'peer-queue-info';
        const nameEl = document.createElement('strong');
        const dirEl = document.createElement('span');
        dirEl.className = 'peer-queue-meta';
        info.append(nameEl, dirEl);
        const controls = document.createElement('div');
        controls.className = 'peer-queue-controls';
        const integrity = document.createElement('span');
        integrity.className = 'peer-integrity';
        integrity.hidden = true;
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'tool-button peer-button-compact peer-cancel';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => cancelQueueItem(item), options);
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'tool-button peer-button-compact';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => retryQueueItem(item), options);
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'tool-button tool-button-primary peer-button-compact';
        dlBtn.textContent = 'Download';
        dlBtn.addEventListener('click', () => {
          if (!item.blob) return;
          window.downloadToolBlob(item.blob, item.name);
          item.startedDownload = true;
          renderQueueItem(item);
        }, options);
        controls.append(integrity, cancelBtn, retryBtn, dlBtn);
        row.append(info, controls);
        const prog = document.createElement('progress');
        prog.max = 1;
        prog.value = 0;
        const meta = document.createElement('div');
        meta.className = 'peer-queue-meta';
        li.append(row, prog, meta);
        queueList.append(li);
        item.el = { li, nameEl, dirEl, prog, meta, integrity, cancelBtn, retryBtn, dlBtn };
      }

      const { nameEl, dirEl, prog, meta, integrity, cancelBtn, retryBtn, dlBtn } = item.el;
      nameEl.textContent = item.name;
      const arrow = item.direction === 'send' ? '→' : '←';
      const stateLabel = item.status === 'done'
        ? (item.direction === 'send' ? 'Sent' : item.startedDownload ? 'Downloaded' : 'Ready')
        : '';
      dirEl.textContent = `${arrow} ${item.peerLabel} • ${formatBytes(item.size)}${stateLabel ? ` • ${stateLabel}` : ''}`;

      const showProgress = item.status === 'transferring' || item.status === 'paused' || item.status === 'waiting';
      prog.hidden = !showProgress;
      prog.value = item.size ? Math.min(1, item.bytes / item.size) : (item.status === 'done' ? 1 : 0);

      const parts = [];
      if (item.status === 'queued') parts.push('Queued');
      else if (item.status === 'waiting') parts.push('Waiting for receiver approval…');
      else if (item.status === 'transferring') {
        parts.push(`${formatBytes(item.bytes)} / ${formatBytes(item.size)}`);
        if (item.speedBps > 0) parts.push(`${formatBytes(item.speedBps)}/s`);
        const eta = formatEta(item.etaSec);
        if (eta) parts.push(eta);
      } else if (item.status === 'paused') {
        parts.push(`Paused at ${formatBytes(item.bytes)} — will resume on reconnect`);
      } else if (item.status === 'cancelled') {
        parts.push('Cancelled');
      } else if (item.status === 'failed') {
        parts.push(`Failed: ${item.error || 'Connection lost'}`);
      }
      meta.textContent = parts.join(' • ');
      meta.hidden = parts.length === 0;

      if (item.status === 'done' && item.verified !== null) {
        integrity.hidden = false;
        integrity.dataset.verified = String(Boolean(item.verified));
        const shortHash = item.sha256 ? item.sha256.slice(0, 8) : '';
        integrity.textContent = item.verified
          ? `✓ SHA-256${shortHash ? ` (${shortHash})` : ''}`
          : `✕ SHA-256 mismatch`;
        if (item.sha256) integrity.title = `SHA-256: ${item.sha256}`;
      } else {
        integrity.hidden = true;
      }

      cancelBtn.hidden = !(item.status === 'queued' || item.status === 'waiting' || item.status === 'transferring');
      retryBtn.hidden = !(item.direction === 'send' && (item.status === 'failed' || item.status === 'cancelled'));
      dlBtn.hidden = !(item.direction === 'receive' && item.status === 'done' && item.blob);

      updateQueueHeader();
    }

    function clearFinishedQueue() {
      for (let i = queueItems.length - 1; i >= 0; i -= 1) {
        const item = queueItems[i];
        if (item.status !== 'done' && item.status !== 'cancelled' && item.status !== 'failed') continue;
        if (item.direction === 'receive' && item.storage) {
          if (item.startedDownload) item.storage.release?.();
          else void item.storage.discard?.();
        }
        item.el?.li?.remove();
        queueItems.splice(i, 1);
      }
      updateQueueHeader();
      drawState();
    }

    function discardAllDownloads() {
      for (const item of queueItems) {
        if (item.direction === 'receive' && item.storage) {
          if (item.startedDownload) item.storage.release?.();
          else void item.storage.discard?.();
        }
        item.el?.li?.remove();
      }
      queueItems.length = 0;
      updateQueueHeader();
    }

    function drawQrToCanvas(image, text) {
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
    }

    function showQr(button, image, show) {
      image.hidden = !show;
      button.setAttribute('aria-expanded', String(show));
      button.textContent = show ? 'Hide QR code' : 'Show QR code';
      if (image === inviteQr) inviteRow.dataset.qrHidden = String(!show);
    }

    function showAlert({ title, detail, level = 'error', code: alertCode = '', canRetry = false, canEdit = false, canManual = false, canDismiss = false }) {
      lastErrorCode = alertCode;
      alertBox.hidden = false;
      alertBox.dataset.level = level;
      const icon = level === 'warning' ? phaseIcons.waiting : phaseIcons.failed;
      alertHead.innerHTML = `${icon}<span></span>`;
      alertHead.querySelector('span').textContent = title;
      alertDetail.textContent = detail;
      alertRetryButton.hidden = !canRetry;
      alertEditButton.hidden = !canEdit;
      alertManualButton.hidden = !canManual;
      alertDismissButton.hidden = !canDismiss;
      alertActions.hidden = !canRetry && !canEdit && !canManual && !canDismiss;
      if (peers.size === 0 && level === 'error') {
        phase = 'failed';
        failedReason = title;
      }
      drawState();
    }

    function clearAlert() {
      alertBox.hidden = true;
      alertDetail.textContent = '';
      alertActions.hidden = true;
      failedReason = '';
      lastErrorCode = '';
    }

    function drawState() {
      const relay = mode === 'relay';
      const creating = intent === 'create';
      const connected = peers.size > 0;
      const enterCode = (!pairing && intent === 'join') || (manualStage === 'offer' && enteringAnswer);
      const showInvite = relay && creating && pairing && Boolean(invite.textContent);
      const showJoining = relay && !creating && pairing && !connected && phase !== 'failed';
      const methodExplanation = relay
        ? `Invite 2 to ${groupMaxUsers} people to share files and chat using a link or QR code.`
        : 'Manual pairing: exchange connection codes by text or QR with no signaling server.';

      root.querySelectorAll('[data-peer-mode]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.peerMode === mode));
      });
      get('modes').hidden = Boolean(intent);
      get('back').hidden = !intent || pairing;
      get('setup').hidden = (connected && !showInvite) ||
        (relay && pairing && !showInvite && !showJoining) || manualStage === 'finished';
      get('joining').hidden = !showJoining;
      if (showJoining) {
        get('joining-title').textContent = phase === 'reconnecting'
          ? 'Reconnecting to room…'
          : 'Joining room…';
        get('joining-note').textContent = roomKind === 'hosted'
          ? 'Looking for the host or other participants. If the room is empty, you’ll become the host.'
          : 'Waiting for the host device to accept your connection via public Nostr relays.';
        const r = roomInput.value.trim();
        get('joining-room').textContent = r ? `Room ID: ${r.length > 16 ? `${r.slice(0, 8)}…${r.slice(-8)}` : r}` : '';
      }
      get('choose').hidden = Boolean(intent);
      get('choose-title').textContent = relay ? 'Quick room' : 'Manual pairing';
      get('method-note').textContent = methodExplanation;
      get('choose-create').textContent = relay ? 'Create room' : 'Create offer';
      get('choose-join').textContent = relay ? 'Join room' : 'Join with an offer';
      get('relay').hidden = !relay || !intent || pairing;
      get('room-title').textContent = hostToResume ? 'Resume your room' : creating ? 'Create a room' : 'Join a room';
      get('relay-note').textContent = hostToResume?.protectedRoom
        ? 'Enter the original room password to reopen this room with the same invite.'
        : (!creating && passwordOptions.open && !password.value && prefilledRoom && params.get('protected') === '1')
        ? 'Enter the room password, then join.'
        : methodExplanation;
      get('room-field').hidden = creating;
      get('capacity-field').hidden = !creating || Boolean(hostToResume);
      capacityInput.disabled = !creating || Boolean(hostToResume);
      get('room-submit').textContent = hostToResume ? 'Resume room' : creating ? 'Create room' : 'Join room';
      get('scan-invite').hidden = creating;
      get('lock-field').hidden = !creating || Boolean(hostToResume);
      password.required = Boolean(hostToResume?.protectedRoom);
      get('password-label').textContent = hostToResume?.protectedRoom ? 'Room password' : 'Room password (optional)';
      get('live-lock-field').hidden = !showInvite || !creating;
      get('lock-banner').hidden = !roomLocked;
      get('password-hint').textContent = creating
        ? 'Encrypts handshake messages locally. Never stored or put in the invite link; share separately.'
        : 'Enter the room password if the creator set one.';
      get('invite-step').hidden = !showInvite;
      get('invite-title').textContent = `Invite people (${roomOccupancy}/${roomMaxUsers} in room)`;
      get('invite-note').textContent = roomOccupancy >= roomMaxUsers
        ? 'The room is full. Raise the limit to let more people join.'
        : 'Share the invite link or scan the QR code to join.';
      get('manual').hidden = relay || !intent;
      get('manual-note').textContent = manualFeedback || methodExplanation;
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

      get('transfer-step').hidden = !connected && queueItems.length === 0 && !transferStatus.textContent && !transferError.textContent;
      get('send-fields').hidden = !connected;
      get('chat-step').hidden = !connected && chatMessages.length === 0;
      get('chat-title').textContent = 'Messages';
      const chatReady = [...peers.values()].some(p => p.chatReady);
      chatInput.placeholder = !chatReady ? 'Waiting for chat channel…'
        : peers.size > 1 ? 'Message everyone in the room' : 'Type a message';
      chatInput.disabled = !chatReady;

      updateStorageWarning();
      refreshRecipientSelect();
      updateChatScrollButton();
      renderBadge();
      renderDiagramNodes();
      renderTelemetry();
    }

    function showNextOffer() {
      if (activeOffer || !pendingOffers.length) {
        if (!activeOffer) get('incoming').hidden = true;
        return;
      }
      const next = pendingOffers[0];
      activeOffer = next;
      const peer = peers.get(next.peerId);
      const who = peer ? peer.label : 'Peer';
      const resumeNote = next.partialOffset > 0 ? ` (${formatBytes(next.partialOffset)} already saved)` : '';
      get('incoming-name').textContent = next.batch?.total > 1
        ? `${who} wants to send ${next.batch.total} files (${formatBytes(next.batch.totalSize)}), starting with ${next.name} (${formatBytes(next.size)})${resumeNote}`
        : `${who} wants to send ${next.name} (${formatBytes(next.size)})${resumeNote}`;
      get('accept').disabled = false;
      get('restart').disabled = false;
      get('reject').disabled = false;
      get('restart').hidden = next.partialOffset === 0;
      get('accept').textContent = next.batch?.total > 1 ? 'Accept all'
        : next.partialOffset > 0 ? 'Resume file'
        : savePicker ? 'Choose save location' : 'Accept file';
      get('incoming').hidden = false;
    }

    function pumpPeerQueue(peerState) {
      if (!peerState?.transfer || peerState.transfer.busy || !peerState.sendQueue.length) return;
      const item = peerState.sendQueue.shift();
      peerState.activeSendItem = item;
      item.status = 'waiting';
      item.error = '';
      renderQueueItem(item);
      syncWakeLock();
      renderDiagramNodes();
      const batch = item.batch || null;
      void peerState.transfer.offer(item.file, { batch, autoResume: Boolean(item.autoResume) });
    }

    function queueFilesForPeers(filesList) {
      const list = [...filesList].filter(Boolean);
      const connectedPeers = [...peers.values()].filter(p => p.transfer);
      if (!list.length || !connectedPeers.length) return;
      let targets = connectedPeers;
      if (connectedPeers.length > 1 && recipientSelect.value !== 'all') {
        const chosen = peers.get(recipientSelect.value);
        if (chosen?.transfer) targets = [chosen];
      }
      const totalSize = list.reduce((sum, f) => sum + f.size, 0);
      transferError.hidden = true;
      transferError.textContent = '';

      for (const peer of targets) {
        list.forEach((f, idx) => {
          const item = {
            qid: ++qidSeq,
            direction: 'send',
            file: f,
            name: f.name || `file-${qidSeq}`,
            size: f.size,
            peerId: peer.id,
            peerLabel: peer.label,
            status: 'queued',
            bytes: 0,
            speedBps: 0,
            etaSec: null,
            lastTick: 0,
            lastBytes: 0,
            verified: null,
            sha256: '',
            error: '',
            autoResume: false,
            batch: list.length > 1 ? { index: idx + 1, total: list.length, totalSize } : null,
            el: null
          };
          queueItems.push(item);
          peer.sendQueue.push(item);
          renderQueueItem(item);
        });
        pumpPeerQueue(peer);
      }
      updateBroadcastWarning();
      syncWakeLock();
      drawState();
    }

    function cancelQueueItem(item) {
      const peer = peers.get(item.peerId);
      if (item.status === 'queued' && peer) {
        const idx = peer.sendQueue.indexOf(item);
        if (idx >= 0) peer.sendQueue.splice(idx, 1);
        item.status = 'cancelled';
        renderQueueItem(item);
        syncWakeLock();
        drawState();
        return;
      }
      if (peer && (peer.activeSendItem === item || peer.activeReceiveItem === item)) {
        void peer.transfer?.cancel();
      }
    }

    function retryQueueItem(item) {
      if (item.direction !== 'send' || !item.file) return;
      let target = peers.get(item.peerId);
      if (!target?.transfer && !supportsMultiplePeers()) {
        target = [...peers.values()].find(p => p.transfer);
      }
      if (!target?.transfer) {
        transferError.hidden = false;
        transferError.textContent = `${item.peerLabel} is not connected yet. Reconnect to retry ${item.name}.`;
        return;
      }
      item.peerId = target.id;
      item.peerLabel = target.label;
      item.status = 'queued';
      item.error = '';
      item.autoResume = true;
      item.speedBps = 0;
      item.etaSec = null;
      item.lastTick = 0;
      target.sendQueue.push(item);
      renderQueueItem(item);
      pumpPeerQueue(target);
      drawState();
    }

    async function acceptIncoming(offerObj, { forceRestart = false, preferStaging = false } = {}) {
      const peer = peers.get(offerObj.peerId);
      if (!peer?.transfer) return;
      const currentTransfer = peer.transfer;
      const acceptButton = get('accept');
      const restartButton = get('restart');
      acceptButton.disabled = true;
      restartButton.disabled = true;
      get('reject').disabled = true;

      const offset = forceRestart ? 0 : offerObj.partialOffset || 0;
      const chunks = forceRestart ? null : offerObj.partialChunks || null;
      if (forceRestart && offerObj.id) pausedIncoming.delete(offerObj.id);
      if (offerObj.batch?.total > 1) peer.batchAutoAccept = true;
      if (offerObj.id) autoConsentedIds.add(offerObj.id);

      let writer = null;
      let tailHash = '';
      let prefixFile = null;
      try {
        transferStatus.textContent = offset > 0 ? `Preparing to resume ${offerObj.name}…` : `Preparing to receive ${offerObj.name}…`;
        if (offset > 0) {
          if (chunks) {
            tailHash = await transferApi.sliceDigest(new Blob(chunks), offset);
          } else if (offerObj.id) {
            const diskPartial = await storageApi.findPartialReceive(offerObj.id, offerObj.size);
            if (diskPartial) {
              prefixFile = diskPartial.file;
              tailHash = await transferApi.sliceDigest(diskPartial.file, offset);
            }
          }
        }
        if (!(offset > 0 && chunks)) {
          writer = await openReceiveStorage({
            name: offerObj.name,
            size: offerObj.size,
            id: offerObj.id,
            offset,
            preferStaging: preferStaging || Boolean(offerObj.batch?.total > 1) || offset > 0
          }, transferApi.memoryLimit);
        }
        if (peer.transfer !== currentTransfer) {
          if (writer) await writer.abort().catch(() => {});
          return;
        }
        const qItem = {
          qid: ++qidSeq,
          direction: 'receive',
          name: offerObj.name,
          size: offerObj.size,
          peerId: peer.id,
          peerLabel: peer.label,
          status: 'transferring',
          bytes: offset,
          speedBps: 0,
          etaSec: null,
          lastTick: performance.now(),
          lastBytes: offset,
          verified: null,
          sha256: '',
          error: '',
          blob: null,
          storage: null,
          startedDownload: false,
          el: null
        };
        queueItems.push(qItem);
        peer.activeReceiveItem = qItem;
        renderQueueItem(qItem);

        const idx = pendingOffers.indexOf(offerObj);
        if (idx >= 0) pendingOffers.splice(idx, 1);
        if (activeOffer === offerObj) activeOffer = null;
        showNextOffer();

        await currentTransfer.accept(writer, { offset, tailHash, chunks, prefixFile });
        syncWakeLock();
        drawState();
      } catch (error) {
        if (peer.transfer === currentTransfer) {
          if (error.name === 'AbortError') {
            peer.batchAutoAccept = false;
            transferStatus.textContent = 'Save cancelled. Accept again to pick a location.';
          } else {
            transferError.hidden = false;
            transferError.textContent = error.message;
          }
          acceptButton.disabled = false;
          restartButton.disabled = false;
          get('reject').disabled = false;
        }
      }
    }

    function reset(message = '', keepIntent = false, preserveRecovery = false, failedState = false) {
      session += 1;
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      hiddenAt = 0;
      for (const peer of peers.values()) {
        peer.transfer?.close({ preserve: preserveRecovery });
        if (preserveRecovery && peer.activeSendItem) {
          pausedSendItems.push(peer.activeSendItem);
          peer.activeSendItem.status = 'paused';
          renderQueueItem(peer.activeSendItem);
        }
        if (preserveRecovery && peer.sendQueue.length) {
          for (const queued of peer.sendQueue) {
            queued.status = 'paused';
            renderQueueItem(queued);
            pausedSendItems.push(queued);
          }
        }
      }
      peers.clear();
      pendingOffers.length = 0;
      activeOffer = null;
      const closePromise = connection?.close
        ? Promise.resolve(connection.close()).catch(() => {})
        : pendingClosePromise;
      pendingClosePromise = closePromise;
      answerChannel?.close();
      answerChannel = undefined;
      connection = undefined;
      roomOccupancy = 1;
      get('claim-host').hidden = true;
      clearCapacityFeedback();
      capacityStatus.textContent = '';

      if (!preserveRecovery) {
        pausedSendItems = [];
        pausedIncoming.clear();
        autoConsentedIds.clear();
        lastRelaySession = null;
        roomLocked = false;
        lockInput.checked = false;
        liveLockInput.checked = false;
        discardAllDownloads();
        clearChatHistory();
        transferStatus.textContent = '';
        transferError.hidden = true;
        transferError.textContent = '';
      }

      pairing = false;
      pending = false;
      sendingChat = false;
      qrCollapsedOnConnect = false;
      phase = failedState ? 'failed' : 'ready';
      if (!failedState) clearAlert();
      chatInput.value = '';
      chatStatus.textContent = '';
      manualStage = '';
      manualFeedback = '';
      enteringAnswer = false;
      if (!keepIntent) {
        intent = '';
        roomKind = 'hosted';
        capacityInput.value = '2';
        roomMaxUsers = 2;
        roomInput.value = '';
        code.value = '';
        passwordOptions.open = false;
      }
      password.value = '';
      passwordStrength.hidden = true;
      invite.textContent = '';
      localCode.value = '';
      resetCopyButtons();
      get('incoming').hidden = true;
      get('restart').hidden = true;
      get('reject').disabled = false;
      showQr(codeQrButton, canvas, false);
      showQr(inviteQrButton, inviteQr, false);
      inviteDetails.open = true;
      syncWakeLock();
      if (failedState && message) {
        showAlert({
          title: failedReason || (mode === 'manual' ? 'Pairing failed' : 'Connection failed'),
          detail: message,
          level: 'error',
          canRetry: mode !== 'manual' && Boolean(lastRelaySession),
          canEdit: mode !== 'manual',
          canManual: mode !== 'manual'
        });
      } else {
        drawState();
      }
      return closePromise;
    }

    async function libraries() {
      const [transport, receiver, storage] = await Promise.all([import(connectionUrl), import(transferUrl), import(storageUrl)]);
      transferApi = receiver;
      storageApi = storage;
      openReceiveStorage = storage.openReceiveStorage;
      return transport;
    }

    function updateProgressMetrics(item, bytes, total) {
      if (!item) return;
      const now = performance.now();
      if (!item.lastTick) {
        item.lastTick = now;
        item.lastBytes = bytes;
      } else if (now - item.lastTick >= 300) {
        const dt = (now - item.lastTick) / 1000;
        const db = Math.max(0, bytes - item.lastBytes);
        const instant = dt > 0 ? db / dt : 0;
        item.speedBps = item.speedBps ? item.speedBps * 0.6 + instant * 0.4 : instant;
        item.lastTick = now;
        item.lastBytes = bytes;
        const remaining = Math.max(0, total - bytes);
        item.etaSec = item.speedBps > 0 ? Math.ceil(remaining / item.speedBps) : null;
      }
      item.bytes = bytes;
      item.status = 'transferring';
      renderQueueItem(item);
    }

    function callbacks(ticket) {
      return {
        deviceType,
        peerOpen({ peerId, label, send }) {
          if (session !== ticket) return;
          clearTimeout(reconnectTimer);
          reconnectTimer = undefined;
          clearAlert();
          const hadPeers = peers.size > 0;
          const peerState = {
            id: peerId,
            label,
            deviceType: 'unknown',
            chatReady: false,
            quality: null,
            sas: '',
            sendFn: send,
            transfer: null,
            sendQueue: [],
            activeSendItem: null,
            activeReceiveItem: null,
            batchAutoAccept: false
          };
          peers.set(peerId, peerState);
          if (!hadPeers && !qrCollapsedOnConnect) {
            qrCollapsedOnConnect = true;
            if (!inviteQr.hidden) showQr(inviteQrButton, inviteQr, false);
            inviteDetails.open = false;
          }

          peerState.transfer = transferApi.createTransfer({
            send,
            update(message) {
              transferStatus.textContent = `${peerState.label}: ${message}`;
              syncWakeLock();
              renderDiagramNodes();
            },
            async offer(name, size, meta = {}) {
              const { id = '', batch = null, autoResume = false } = meta;
              const offerTicket = ++offerSeq;
              const memPartial = id ? pausedIncoming.get(id) : null;
              const diskPartial = (!memPartial && id && storageApi?.findPartialReceive)
                ? await storageApi.findPartialReceive(id, size)
                : null;
              if (session !== ticket || !peers.has(peerId)) return;
              const partialOffset = memPartial ? memPartial.received : (diskPartial ? diskPartial.offset : 0);
              const partialChunks = memPartial?.chunks || null;
              const offerObj = {
                peerId,
                offerTicket,
                name,
                size,
                id,
                batch,
                autoResume,
                partialOffset,
                partialChunks
              };
              if (peerState.batchAutoAccept || (autoResume && id && autoConsentedIds.has(id))) {
                await acceptIncoming(offerObj, {
                  forceRestart: false,
                  preferStaging: peerState.batchAutoAccept || partialOffset > 0
                });
                return;
              }
              pendingOffers.push(offerObj);
              showNextOffer();
              drawState();
            },
            progress(bytes, total) {
              const activeItem = peerState.activeSendItem || peerState.activeReceiveItem;
              updateProgressMetrics(activeItem, bytes, total);
              renderBadge();
            },
            done(message, blob, name, storage, completedId, integrity = {}) {
              const sendItem = peerState.activeSendItem;
              const recvItem = peerState.activeReceiveItem;
              if (sendItem && message.startsWith('Sent ')) {
                sendItem.status = 'done';
                sendItem.bytes = sendItem.size;
                sendItem.verified = typeof integrity.verified === 'boolean' ? integrity.verified : true;
                sendItem.sha256 = integrity.sha256 || '';
                peerState.activeSendItem = null;
                renderQueueItem(sendItem);
                transferStatus.textContent = `${peerState.label}: ${message}`;
                pumpPeerQueue(peerState);
              } else if (sendItem) {
                sendItem.status = message.includes('declined') ? 'failed' : 'cancelled';
                sendItem.error = message.includes('declined') ? 'Declined by receiver' : '';
                peerState.activeSendItem = null;
                renderQueueItem(sendItem);
                transferStatus.textContent = `${peerState.label}: ${message}`;
                pumpPeerQueue(peerState);
              } else if (recvItem && name) {
                if (completedId) {
                  pausedIncoming.delete(completedId);
                  autoConsentedIds.delete(completedId);
                }
                recvItem.status = 'done';
                recvItem.bytes = recvItem.size;
                recvItem.blob = blob || null;
                recvItem.storage = storage || null;
                recvItem.verified = typeof integrity.verified === 'boolean' ? integrity.verified : null;
                recvItem.sha256 = integrity.sha256 || '';
                peerState.activeReceiveItem = null;
                renderQueueItem(recvItem);
                transferStatus.textContent = integrity.verified === false
                  ? `${name}: SHA-256 verification failed — do not trust this file.`
                  : `${peerState.label}: ${message}`;
              } else if (recvItem) {
                recvItem.status = 'cancelled';
                peerState.activeReceiveItem = null;
                renderQueueItem(recvItem);
                peerState.batchAutoAccept = false;
                transferStatus.textContent = message;
              } else {
                transferStatus.textContent = message;
              }
              syncWakeLock();
              drawState();
            },
            paused(partial) {
              if (partial?.id) pausedIncoming.set(partial.id, partial);
            },
            failed(error) {
              const item = peerState.activeSendItem || peerState.activeReceiveItem;
              if (item) {
                item.status = 'failed';
                item.error = error.message;
                if (item.direction === 'send') pausedSendItems.push(item);
                renderQueueItem(item);
              }
              peerState.activeSendItem = null;
              peerState.activeReceiveItem = null;
              peerState.batchAutoAccept = false;
              transferError.hidden = false;
              transferError.textContent = `${peerState.label}: ${error.message}`;
              syncWakeLock();
              drawState();
            }
          });

          if (pausedSendItems.length) {
            const toResume = pausedSendItems.filter(q => q.peerId === peerId || !supportsMultiplePeers());
            pausedSendItems = pausedSendItems.filter(q => !toResume.includes(q));
            for (const q of toResume) {
              q.peerId = peerId;
              q.peerLabel = label;
              q.autoResume = true;
              q.status = 'queued';
              q.error = '';
              renderQueueItem(q);
              peerState.sendQueue.push(q);
            }
            pumpPeerQueue(peerState);
          }

          drawState();
        },
        peerMessage(peerId, data) {
          if (session === ticket) peers.get(peerId)?.transfer?.receive(data);
        },
        peerDevice(peerId, type) {
          if (session !== ticket) return;
          const peer = peers.get(peerId);
          if (peer) {
            peer.deviceType = type;
            renderDiagramNodes();
            refreshRecipientSelect();
          }
        },
        peerChatReady(peerId, ready) {
          if (session !== ticket) return;
          const peer = peers.get(peerId);
          if (peer) {
            peer.chatReady = Boolean(ready);
            drawState();
          }
        },
        peerChat(peerId, text) {
          if (session !== ticket) return;
          const label = peers.get(peerId)?.label || 'Peer';
          appendMessage(label, text);
        },
        peerQuality(peerId, quality) {
          if (session !== ticket) return;
          const peer = peers.get(peerId);
          if (peer) {
            peer.quality = quality;
            renderTelemetry();
          }
        },
        peerSas(peerId, sas) {
          if (session !== ticket) return;
          const peer = peers.get(peerId);
          if (peer) {
            peer.sas = sas;
            renderTelemetry();
          }
        },
        peerLeave(peerId, label, reason) {
          if (session !== ticket) return;
          const peer = peers.get(peerId);
          if (!peer) return;
          if (peer.activeSendItem) {
            peer.activeSendItem.status = 'paused';
            pausedSendItems.push(peer.activeSendItem);
            renderQueueItem(peer.activeSendItem);
          }
          for (const queued of peer.sendQueue) {
            queued.status = 'paused';
            pausedSendItems.push(queued);
            renderQueueItem(queued);
          }
          if (peer.activeReceiveItem) {
            peer.activeReceiveItem.status = 'paused';
            renderQueueItem(peer.activeReceiveItem);
          }
          peer.transfer?.close({ preserve: true });
          for (let i = pendingOffers.length - 1; i >= 0; i -= 1) {
            if (pendingOffers[i].peerId === peerId) {
              if (activeOffer === pendingOffers[i]) activeOffer = null;
              pendingOffers.splice(i, 1);
            }
          }
          showNextOffer();
          peers.delete(peerId);

          if (peers.size === 0 && mode === 'manual') {
            reset(`${label} ${reason === 'failed' ? 'lost connection' : 'disconnected'}. Pair again to retry.`, false, true, reason === 'failed');
            return;
          }
          if (peers.size === 0) phase = reason === 'failed' ? 'reconnecting' : 'waiting';
          syncWakeLock();
          drawState();
        },
        roomOccupancy(count, members, lockedMembers) {
          if (session !== ticket) return;
          roomOccupancy = count;
          if (lastRelaySession?.create) {
            Object.assign(lastRelaySession, { members, lockedMembers });
            saveHostedRoom();
          }
          drawState();
        },
        roomLocked(nextLocked) {
          if (session !== ticket) return;
          roomLocked = Boolean(nextLocked);
          liveLockInput.checked = roomLocked;
          if (lastRelaySession?.create) lastRelaySession.locked = roomLocked;
          drawState();
        },
        canClaimHost(canClaim) {
          if (session === ticket) get('claim-host').hidden = !canClaim;
        },
        roomAuthority(authority) {
          if (session === ticket && lastRelaySession) lastRelaySession.authority = authority;
        },
        hostRole(hosting, settings) {
          if (session !== ticket || !lastRelaySession) return;
          Object.assign(lastRelaySession, settings, { create: hosting });
          intent = hosting ? 'create' : 'join';
          roomMaxUsers = settings.maxUsers;
          liveCapacity.value = String(roomMaxUsers);
          roomLocked = hosting && settings.locked;
          liveLockInput.checked = hosting && settings.lockOnJoin;
          if (hosting) {
            inviteDetails.open = true;
            clearAlert();
            saveHostedRoom();
          } else {
            forgetHostedRoom();
          }
          drawState();
        },
        close(message) {
          if (session !== ticket) return;
          const keepRelay = mode !== 'manual' && Boolean(lastRelaySession);
          reset(message, keepRelay, keepRelay, true);
        },
        notice(message, meta = {}) {
          if (session !== ticket) return;
          const codeName = meta.code || '';
          const level = meta.level || (peers.size > 0 ? 'warning' : 'error');
          if (codeName === 'room-full') {
            showAlert({
              title: 'Room is full',
              detail: message,
              level,
              code: codeName,
              canRetry: level === 'error' && Boolean(lastRelaySession),
              canEdit: level === 'error',
              canDismiss: level === 'warning'
            });
            return;
          }
          if (codeName === 'room-locked') {
            showAlert({
              title: level === 'error' ? 'Room is locked' : 'Blocked join attempt',
              detail: message,
              level,
              code: codeName,
              canRetry: level === 'error' && Boolean(lastRelaySession),
              canEdit: level === 'error',
              canDismiss: level === 'warning'
            });
            return;
          }
          if (codeName === 'decrypt-failed') {
            showAlert({
              title: level === 'warning' ? 'Blocked handshake' : 'Wrong room password',
              detail: lastRelaySession?.restored && peers.size === 0
                ? 'A device could not join. Check that you entered the original room password when resuming.'
                : message,
              level,
              code: codeName,
              canEdit: peers.size === 0,
              canDismiss: level === 'warning'
            });
            return;
          }
          if (codeName === 'relay-failed') {
            showAlert({
              title: peers.size > 0 ? 'Signaling relays unavailable' : 'Public relays unavailable',
              detail: message,
              level,
              code: codeName,
              canRetry: peers.size === 0 && Boolean(lastRelaySession),
              canEdit: peers.size === 0,
              canManual: peers.size === 0,
              canDismiss: level === 'warning'
            });
            return;
          }
          if (codeName === 'peer-connect-failed') {
            showAlert({
              title: peers.size > 0 ? 'Another device could not connect' : 'Direct connection failed',
              detail: message,
              level,
              code: codeName,
              canRetry: peers.size === 0 && Boolean(lastRelaySession),
              canManual: peers.size === 0,
              canDismiss: level === 'warning'
            });
            return;
          }
          if (level === 'error' || codeName === 'peer-error') {
            showAlert({
              title: 'Connection error',
              detail: message,
              level: 'error',
              code: codeName,
              canRetry: peers.size === 0 && Boolean(lastRelaySession),
              canEdit: peers.size === 0,
              canDismiss: peers.size > 0
            });
            return;
          }
          showAlert({
            title: 'Connection notice',
            detail: message,
            level: 'warning',
            code: codeName,
            canDismiss: true
          });
        }
      };
    }

    function getRoomKind(room, query) {
      if (room.startsWith('r')) return 'hosted';
      return room.startsWith('g') || query.get('group') === '1' || query.get('broadcast') === '1'
        ? 'legacy-group' : 'legacy-quick';
    }

    function parseRoom() {
      const value = roomInput.value.trim();
      if (roomPattern.test(value)) {
        const query = value === prefilledRoom ? params : new URLSearchParams();
        return {
          room: value,
          protectedRoom: query.get('protected') === '1',
          kind: getRoomKind(value, query)
        };
      }
      try {
        const rawQuery = value.startsWith('#') ? value.slice(1)
          : value.startsWith('room=') ? value
          : new URL(value).hash.slice(1);
        const query = new URLSearchParams(rawQuery);
        const room = query.get('room');
        if (roomPattern.test(room || '')) {
          return { room, protectedRoom: query.get('protected') === '1', kind: getRoomKind(room, query) };
        }
      } catch {}
      throw new Error('Paste a valid invite link or room ID.');
    }

    async function join(create, saved = null) {
      if (pairing) return;
      clearAlert();
      let room = saved?.room;
      try {
        if (create) {
          roomKind = 'hosted';
          if (!saved && !capacityInput.reportValidity()) return;
          roomMaxUsers = saved?.maxUsers ?? capacityInput.valueAsNumber;
          liveCapacity.value = String(roomMaxUsers);
        } else if (saved) {
          roomKind = saved.kind;
        } else {
          const parsed = parseRoom();
          room = parsed.room;
          roomKind = parsed.kind;
          if (parsed.protectedRoom && !password.value) {
            passwordOptions.open = true;
            password.focus();
            showAlert({
              title: 'Password required',
              detail: 'Enter the room password to join this protected room.',
              level: 'warning',
              code: 'missing-password'
            });
            return;
          }
        }
      } catch (error) {
        showAlert({
          title: 'Invalid invite or room ID',
          detail: error.message,
          level: 'error',
          code: 'invalid-room'
        });
        roomInput.focus();
        return;
      }
      const ticket = ++session;
      pairing = true;
      phase = 'waiting';
      qrCollapsedOnConnect = false;
      const lockOnJoin = create && (saved?.lockOnJoin ?? lockInput.checked);
      roomLocked = Boolean(create && saved?.locked);
      if (create && saved?.members) roomOccupancy = saved.members.length + 1;
      liveLockInput.checked = lockOnJoin;
      drawState();
      const secret = password.value;
      password.value = '';
      passwordStrength.hidden = true;
      try {
        const [{ relayConnection, groupConnection, hostedConnection, createRoomIdentity, restoreRoomIdentity, exportRoomIdentity }] =
          await Promise.all([libraries(), pendingClosePromise]);
        if (session !== ticket) return;
        const identity = roomKind !== 'hosted' ? undefined : saved?.identity ?? (saved?.identityKey
          ? await restoreRoomIdentity(saved.identityKey)
          : await createRoomIdentity());
        const identityKey = identity && (saved?.identityKey ?? await exportRoomIdentity(identity));
        if (session !== ticket) return;
        if (create && !room) room = `r${identity.userId}`;
        lastRelaySession = {
          room, secret, kind: roomKind, create, identity, identityKey, maxUsers: roomMaxUsers, lockOnJoin,
          locked: roomLocked, members: saved?.members, lockedMembers: saved?.lockedMembers, authority: saved?.authority,
          restored: Boolean(saved?.restored || hostToResume)
        };
        const connect = roomKind === 'hosted' ? hostedConnection
          : roomKind === 'legacy-group' ? groupConnection : relayConnection;
        const next = await connect(callbacks(ticket), room, secret, {
          lockOnJoin, identity, maxUsers: roomMaxUsers, savedRoom: saved, hosting: create
        });
        if (session !== ticket) { void next.close(); return; }
        connection = next;
        hostToResume = null;
        saveHostedRoom();
        roomInput.value = room;
        const link = new URL(inviteUrl);
        link.hash = new URLSearchParams({
          room,
          ...(secret && { protected: '1' })
        });
        invite.textContent = link.href;
        if (create) {
          inviteDetails.open = true;
          try {
            drawQrToCanvas(inviteQr, invite.textContent);
            showQr(inviteQrButton, inviteQr, true);
          } catch {
            showQr(inviteQrButton, inviteQr, false);
          }
        }
        drawState();
      } catch (error) {
        if (session === ticket) reset(error.message, true, Boolean(lastRelaySession), true);
      }
    }

    async function rejoinRelay(saved) {
      if (events.signal.aborted || peers.size > 0 || mode === 'manual' || !saved) return;
      const closePromise = reset('Reconnecting to room…', true, true);
      const ticket = session;
      phase = 'reconnecting';
      intent = saved.create ? 'create' : 'join';
      roomInput.value = saved.room;
      password.value = saved.secret;
      drawState();
      await closePromise;
      if (events.signal.aborted || session !== ticket || peers.size > 0 || mode === 'manual') return;
      await join(saved.create, saved);
    }

    function showCode(value, type) {
      localCode.value = value;
      get('local-label').textContent = `Send this ${type} to the other device`;
      showQr(codeQrButton, canvas, false);
    }

    async function pair(operation) {
      if (pending) return;
      clearAlert();
      const continuing = operation === 'finish';
      const ticket = continuing ? session : ++session;
      pending = true;
      pairing = true;
      phase = 'waiting';
      manualFeedback = continuing ? 'Connecting to the other device…' : 'Preparing pairing code…';
      drawState();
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
          manualFeedback = '';
          answerChannel?.close();
          answerChannel = undefined;
        } else {
          manualStage = operation;
          showCode(outgoing, operation);
          code.value = '';
          manualFeedback = operation === 'offer'
            ? 'Share this offer, then paste the answer here.'
            : 'Waiting for the sender to finish pairing.';
        }
      } catch (error) {
        if (session !== ticket) return;
        if (continuing) {
          manualFeedback = '';
          showAlert({
            title: 'Invalid answer code',
            detail: error.message,
            level: 'error',
            code: 'invalid-answer'
          });
        } else {
          reset(error.message, true, false, true);
        }
      } finally {
        if (session === ticket) {
          pending = false;
          drawState();
        }
      }
    }

    // The relay transport closes all peer links during unload. Keep the roster
    // saved before those disconnects so the same guests can reconnect.
    window.addEventListener('beforeunload', () => { pageUnloading = true; }, { ...options, capture: true });

    document.addEventListener('visibilitychange', () => {
      syncWakeLock();
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
        return;
      }
      if (document.visibilityState !== 'visible') return;
      const hiddenMs = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (peers.size > 0 || mode === 'manual' || !lastRelaySession || phase === 'failed') return;
      const shouldRejoin = phase === 'reconnecting' || (!lastRelaySession.create && hiddenMs >= 20000);
      if (!shouldRejoin) return;
      clearTimeout(reconnectTimer);
      phase = 'reconnecting';
      renderBadge();
      reconnectTimer = setTimeout(() => {
        if (events.signal.aborted || peers.size > 0 || mode === 'manual' || !lastRelaySession || phase === 'failed') return;
        void rejoinRelay(lastRelaySession);
      }, 2000);
    }, options);

    root.addEventListener('paste', event => {
      const files = [];
      for (const item of event.clipboardData?.items || []) {
        if (item.kind === 'file') {
          const pasted = item.getAsFile();
          if (pasted) {
            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const ext = pasted.type === 'image/jpeg' ? 'jpg' : pasted.type === 'image/webp' ? 'webp' : 'png';
            const named = pasted.name && pasted.name !== 'image.png'
              ? pasted
              : new File([pasted], `pasted-${stamp}.${ext}`, { type: pasted.type || 'image/png' });
            files.push(named);
          }
        }
      }
      if (files.length) {
        event.preventDefault();
        if (peers.size > 0) {
          queueFilesForPeers(files);
          transferStatus.textContent = `Queued ${files.length} pasted ${files.length === 1 ? 'image' : 'images'}.`;
        } else {
          transferError.hidden = false;
          transferError.textContent = 'Connect to a device first before pasting images to send.';
        }
        return;
      }
      const text = event.clipboardData?.getData('text/plain');
      if (text && peers.size > 0 && !event.target.closest('input, textarea, select')) {
        if (!chatInput.disabled) {
          event.preventDefault();
          chatInput.value += text;
          chatInput.focus();
          updateChatScrollButton();
        }
      }
    }, options);

    root.querySelectorAll('[data-peer-mode]').forEach(button => button.addEventListener('click', () => {
      if (mode === button.dataset.peerMode) return;
      if (hasActiveTransfers()) transferStatus.textContent = 'Transfer interrupted.';
      reset();
      mode = button.dataset.peerMode;
      drawState();
    }, options));

    function choose(next) {
      clearAlert();
      intent = next;
      drawState();
      if (next === 'join') (mode === 'manual' ? code : roomInput).focus();
      else get(mode === 'manual' ? 'offer' : 'room-submit').focus();
    }

    helpButton.addEventListener('click', () => {
      const open = helpPanel.hidden;
      helpPanel.hidden = !open;
      helpButton.setAttribute('aria-expanded', String(open));
    }, options);

    get('choose-create').addEventListener('click', () => choose('create'), options);
    get('choose-join').addEventListener('click', () => choose('join'), options);
    get('back').addEventListener('click', () => {
      if (hostToResume || lastRelaySession?.create) forgetHostedRoom();
      reset();
      get('choose-create').focus();
    }, options);

    alertRetryButton.addEventListener('click', async () => {
      if (!lastRelaySession) return;
      const saved = lastRelaySession;
      const ticket = session;
      const retryAdmission = lastErrorCode === 'room-full' || lastErrorCode === 'room-locked';
      clearAlert();
      if (retryAdmission && connection?.retryAdmission) {
        phase = 'waiting';
        drawState();
        if (await connection.retryAdmission()) return;
      }
      if (session === ticket) void rejoinRelay(saved);
    }, options);

    alertEditButton.addEventListener('click', () => {
      const savedRoom = roomInput.value;
      const savedKind = roomKind;
      const savedSession = lastRelaySession;
      const savedIntent = intent || 'join';
      const needsPassword = lastErrorCode === 'decrypt-failed' || lastErrorCode === 'missing-password';
      reset('', true, false, false);
      roomKind = savedKind;
      intent = savedIntent;
      if (savedSession?.create) {
        hostToResume = { ...savedSession, protectedRoom: Boolean(savedSession.secret) };
      }
      if (savedSession?.kind === 'legacy-group' && !savedRoom.startsWith('g')) {
        roomInput.value = '#' + new URLSearchParams({ room: savedRoom, group: '1' });
      } else {
        roomInput.value = savedRoom;
      }
      if (needsPassword || hostToResume?.protectedRoom) passwordOptions.open = true;
      drawState();
      if (needsPassword || hostToResume?.protectedRoom) password.focus();
      else if (intent === 'join') roomInput.focus();
      else get('room-submit').focus();
    }, options);

    alertManualButton.addEventListener('click', () => {
      reset();
      mode = 'manual';
      drawState();
    }, options);

    alertDismissButton.addEventListener('click', () => {
      clearAlert();
      drawState();
    }, options);

    get('relay').addEventListener('submit', event => {
      event.preventDefault();
      void join(intent === 'create', hostToResume);
    }, options);

    roomInput.addEventListener('input', () => {
      if (lastErrorCode === 'invalid-room') {
        clearAlert();
        phase = 'ready';
        drawState();
      }
      try {
        const parsed = parseRoom();
        if (parsed.protectedRoom) passwordOptions.open = true;
      } catch {}
    }, options);

    password.addEventListener('input', () => {
      if (lastErrorCode === 'missing-password') {
        clearAlert();
        drawState();
      }
      if (intent !== 'create') {
        passwordStrength.hidden = true;
        return;
      }
      const res = evaluatePassword(password.value);
      if (!res) {
        passwordStrength.hidden = true;
      } else {
        passwordStrength.hidden = false;
        passwordStrength.dataset.strength = res.level;
        passwordStrength.textContent = res.label;
      }
    }, options);

    root.querySelectorAll('[data-peer-capacity-step]').forEach(button => button.addEventListener('click', () => {
      const field = button.parentElement.querySelector('input');
      const current = field.validity.valid ? field.valueAsNumber : field === liveCapacity ? roomMaxUsers : 2;
      const next = current + Number(button.dataset.peerCapacityStep);
      field.value = Math.max(Number(field.min), Math.min(Number(field.max), next));
    }, options));

    get('capacity-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!connection || !lastRelaySession?.create) return;
      const next = liveCapacity.valueAsNumber;
      clearCapacityFeedback();
      capacityStatus.textContent = '';
      try {
        connection.setMaxUsers(next);
        roomMaxUsers = next;
        lastRelaySession.maxUsers = next;
        saveHostedRoom();
        if (lastErrorCode === 'room-full' && roomOccupancy < next) clearAlert();
        capacitySubmit.classList.add('copied');
        capacityConfirmation.textContent = `Room limit updated to ${next} people.`;
        capacityFeedbackTimer = setTimeout(clearCapacityFeedback, 2000);
        drawState();
      } catch (error) {
        capacityStatus.textContent = error.message;
      }
    }, options);

    liveLockInput.addEventListener('change', () => {
      if (!connection || !lastRelaySession?.create) return;
      const next = liveLockInput.checked;
      lastRelaySession.lockOnJoin = next;
      roomLocked = connection.setLocked(next);
      lastRelaySession.locked = roomLocked;
      saveHostedRoom();
      drawState();
    }, options);

    get('disconnect').addEventListener('click', () => {
      if (hasActiveTransfers()) transferStatus.textContent = 'Transfer ended.';
      if (hostToResume || lastRelaySession?.create) forgetHostedRoom();
      reset();
    }, options);

    get('claim-host').addEventListener('click', () => {
      connection?.claimHost?.();
    }, options);

    get('copy-invite').addEventListener('click', event => copyText(invite.textContent, event.currentTarget, invite), options);
    get('copy-code').addEventListener('click', event => copyText(localCode.value, event.currentTarget, localCode), options);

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

    function toggleQr(button, image, text) {
      if (!image.hidden) { showQr(button, image, false); return; }
      try {
        drawQrToCanvas(image, text);
        showQr(button, image, true);
      } catch {
        showAlert({
          title: 'QR code unavailable',
          detail: 'This code does not fit in a QR image. Use the copy button.',
          level: 'warning',
          canDismiss: true
        });
      }
    }

    codeQrButton.addEventListener('click', () => toggleQr(codeQrButton, canvas, localCode.value), options);
    inviteQrButton.addEventListener('click', () => toggleQr(inviteQrButton, inviteQr, invite.textContent), options);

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
        manualFeedback = 'Pairing code loaded.';
        clearAlert();
        drawState();
      } catch (error) {
        if (session === ticket) {
          showAlert({
            title: 'Could not read QR image',
            detail: error.message,
            level: 'error',
            canDismiss: true
          });
        }
      } finally {
        bitmap?.close();
      }
    }, options);

    dropzone.addEventListener('click', () => fileInput.click(), options);
    dropzone.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fileInput.click();
      }
    }, options);
    dropzone.addEventListener('dragenter', event => {
      event.preventDefault();
      dropzone.dataset.dragActive = 'true';
    }, options);
    dropzone.addEventListener('dragover', event => {
      event.preventDefault();
      dropzone.dataset.dragActive = 'true';
    }, options);
    dropzone.addEventListener('dragleave', event => {
      if (!dropzone.contains(event.relatedTarget)) dropzone.dataset.dragActive = 'false';
    }, options);
    dropzone.addEventListener('drop', event => {
      event.preventDefault();
      dropzone.dataset.dragActive = 'false';
      if (event.dataTransfer?.files?.length) queueFilesForPeers(event.dataTransfer.files);
    }, options);
    fileInput.addEventListener('change', () => {
      if (fileInput.files?.length) queueFilesForPeers(fileInput.files);
      fileInput.value = '';
    }, options);
    recipientSelect.addEventListener('change', updateBroadcastWarning, options);

    get('accept').addEventListener('click', () => {
      if (activeOffer) void acceptIncoming(activeOffer, { forceRestart: false });
    }, options);
    get('restart').addEventListener('click', () => {
      if (activeOffer) void acceptIncoming(activeOffer, { forceRestart: true });
    }, options);
    get('reject').addEventListener('click', () => {
      if (!activeOffer) return;
      const rejected = activeOffer;
      const peer = peers.get(rejected.peerId);
      if (rejected.id) {
        pausedIncoming.delete(rejected.id);
        autoConsentedIds.delete(rejected.id);
      }
      const idx = pendingOffers.indexOf(rejected);
      if (idx >= 0) pendingOffers.splice(idx, 1);
      activeOffer = null;
      if (peer) {
        peer.batchAutoAccept = false;
        void peer.transfer?.reject();
      }
      transferStatus.textContent = `Declined ${rejected.name}.`;
      showNextOffer();
      drawState();
    }, options);

    downloadAllButton.addEventListener('click', () => {
      for (const item of queueItems) {
        if (item.direction === 'receive' && item.status === 'done' && item.blob) {
          window.downloadToolBlob(item.blob, item.name);
          item.startedDownload = true;
          renderQueueItem(item);
        }
      }
    }, options);
    clearDoneButton.addEventListener('click', clearFinishedQueue, options);

    chatClearButton.addEventListener('click', clearChatHistory, options);
    chatInput.addEventListener('input', updateChatScrollButton, options);
    get('chat-form').addEventListener('submit', async event => {
      event.preventDefault();
      const draft = chatInput.value;
      const text = draft.trim();
      const readyCount = [...peers.values()].filter(p => p.chatReady).length;
      if (!text || !readyCount || sendingChat || !connection) return;
      if (text.length > chatInput.maxLength) {
        chatStatus.textContent = `Messages can be up to ${chatInput.maxLength} characters.`;
        return;
      }
      const ticket = session;
      sendingChat = true;
      updateChatScrollButton();
      chatStatus.textContent = '';
      try {
        const count = await connection.chat(text);
        if (ticket !== session) return;
        if (!count) throw new Error('No connected device received the message. Try again.');
        appendMessage('You', text);
        if (chatInput.value === draft) chatInput.value = '';
        if (peers.size > 1) {
          chatStatus.textContent = count < peers.size
            ? `Sent to ${count} of ${peers.size} devices.`
            : `Sent to ${count} ${count === 1 ? 'device' : 'devices'}.`;
        }
      } catch (error) {
        if (ticket === session) chatStatus.textContent = error.message;
      } finally {
        if (ticket === session) {
          sendingChat = false;
          updateChatScrollButton();
        }
      }
    }, options);

    if (prefilledOffer) {
      manualFeedback = 'Pairing offer loaded. Answer it, then send the answer back.';
    }
    drawState();
    if (hostToResume) {
      if (hostToResume.protectedRoom) {
        passwordOptions.open = true;
        password.focus();
      } else {
        void join(true, hostToResume);
      }
    } else if (!prefilledOffer && roomInput.value) {
      if (params.get('protected') === '1') {
        passwordOptions.open = true;
        drawState();
        password.focus();
      } else {
        void join(false);
      }
    }
    return () => { events.abort(); discardAllDownloads(); reset(); };
  }

  window.portfolioTools.set('peer-share', {
    title: 'Peer-to-Peer File Share',
    description: `Send files directly between browsers using manual pairing codes or a room for 2–${groupMaxUsers} people.`,
    pageClass: 'compact-tool-page',
    share: true,
    render,
    mount
  });
})();
