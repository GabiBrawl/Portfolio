(function () {
  'use strict';

  const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
  const MAX_DIMENSION = 1600;
  const EMPTY_RESULT = 'Scan a QR code to see its contents.';
  const portfolioRoot = new URL('../../', document.currentScript.src);
  const manualPairing = /^pf1-([oa])[gr]\.[\w-]{1,88000}$/;

  window.portfolioTools.set('qr', {
    title: 'QR Scanner',
    pageClass: 'compact-tool-page',
    description: 'Scan a QR code with your camera or from an image on your device.',
    render: () => `
      <section class="tool-workspace qr-tool">
        <div class="tool-toolbar">
          <div class="tool-button-group" role="group" aria-label="Scan source">
            <button type="button" class="tool-button" data-mode="camera" aria-pressed="true">Camera</button>
            <button type="button" class="tool-button" data-mode="image" aria-pressed="false">Image</button>
          </div>
          <label class="qr-toolbar-select qr-camera-picker" hidden>
            Camera
            <select class="tool-control" data-camera-select>
              <option value="">Automatic (rear preferred)</option>
              <option value="front">Front-facing</option>
              <option value="rear">Rear-facing</option>
              <optgroup label="Available cameras" data-camera-devices hidden></optgroup>
            </select>
          </label>
        </div>
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="qr-source-title">
            <h2 id="qr-source-title" class="tool-pane-title">Scan source</h2>
            <div data-panel="camera">
              <div class="qr-camera-stage">
                <video data-video autoplay muted playsinline aria-label="Live camera preview" hidden></video>
                <div class="qr-camera-placeholder" data-camera-placeholder>
                  <span class="qr-grid-icon" aria-hidden="true">⌗</span>
                  <p>Ready to scan?</p>
                  <button type="button" class="tool-button tool-button-primary" data-start-camera>Start camera</button>
                </div>
                <button type="button" class="tool-button qr-flip-camera" data-flip-camera>Flip camera</button>
                <button type="button" class="tool-button qr-stop-camera" data-stop-camera hidden>Stop camera</button>
                <span class="qr-scan-frame" aria-hidden="true"></span>
              </div>
            </div>
            <div data-panel="image" hidden>
              <label class="qr-upload-zone">
                <input type="file" data-image accept="image/*">
                <span class="qr-upload-title">Choose an image to scan</span>
                <span class="tool-workspace-note">PNG, JPEG, WebP · up to 10 MB</span>
              </label>
              <img class="qr-image-preview" data-image-preview alt="Selected image" hidden>
            </div>
            <p class="tool-status qr-status" data-status role="status"></p>
          </section>
          <section class="tool-pane" aria-labelledby="qr-results-title">
            <h2 id="qr-results-title" class="tool-pane-title">Result</h2>
            <div class="qr-result-body">
              <div class="qr-result-content">
                <p class="qr-empty tool-workspace-note" data-empty-result role="status">${EMPTY_RESULT}</p>
                <div class="qr-decoded" data-result role="region" aria-labelledby="qr-result-title" tabindex="0" hidden>
                  <h3 id="qr-result-title" class="qr-result-heading"></h3>
                  <div class="qr-wifi-details" data-wifi-details hidden>
                    <div class="qr-wifi-row"><span>SSID</span><div><code data-wifi-ssid></code><button type="button" class="qr-text-action" data-copy-ssid>Copy SSID</button></div></div>
                    <div class="qr-wifi-row"><span>Security</span><strong data-wifi-security></strong></div>
                    <div class="qr-wifi-row" data-wifi-password-row hidden><span>Password</span><div><code data-wifi-password></code><button type="button" class="qr-text-action" data-wifi-toggle aria-pressed="false">Show</button><button type="button" class="qr-text-action" data-copy-password>Copy password</button></div></div>
                  </div>
                  <p class="qr-domain tool-workspace-note" data-domain hidden>Domain <bdi data-hostname></bdi></p>
                  <pre class="qr-output" data-output aria-label="Decoded QR code content"></pre>
                </div>
              </div>
              <div class="qr-result-actions" hidden>
                <button type="button" class="tool-button" data-copy-result>Copy result</button>
                <a class="tool-button qr-open-link" data-open-link target="_blank" rel="noopener noreferrer" hidden>Open link</a>
              </div>
            </div>
            <p class="tool-status qr-status" data-result-status role="status"></p>
            <details class="qr-copy-fallback">
              <summary>Copy manually</summary>
              <textarea class="tool-control" data-copy-fallback readonly rows="2" aria-label="QR code content to copy"></textarea>
            </details>
          </section>
        </div>
        <div class="tool-footer tool-workspace-note">
          <span>Camera frames and images stay on your device.</span>
          <span>Paste an image with <kbd>Ctrl+V</kbd> / <kbd>⌘V</kbd></span>
        </div>
        <canvas class="qr-canvas" data-canvas hidden></canvas>
      </section>`,
    mount(container) {

      const root = container.querySelector('.qr-tool');
      const video = root.querySelector('[data-video]');
      const canvas = root.querySelector('[data-canvas]');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const status = root.querySelector('[data-status]');
      const resultStatus = root.querySelector('[data-result-status]');
      const emptyResult = root.querySelector('[data-empty-result]');
      const result = root.querySelector('[data-result]');
      const output = root.querySelector('[data-output]');
      const copyFallback = root.querySelector('[data-copy-fallback]');
      const copyDetails = copyFallback.closest('details');
      const copyResult = root.querySelector('[data-copy-result]');
      const resultActions = copyResult.parentElement;
      const openLink = root.querySelector('[data-open-link]');
      const domain = root.querySelector('[data-domain]');
      const hostname = root.querySelector('[data-hostname]');
      const resultTitle = root.querySelector('#qr-result-title');
      const wifiDetails = root.querySelector('[data-wifi-details]');
      const wifiSsid = root.querySelector('[data-wifi-ssid]');
      const copySsid = root.querySelector('[data-copy-ssid]');
      const wifiSecurity = root.querySelector('[data-wifi-security]');
      const wifiPasswordRow = root.querySelector('[data-wifi-password-row]');
      const wifiPassword = root.querySelector('[data-wifi-password]');
      const wifiToggle = root.querySelector('[data-wifi-toggle]');
      const imagePreview = root.querySelector('[data-image-preview]');
      const imageInput = root.querySelector('[data-image]');
      const cameraStage = root.querySelector('.qr-camera-stage');
      const cameraPlaceholder = root.querySelector('[data-camera-placeholder]');
      const startButton = root.querySelector('[data-start-camera]');
      const stopButton = root.querySelector('[data-stop-camera]');
      const cameraSelect = root.querySelector('[data-camera-select]');
      const cameraPicker = cameraSelect.closest('label');
      const cameraDevices = root.querySelector('[data-camera-devices]');
      const mediaDevices = navigator.mediaDevices;
      cameraPicker.hidden = !mediaDevices?.getUserMedia;
      let stream = null;
      let scanTimer = 0;
      let cameraActive = false;
      let imageURL = null;
      let cameraRequestId = 0;
      let imageRequestId = 0;
      let activeMode = 'camera';
      let resultValue = '';
      let wifiResult = null;
      const handoff = window.readToolState().get('handoff') ?? '';
      let answerBridge;
      let answerTimer;

      function stopAnswerHandoff() {
        clearTimeout(answerTimer);
        answerBridge?.close();
        answerBridge = undefined;
      }

      function showFileShareLink(invite, label) {
        openLink.href = invite.href;
        openLink.textContent = label;
        openLink.target = '_self';
        openLink.dataset.toolsNavigation = invite.search + invite.hash;
        openLink.hidden = false;
      }

      function parseWifiPayload(value) {
        if (!value.startsWith('WIFI:')) return null;
        const fields = Object.create(null);
        let key = '';
        let fieldValue = '';
        let readingValue = false;
        let escaped = false;
        const saveField = () => {
          if (key) fields[key] = fieldValue;
          key = '';
          fieldValue = '';
          readingValue = false;
        };
        for (const character of value.slice(5)) {
          if (escaped) {
            if (readingValue) fieldValue += character;
            else key += character;
            escaped = false;
          } else if (character === '\\') escaped = true;
          else if (character === ';') saveField();
          else if (character === ':' && !readingValue) readingValue = true;
          else if (readingValue) fieldValue += character;
          else key += character;
        }
        if (escaped) (readingValue ? fieldValue += '\\' : key += '\\');
        saveField();
        return 'S' in fields || 'P' in fields
          ? { ssid: fields.S || '', security: fields.T || '', password: fields.P || '' }
          : null;
      }

      function stopCamera() {
        cameraRequestId++;
        cameraActive = false;
        clearTimeout(scanTimer);
        stream?.getTracks().forEach(track => track.stop());
        stream = null;
        video.srcObject = null;
        video.hidden = true;
        cameraStage.classList.remove('is-active');
        cameraPlaceholder.hidden = false;
        startButton.disabled = false;
        cameraSelect.disabled = false;
        stopButton.hidden = true;
      }

      function clearResult() {
        stopAnswerHandoff();
        emptyResult.hidden = false;
        emptyResult.textContent = EMPTY_RESULT;
        result.hidden = true;
        output.textContent = '';
        output.hidden = false;
        resultTitle.textContent = '';
        wifiDetails.hidden = true;
        wifiSsid.textContent = '';
        wifiSecurity.textContent = '';
        wifiPasswordRow.hidden = true;
        wifiPassword.textContent = '';
        wifiToggle.textContent = 'Show';
        wifiToggle.setAttribute('aria-pressed', 'false');
        resultValue = '';
        wifiResult = null;
        copyFallback.value = '';
        copyDetails.open = false;
        resultActions.hidden = true;
        openLink.hidden = true;
        openLink.removeAttribute('href');
        openLink.removeAttribute('data-tools-navigation');
        openLink.removeAttribute('data-manual-handoff');
        openLink.target = '_blank';
        openLink.textContent = 'Open link';
        copyResult.textContent = 'Copy result';
        domain.hidden = true;
        hostname.textContent = '';
        status.textContent = '';
        resultStatus.textContent = '';
      }

      function showResult(value) {
        stopCamera();
        resultValue = value;
        wifiResult = parseWifiPayload(value);
        if (wifiResult) {
          resultTitle.textContent = 'Wi-Fi';
          wifiSsid.textContent = wifiResult.ssid || 'Hidden network';
          copySsid.disabled = !wifiResult.ssid;
          wifiSecurity.textContent = wifiResult.security ? wifiResult.security.toUpperCase() : 'Open network';
          wifiDetails.hidden = false;
          wifiPasswordRow.hidden = !wifiResult.password;
          wifiPassword.textContent = '••••••••';
          output.hidden = true;
        } else {
          const pairing = value.trim().match(manualPairing);
          const url = getWebURL(value);
          output.textContent = value;
          if (pairing?.[1] === 'o') {
            const invite = new URL('?tools=peer-share', portfolioRoot);
            invite.hash = new URLSearchParams({ offer: pairing[0] });
            resultTitle.textContent = 'File Share pairing offer';
            output.textContent = 'Open File Share to answer this offer.';
            copyResult.textContent = 'Copy offer';
            showFileShareLink(invite, 'Open offer in File Share');
          } else if (pairing) {
            resultTitle.textContent = 'File Share pairing answer';
            copyResult.textContent = 'Copy answer';
            if (/^[a-f0-9]{32}$/.test(handoff) && typeof BroadcastChannel === 'function') {
              output.textContent = 'Send the answer to the File Share tab that opened this scanner.';
              openLink.textContent = 'Send answer to File Share';
              openLink.href = '#';
              openLink.target = '_self';
              openLink.dataset.manualHandoff = '';
              openLink.hidden = false;
            } else {
              output.textContent = 'Copy this answer and paste it into the File Share tab that created the offer.';
            }
          } else if (url) {
            const invite = getFileShareInvite(url);
            resultTitle.textContent = invite ? 'File sharing invite' : 'URL';
            hostname.textContent = url.hostname;
            domain.hidden = false;
            openLink.href = (invite ?? url).href;
            if (invite) {
              output.textContent = new URLSearchParams(invite.hash.slice(1)).get('protected') === '1'
                ? 'You’ll need the room password to join.'
                : 'Open File Share to join this room.';
              const broadcast = new URLSearchParams(invite.hash.slice(1)).get('broadcast') === '1';
              showFileShareLink(invite, broadcast ? 'Join broadcast room' : 'Join file-share room');
            }
            openLink.hidden = false;
          } else {
            const isContact = /^(?:BEGIN:VCARD(?:\r?\n|$)|MECARD:|BIZCARD:)/i.test(value.trim());
            resultTitle.textContent = isContact ? 'Contact' : 'Text';
          }
        }
        resultActions.hidden = false;
        emptyResult.hidden = true;
        result.hidden = false;
        result.scrollTop = 0;
        status.textContent = '';
        resultStatus.classList.add('sr-only');
        resultStatus.textContent = resultTitle.textContent + '.';
        result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }

      function getWebURL(value) {
        try {
          const url = new URL(value);
          return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
        } catch {
          return null;
        }
      }

      function getFileShareInvite(url) {
        if (url.origin !== portfolioRoot.origin || url.pathname !== portfolioRoot.pathname || url.searchParams.get('tools') !== 'peer-share') return null;
        const query = new URLSearchParams(url.hash.slice(1));
        const room = query.get('room');
        if (!/^(?:g?[a-f0-9]{32}|r[0-9A-Za-z]{22})$/.test(room || '')) return null;
        const invite = new URL('?tools=peer-share', portfolioRoot);
        invite.hash = new URLSearchParams({
          room,
          ...(query.get('protected') === '1' && { protected: '1' }),
          ...(query.get('group') === '1' && { group: '1' }),
          ...(query.get('broadcast') === '1' && { broadcast: '1' })
        });
        return invite;
      }

      function decodePixels(source) {
        const width = source.videoWidth || source.naturalWidth || source.width;
        const height = source.videoHeight || source.naturalHeight || source.height;
        if (!width || !height) return null;
        const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        return window.jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
      }

      function scanFrame() {
        if (!cameraActive || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return scheduleFrame();
        try {
          const code = decodePixels(video);
          if (code) return showResult(code.data);
        } catch (error) {
          status.textContent = `Could not read the camera frame: ${error.message}`;
          return stopCamera();
        }
        scheduleFrame();
      }

      function scheduleFrame() {
        if (cameraActive) scanTimer = setTimeout(scanFrame, 220);
      }

      async function refreshCameraDevices(requestId) {
        if (!mediaDevices?.enumerateDevices) return;
        let devices;
        try {
          devices = await mediaDevices.enumerateDevices();
        } catch {
          return;
        }
        if (requestId !== cameraRequestId) return;
        const cameras = devices.filter(device => device.kind === 'videoinput' && device.deviceId);
        const selection = cameraSelect.value;
        cameraDevices.replaceChildren();
        cameraDevices.hidden = cameras.length < 2;
        if (cameras.length < 2) return;
        cameras.forEach((device, index) => {
          cameraDevices.append(new Option(device.label || `Camera ${index + 1}`, `device:${device.deviceId}`));
        });
        if ([...cameraSelect.options].some(option => option.value === selection)) cameraSelect.value = selection;
      }

      async function startCamera({ previousSelection, restoring = false } = {}) {
        clearResult();
        if (!window.jsQR) { status.textContent = 'The QR decoder did not load. Reload the page and try again.'; return; }
        if (!mediaDevices?.getUserMedia) {
          status.textContent = window.isSecureContext
            ? 'Camera access is not available in this browser. Choose an image instead.'
            : 'Camera scanning needs a secure HTTPS connection. Choose an image instead.';
          return;
        }
        stopCamera();
        const requestId = cameraRequestId;
        const selection = cameraSelect.value;
        const videoConstraints = {
          '': { facingMode: { ideal: 'environment' } },
          front: { facingMode: { exact: 'user' } },
          rear: { facingMode: { exact: 'environment' } }
        };
        const camera = selection.startsWith('device:')
          ? { deviceId: { exact: selection.slice('device:'.length) } }
          : videoConstraints[selection];
        startButton.disabled = true;
        cameraSelect.disabled = true;
        status.textContent = 'Waiting for camera permission…';
        try {
          const openedStream = await mediaDevices.getUserMedia({ video: camera, audio: false });
          if (requestId !== cameraRequestId) { openedStream.getTracks().forEach(track => track.stop()); return; }
          stream = openedStream;
          video.srcObject = stream;
          await video.play();
          if (requestId !== cameraRequestId) return;
          cameraActive = true;
          cameraSelect.disabled = false;
          video.hidden = false;
          cameraPlaceholder.hidden = true;
          cameraStage.classList.add('is-active');
          stopButton.hidden = false;
          status.textContent = restoring
            ? 'The other camera is unavailable. Point the current camera at a QR code.'
            : 'Camera is on. Point it at a QR code.';
          scheduleFrame();
          refreshCameraDevices(requestId);
        } catch (error) {
          if (requestId !== cameraRequestId) return;
          stopCamera();
          const unavailable = ['NotFoundError', 'OverconstrainedError'].includes(error.name);
          if (previousSelection !== undefined) {
            cameraSelect.value = previousSelection;
            if (unavailable) return startCamera({ restoring: true });
          }
          if (error.name === 'NotAllowedError') {
            status.textContent = 'Camera permission was denied. Allow camera access in your browser settings or choose an image.';
          } else if (selection && unavailable) {
            status.textContent = 'The selected camera is unavailable. Try Automatic or choose an image.';
          } else if (error.name === 'NotFoundError') {
            status.textContent = 'No camera was found on this device. Choose an image instead.';
          } else {
            status.textContent = 'Could not start the camera. Check its permission and try again.';
          }
        }
      }

      function flipCamera() {
        if (!cameraActive) return;
        const previousSelection = cameraSelect.value;
        const facingMode = stream.getVideoTracks()[0]?.getSettings?.()?.facingMode;
        const isFront = facingMode ? facingMode === 'user' : previousSelection === 'front';
        cameraSelect.value = isFront ? 'rear' : 'front';
        startCamera({ previousSelection });
      }

      async function scanImage(file, source = 'file') {
        const requestId = ++imageRequestId;
        clearResult();
        clearImagePreview();
        if (!file.type.startsWith('image/')) { status.textContent = 'Choose an image file to scan.'; return; }
        if (file.size > MAX_IMAGE_SIZE) { status.textContent = 'That image is over 10 MB. Choose a smaller image.'; return; }
        if (!window.jsQR) { status.textContent = 'The QR decoder did not load. Reload the page and try again.'; return; }
        stopCamera();
        status.textContent = source === 'clipboard' ? 'Scanning pasted image…' : 'Scanning image…';
        imageURL = URL.createObjectURL(file);
        imagePreview.src = imageURL;
        imagePreview.hidden = false;
        try {
          let bitmap;
          if (window.createImageBitmap) {
            bitmap = await createImageBitmap(file);
            const code = decodePixels(bitmap);
            bitmap.close();
            if (requestId !== imageRequestId) return;
            if (code) return showResult(code.data);
          } else {
            const image = new Image();
            image.src = imageURL;
            await image.decode();
            if (requestId !== imageRequestId) return;
            const code = decodePixels(image);
            if (code) return showResult(code.data);
          }
          status.textContent = '';
          emptyResult.textContent = 'No QR code found. Try a clearer, well-lit image with the whole code visible.';
          emptyResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch {
          if (requestId === imageRequestId) status.textContent = 'This image could not be read. Try another image format or file.';
        }
      }

      function clearImagePreview() {
        if (imageURL) URL.revokeObjectURL(imageURL);
        imageURL = null;
        imagePreview.removeAttribute('src');
        imagePreview.hidden = true;
      }

      function selectMode(mode) {
        if (mode === activeMode) {
          if (mode === 'camera' && !cameraActive && !startButton.disabled) startCamera();
          return;
        }
        clearImagePreview();
        activeMode = mode;
        imageRequestId++;
        root.querySelectorAll('[data-mode]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.mode === mode)));
        root.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== mode; });
        cameraPicker.hidden = mode !== 'camera' || !mediaDevices?.getUserMedia;
        clearResult();
        if (mode === 'camera') startCamera();
        else stopCamera();
      }

      root.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
      startButton.addEventListener('click', () => startCamera());
      stopButton.addEventListener('click', () => {
        stopCamera();
        status.textContent = '';
        startButton.focus();
      });
      root.querySelector('[data-flip-camera]').addEventListener('click', flipCamera);
      cameraSelect.addEventListener('change', () => {
        if (cameraActive) startCamera();
      });
      imageInput.addEventListener('change', () => {
        const [file] = imageInput.files;
        imageInput.value = '';
        if (file) scanImage(file);
      });
      function handlePaste(event) {
        if (!root.isConnected || !event.clipboardData) return;
        const target = event.target;
        if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input:not([type="file"]), textarea, [contenteditable="true"]'))) return;
        const imageItem = Array.from(event.clipboardData.items).find(item => item.type.startsWith('image/'));
        const file = imageItem?.getAsFile();
        if (!file) return;
        event.preventDefault();
        selectMode('image');
        scanImage(file, 'clipboard');
      }
      document.addEventListener('paste', handlePaste);
      function copyValue(value) {
        resultStatus.textContent = '';
        resultStatus.classList.remove('sr-only');
        copyDetails.open = false;
        copyFallback.value = value;
        window.copyToolText(value, resultStatus, copyFallback);
      }
      copyResult.addEventListener('click', () => copyValue(resultValue));
      openLink.addEventListener('click', event => {
        if (!openLink.hasAttribute('data-manual-handoff')) return;
        event.preventDefault();
        stopAnswerHandoff();
        resultStatus.classList.remove('sr-only');
        const answer = resultValue.trim();
        const bridge = new BroadcastChannel(`portfolio-peer-answer:${handoff}`);
        answerBridge = bridge;
        bridge.addEventListener('message', message => {
          if (message.data?.received !== true || answerBridge !== bridge) return;
          stopAnswerHandoff();
          resultStatus.textContent = 'Answer sent. Return to File Share to check the connection.';
        });
        bridge.postMessage({ answer });
        resultStatus.textContent = 'Sending answer…';
        answerTimer = setTimeout(() => {
          if (answerBridge !== bridge) return;
          stopAnswerHandoff();
          resultStatus.textContent = 'File Share did not answer. Copy the code and paste it into the original tab.';
        }, 3500);
      });
      copySsid.addEventListener('click', () => copyValue(wifiResult.ssid));
      root.querySelector('[data-copy-password]').addEventListener('click', () => copyValue(wifiResult.password));
      wifiToggle.addEventListener('click', () => {
        const revealed = wifiToggle.getAttribute('aria-pressed') !== 'true';
        wifiToggle.setAttribute('aria-pressed', String(revealed));
        wifiToggle.textContent = revealed ? 'Hide' : 'Show';
        wifiPassword.textContent = revealed ? wifiResult.password : '••••••••';
      });

      function handlePageHide() {
        if (cameraActive || startButton.disabled) {
          stopCamera();
          status.textContent = '';
        }
      }
      window.addEventListener('pagehide', handlePageHide);
      refreshCameraDevices(cameraRequestId);
      if (!window.jsQR) status.textContent = 'The QR decoder did not load. Reload the page and try again.';

      return () => {
        stopAnswerHandoff();
        imageRequestId++;
        stopCamera();
        document.removeEventListener('paste', handlePaste);
        window.removeEventListener('pagehide', handlePageHide);
        clearImagePreview();
      };
    }
  });
})();
