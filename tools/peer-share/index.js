(function () {
  'use strict';

  const scriptUrl = document.currentScript.src;
  const connectionUrl = new URL('./connection.mjs', scriptUrl).href;
  const transferUrl = new URL('./transfer.mjs', scriptUrl).href;
  const inviteUrl = new URL('../../?tools=peer-share', scriptUrl).href;
  const scannerUrl = new URL('../../?tools=qr', scriptUrl).href;
  const roomPattern = /^[a-f0-9]{32}$/;
  const manualOffer = /^pf1-o[gr]\.[\w-]{1,88000}$/;
  const manualAnswer = /^pf1-a[gr]\.[\w-]{1,88000}$/;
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
              <h2 class="tool-pane-title">Invite the other device</h2>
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
              <h2 class="tool-pane-title">Send a file</h2>
              <label class="tool-label">File to send
                <input class="tool-control" type="file" data-peer-file>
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
                <button type="button" class="tool-button" data-peer-reject>Decline</button>
              </div>
            </div>
            <div class="peer-transfer-feedback">
              <progress data-peer-progress max="1" value="0" aria-label="Transfer progress" hidden></progress>
              <p class="tool-status peer-status" data-peer-transfer role="status"></p>
              <button type="button" class="tool-button peer-cancel" data-peer-cancel hidden>Cancel transfer</button>
            </div>
            <button type="button" class="tool-button" data-peer-download hidden>Download received file</button>
          </section>
          </div>
          <aside class="peer-diagram" aria-label="Connection status">
            <div class="peer-device-map" aria-hidden="true">
              <span class="peer-device"><i></i>This device</span>
              <span class="peer-device-line"></span>
              <span class="peer-device"><i></i>Other device</span>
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
    const events = new AbortController();
    const options = { signal: events.signal };
    let connection;
    let transfer;
    let transferApi;
    let incoming;
    let downloaded;
    let session = 0;
    let connected = false;
    let pairing = false;
    let pending = false;
    let manualStage = '';
    let enteringAnswer = false;
    let answerChannel;
    const sharedOffer = params.get('offer') ?? '';
    const prefilledOffer = manualOffer.test(sharedOffer) ? sharedOffer : '';
    let mode = prefilledOffer ? 'manual' : 'relay';
    const prefilledRoom = roomPattern.test(params.get('room') || '') ? params.get('room') : '';
    let intent = prefilledRoom || prefilledOffer ? 'join' : '';
    roomInput.value = prefilledRoom;
    code.value = prefilledOffer;

    function drawState() {
      const relay = mode === 'relay';
      const creating = intent === 'create';
      const enterCode = (!pairing && intent === 'join') || (manualStage === 'offer' && enteringAnswer);
      const showInvite = relay && creating && pairing && Boolean(invite.value);
      root.dataset.peerPhase = connected ? 'connected' : pairing ? 'pairing' : 'idle';
      get('stage-label').textContent = connected ? 'Connected' : pairing ? 'Waiting for peer' : 'Ready to pair';
      get('method-note').textContent = relay ? 'Share a room link or scan an invite QR to connect.'
        : 'Exchange an offer and answer to connect without a relay.';
      root.querySelectorAll('[data-peer-mode]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.peerMode === mode));
      });
      get('modes').hidden = Boolean(intent);
      get('back').hidden = !intent || pairing;
      get('setup').hidden = connected || (relay && pairing && !showInvite) || manualStage === 'finished';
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
      get('transfer-step').hidden = !connected && !downloaded && !transferStatus.textContent;
      get('send-fields').hidden = !connected || Boolean(transfer?.busy);
      get('send').disabled = !file.files.length;
      get('cancel').hidden = !transfer?.canCancel;
    }

    function showQr(button, image, show) {
      image.hidden = !show;
      button.setAttribute('aria-expanded', String(show));
      button.textContent = show ? 'Hide QR code' : 'Show QR code';
    }

    function reset(message = '', keepIntent = false) {
      session += 1;
      transfer?.close();
      connection?.close();
      answerChannel?.close();
      answerChannel = undefined;
      transfer = undefined;
      connection = undefined;
      incoming = undefined;
      pairing = false;
      pending = false;
      connected = false;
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
      get('reject').disabled = false;
      get('invite-field').open = false;
      showQr(codeQrButton, canvas, false);
      showQr(inviteQrButton, inviteQr, false);
      drawState();
    }

    async function libraries() {
      const [transport, receiver] = await Promise.all([import(connectionUrl), import(transferUrl)]);
      transferApi = receiver;
      return transport;
    }

    function callbacks(ticket) {
      return {
        open() {
          if (session !== ticket) return;
          connected = true;
          status.textContent = 'Connected to one device.';
          transfer = transferApi.createTransfer({
            send: payload => connection.send(payload),
            update(message) {
              transferStatus.textContent = message;
              progress.hidden = false;
              drawState();
            },
            offer(name, size) {
              incoming = { name, size };
              progress.hidden = true;
              get('incoming-name').textContent = `${name} · ${formatBytes(size)}`;
              get('accept').disabled = !savePicker && size > transferApi.memoryLimit;
              get('accept').textContent = savePicker ? 'Choose save location' : 'Accept file';
              get('incoming').hidden = false;
              transferStatus.textContent = get('accept').disabled
                ? 'This browser can receive up to 256 MiB in memory. Open the link in a browser with a save picker for larger files.'
                : '';
              drawState();
            },
            progress(bytes, total) {
              progress.hidden = false;
              progress.value = total ? bytes / total : 1;
              transferStatus.textContent = `${formatBytes(bytes)} of ${formatBytes(total)}`;
            },
            done(message, blob, name) {
              progress.hidden = true;
              transferStatus.textContent = message;
              if (blob) {
                downloaded = { blob, name };
                get('download').hidden = false;
              }
              drawState();
            },
            failed(error) {
              transferStatus.textContent = error.message;
              reset('Disconnected. Pair again to retry.');
            }
          });
          drawState();
        },
        message(data) { if (session === ticket) transfer?.receive(data); },
        close(message) {
          if (session !== ticket) return;
          if (transfer?.busy) transferStatus.textContent = 'Transfer interrupted.';
          reset(message);
        },
        interrupted() {
          if (session !== ticket) return;
          if (transfer?.busy) transferStatus.textContent = 'Transfer interrupted. Send the file again after reconnecting.';
          transfer?.close();
          transfer = undefined;
          incoming = undefined;
          connected = false;
          get('incoming').hidden = true;
          get('reject').disabled = false;
          status.textContent = 'Connection lost. This room is still open for the other device to rejoin.';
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
        if (roomPattern.test(room || '')) return { room, protectedRoom: query.get('protected') === '1' };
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
        const { relayConnection } = await libraries();
        if (session !== ticket) return;
        const next = await relayConnection(callbacks(ticket), room, secret);
        if (session !== ticket) { next.close(); return; }
        connection = next;
        roomInput.value = room;
        const link = new URL(inviteUrl);
        link.hash = new URLSearchParams({ room, ...(secret && { protected: '1' }) });
        invite.value = link.href;
        drawState();
        if (!connected) status.textContent = 'Waiting for the other device to join.';
      } catch (error) {
        if (session === ticket) reset(error.message, true);
      }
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
      if (next === 'join') (mode === 'relay' ? roomInput : code).focus();
      else get(mode === 'relay' ? 'room-submit' : 'offer').focus();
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
      if (!connected || transfer.busy || !file.files[0]) return;
      progress.hidden = true;
      transferStatus.textContent = 'Waiting for the receiver to accept…';
      void transfer.offer(file.files[0]);
      drawState();
    }, options);
    get('accept').addEventListener('click', async () => {
      if (!incoming || !transfer) return;
      const current = transfer;
      const item = incoming;
      const accept = get('accept');
      accept.disabled = true;
      get('reject').disabled = true;
      let writer;
      try {
        if (savePicker) {
          const handle = await window.showSaveFilePicker({ suggestedName: item.name });
          writer = await handle.createWritable();
        }
        if (current !== transfer || incoming !== item) {
          if (writer) await writer.abort().catch(() => {});
          return;
        }
        incoming = undefined;
        get('incoming').hidden = true;
        await current.accept(writer);
      } catch (error) {
        if (current === transfer && error.name !== 'AbortError') transferStatus.textContent = error.message;
      } finally {
        if (current === transfer) {
          accept.disabled = false;
          get('reject').disabled = false;
        }
      }
    }, options);
    get('reject').addEventListener('click', () => {
      incoming = undefined;
      get('incoming').hidden = true;
      void transfer?.reject();
      transferStatus.textContent = 'File declined.';
      drawState();
    }, options);
    get('cancel').addEventListener('click', () => { void transfer?.cancel(); }, options);
    get('download').addEventListener('click', () => {
      if (downloaded) window.downloadToolBlob(downloaded.blob, downloaded.name);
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
    return () => { events.abort(); reset(); };
  }

  window.portfolioTools.set('peer-share', {
    title: 'Peer-to-Peer File Share',
    description: 'Send a file directly between browsers using a private invite or manual pairing codes.',
    pageClass: 'compact-tool-page',
    share: false,
    render,
    mount
  });
})();
