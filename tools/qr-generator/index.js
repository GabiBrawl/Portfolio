(function () {
  'use strict';

  const ECC_LEVELS = {
    L: qrcodegen.QrCode.Ecc.LOW,
    M: qrcodegen.QrCode.Ecc.MEDIUM,
    Q: qrcodegen.QrCode.Ecc.QUARTILE,
    H: qrcodegen.QrCode.Ecc.HIGH
  };
  const QUIET_ZONE = 4;
  const PIXELS_PER_MODULE = 8;
  const MAX_LOGO_PIXELS = 256;

  function getLogoPlacement(code, image) {
    // Keep the white backing on module boundaries and limit how much of the code it covers.
    const radius = Math.min(6, Math.floor(code.size / 10));
    const size = radius * 2 + 1;
    const start = QUIET_ZONE + (code.size - size) / 2;
    const fit = (size - 1) / Math.max(image.width, image.height);
    const width = image.width * fit;
    const height = image.height * fit;
    return { start, size, x: start + (size - width) / 2, y: start + (size - height) / 2, width, height };
  }

  async function loadLogo(file) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image');

      // Use the same local raster image for the preview and the self-contained SVG.
      const logoCanvas = document.createElement('canvas');
      const fit = Math.min(1, MAX_LOGO_PIXELS / Math.max(image.naturalWidth, image.naturalHeight));
      logoCanvas.width = Math.max(1, Math.round(image.naturalWidth * fit));
      logoCanvas.height = Math.max(1, Math.round(image.naturalHeight * fit));
      logoCanvas.getContext('2d').drawImage(image, 0, 0, logoCanvas.width, logoCanvas.height);
      return { image: logoCanvas, dataUrl: logoCanvas.toDataURL('image/png'), name: file.name };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  window.portfolioTools.set('qr-generator', {
    title: 'QR Generator',
    pageClass: 'compact-tool-page',
    description: 'Make QR codes for links, Wi-Fi, contacts, email, phone, messages, and locations.',
    render: () => `
      <section class="tool-workspace qrg-tool">
        <div class="tool-toolbar">
          <label class="qr-toolbar-select">Content type
            <select class="tool-control" data-type>
              <option value="text">Text or link</option>
              <option value="wifi">Wi-Fi network</option>
              <option value="email">Email</option>
              <option value="phone">Phone call</option>
              <option value="sms">Text message</option>
              <option value="contact">Contact card</option>
              <option value="location">Map location</option>
            </select>
          </label>
        </div>
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="qrg-content-title">
            <h2 class="tool-pane-title" id="qrg-content-title">Content</h2>
            <div class="qrg-fields" data-fields="text">
              <label class="tool-label" for="qrg-content">Text or link
                <textarea class="tool-control qrg-content" id="qrg-content" data-field="text" rows="3" placeholder="https://example.com" spellcheck="false" autocomplete="off" aria-describedby="qrg-help"></textarea>
              </label>
            </div>
            <div class="qrg-fields" data-fields="wifi" hidden>
              <label class="tool-label">Network name (SSID)<input class="tool-control" data-field="ssid" type="text" autocomplete="off" spellcheck="false" placeholder="Your Wi-Fi name"></label>
              <label class="tool-label">Security
                <select class="tool-control" data-field="security"><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">Open network</option></select>
              </label>
              <label class="tool-label qrg-password-field" data-password-field>Password
                <span class="qrg-password-control"><input class="tool-control" data-field="password" type="password" autocomplete="new-password"><button class="tool-button" type="button" data-reveal-password aria-pressed="false">Show</button></span>
              </label>
              <label class="qrg-checkbox-label"><input type="checkbox" data-field="hidden-network"> This network is hidden</label>
            </div>
            <div class="qrg-fields" data-fields="email" hidden>
              <label class="tool-label">To<input class="tool-control" data-field="email-to" type="email" autocomplete="email" placeholder="name@example.com"></label>
              <label class="tool-label">Subject<input class="tool-control" data-field="email-subject" type="text" placeholder="Optional"></label>
              <label class="tool-label">Message<textarea class="tool-control" data-field="email-body" rows="3" placeholder="Optional"></textarea></label>
            </div>
            <div class="qrg-fields" data-fields="phone" hidden>
              <label class="tool-label">Phone number<input class="tool-control" data-field="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+1 555 123 4567"></label>
            </div>
            <div class="qrg-fields" data-fields="sms" hidden>
              <label class="tool-label">Phone number<input class="tool-control" data-field="sms-phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+1 555 123 4567"></label>
              <label class="tool-label">Message<textarea class="tool-control" data-field="sms-body" rows="3" placeholder="Optional message"></textarea></label>
            </div>
            <div class="qrg-fields qrg-contact-fields" data-fields="contact" hidden>
              <label class="tool-label">First name<input class="tool-control" data-field="first-name" autocomplete="given-name"></label>
              <label class="tool-label">Last name<input class="tool-control" data-field="last-name" autocomplete="family-name"></label>
              <label class="tool-label">Organization<input class="tool-control" data-field="organization" autocomplete="organization" placeholder="Optional"></label>
              <label class="tool-label">Phone<input class="tool-control" data-field="contact-phone" type="tel" autocomplete="tel" placeholder="Optional"></label>
              <label class="tool-label">Email<input class="tool-control" data-field="contact-email" type="email" autocomplete="email" placeholder="Optional"></label>
              <label class="tool-label">Website<input class="tool-control" data-field="website" type="url" inputmode="url" placeholder="Optional"></label>
            </div>
            <div class="qrg-fields qrg-location-fields" data-fields="location" hidden>
              <label class="tool-label">Latitude<input class="tool-control" data-field="latitude" type="number" min="-90" max="90" step="any" inputmode="decimal" placeholder="37.7749"></label>
              <label class="tool-label">Longitude<input class="tool-control" data-field="longitude" type="number" min="-180" max="180" step="any" inputmode="decimal" placeholder="-122.4194"></label>
              <p class="tool-workspace-note">Enter coordinates from −90 to 90 latitude and −180 to 180 longitude.</p>
            </div>
            <div class="qrg-input-meta"><span class="tool-workspace-note" id="qrg-help">Shorter content is easier to scan.</span><span class="tool-workspace-note" data-count>0 characters</span></div>
            <section class="qrg-logo-settings" aria-labelledby="qrg-logo-label">
              <div class="qrg-logo-row">
                <img class="qrg-logo-thumbnail" data-logo-thumbnail alt="" hidden>
                <div class="qrg-logo-copy">
                  <h3 id="qrg-logo-label">Center logo</h3>
                  <p class="tool-workspace-note" id="qrg-logo-info" data-logo-info role="status">PNG, JPEG, WebP, or SVG</p>
                </div>
                <div class="qrg-logo-actions">
                  <input type="file" data-logo accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden>
                  <button class="tool-button" type="button" data-pick-logo aria-describedby="qrg-logo-info">Add logo</button>
                  <button class="tool-text-button" type="button" data-remove-logo hidden>Remove logo</button>
                </div>
              </div>
              <p class="tool-error" data-logo-error role="alert" hidden></p>
            </section>
            <details class="tool-details qrg-advanced">
              <summary>Advanced settings</summary>
              <label class="tool-label qrg-correction-label">Error correction
                <select class="tool-control" data-correction aria-describedby="qrg-correction-note">
                  <option value="M" selected>Medium · recommended</option>
                  <option value="L">Low · smallest code</option>
                  <option value="Q">Quartile · extra recovery</option>
                  <option value="H">High · most recovery</option>
                </select>
              </label>
              <p class="tool-workspace-note qrg-correction-note" id="qrg-correction-note" data-correction-note></p>
            </details>
            <p class="tool-error qrg-error" data-error role="alert" hidden></p>
          </section>
          <section class="tool-pane" aria-labelledby="qrg-preview-title">
            <div class="qrg-preview-heading">
              <h2 class="tool-pane-title" id="qrg-preview-title">Preview</h2>
              <span class="tool-workspace-note" data-version hidden></span>
            </div>
            <div class="qrg-preview-surface">
              <div class="qrg-preview-stage">
                <canvas data-canvas width="0" height="0" aria-label="Generated QR code" hidden></canvas>
                <div class="qrg-empty" data-empty>
                  <span class="qr-grid-icon" aria-hidden="true">⌗</span>
                  <span class="tool-workspace-note" data-empty-hint>Enter a link or text to get started.</span>
                  <button type="button" class="tool-text-button" data-example>Try a sample link</button>
                </div>
              </div>
              <div class="qr-result-actions" data-download-actions hidden>
                <button type="button" class="tool-button" data-download-png disabled>Download PNG</button>
                <button type="button" class="tool-button" data-download-svg disabled>Download SVG</button>
              </div>
            </div>
            <p class="tool-status qr-status" data-status role="status" hidden></p>
          </section>
        </div>
        <div class="tool-footer tool-workspace-note">Your QR content and logo stay on this device.</div>
      </section>`,
    mount(container) {
      const root = container.querySelector('.qrg-tool');
      const type = root.querySelector('[data-type]');
      const correction = root.querySelector('[data-correction]');
      const correctionNote = root.querySelector('[data-correction-note]');
      const logoInput = root.querySelector('[data-logo]');
      const pickLogoButton = root.querySelector('[data-pick-logo]');
      const removeLogoButton = root.querySelector('[data-remove-logo]');
      const logoThumbnail = root.querySelector('[data-logo-thumbnail]');
      const logoInfo = root.querySelector('[data-logo-info]');
      const logoError = root.querySelector('[data-logo-error]');
      const count = root.querySelector('[data-count]');
      const error = root.querySelector('[data-error]');
      const status = root.querySelector('[data-status]');
      const canvas = root.querySelector('[data-canvas]');
      const context = canvas.getContext('2d', { alpha: false });
      const empty = root.querySelector('[data-empty]');
      const emptyHint = root.querySelector('[data-empty-hint]');
      const exampleButton = root.querySelector('[data-example]');
      const version = root.querySelector('[data-version]');
      const downloadActions = root.querySelector('[data-download-actions]');
      const pngButton = root.querySelector('[data-download-png]');
      const svgButton = root.querySelector('[data-download-svg]');
      let preferredCorrection = correction.value;
      let logo = null;
      let logoLoading = false;
      let logoRequest = 0;
      let latestCode = null;
      let renderTimer = 0;

      const field = name => root.querySelector(`[data-field="${name}"]`);
      const fieldValue = name => field(name)?.value || '';
      function escapeWifi(value) {
        return value.replace(/[\\;,:\"]/g, character => `\\${character}`);
      }
      function escapeVCard(value) {
        return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
      }
      function cleanPhone(value) {
        const trimmed = value.trim();
        if (!/^[+\d][\d\s().-]*$/.test(trimmed)) return '';
        const number = trimmed.replace(/[\s().-]/g, '');
        return number.replace(/(?!^)[+]/g, '');
      }
      function hasEnteredData() {
        const panel = root.querySelector(`[data-fields="${type.value}"]`);
        return [...panel.querySelectorAll('input, textarea')].some(input => input.type === 'checkbox' ? input.checked : input.value.trim() !== '');
      }
      function makePayload() {
        switch (type.value) {
          case 'text':
            return { value: fieldValue('text') };
          case 'wifi': {
            const ssid = fieldValue('ssid');
            const security = fieldValue('security');
            const password = fieldValue('password');
            if (!ssid.trim()) return { error: 'Enter the Wi-Fi network name.' };
            if (new TextEncoder().encode(ssid).length > 32) return { error: 'Wi-Fi names can be up to 32 bytes long.' };
            if (security !== 'nopass' && !password) return { error: 'Enter the Wi-Fi password, or choose Open network.' };
            if (security === 'WPA' && !((new TextEncoder().encode(password).length >= 8 && new TextEncoder().encode(password).length <= 63) || /^[0-9a-f]{64}$/i.test(password))) {
              return { error: 'WPA passwords need 8–63 bytes, or a 64-character hexadecimal key.' };
            }
            if (security === 'WEP' && !(/^[\x00-\x7f]{5}$|^[\x00-\x7f]{13}$|^[0-9a-f]{10}$|^[0-9a-f]{26}$/i.test(password))) {
              return { error: 'WEP passwords need 5 or 13 characters, or a 10- or 26-digit hexadecimal key.' };
            }
            const passwordPart = security === 'nopass' ? '' : `P:${escapeWifi(password)};`;
            const hidden = field('hidden-network').checked;
            return { value: `WIFI:T:${security};S:${escapeWifi(ssid)};${passwordPart}H:${hidden ? 'true' : 'false'};;` };
          }
          case 'email': {
            const recipient = field('email-to');
            if (!recipient.value.trim()) return { error: 'Enter the recipient email address.' };
            if (!recipient.checkValidity()) return { error: 'Enter a valid email address.' };
            const params = [];
            if (fieldValue('email-subject')) params.push(`subject=${encodeURIComponent(fieldValue('email-subject'))}`);
            if (fieldValue('email-body')) params.push(`body=${encodeURIComponent(fieldValue('email-body'))}`);
            const query = params.join('&');
            return { value: `mailto:${recipient.value.trim()}${query ? `?${query}` : ''}` };
          }
          case 'phone': {
            const phone = cleanPhone(fieldValue('phone'));
            return phone ? { value: `tel:${phone}` } : { error: 'Enter a phone number using digits and common separators.' };
          }
          case 'sms': {
            const phone = cleanPhone(fieldValue('sms-phone'));
            if (!phone) return { error: 'Enter a phone number using digits and common separators.' };
            const message = fieldValue('sms-body');
            return { value: `sms:${phone}${message ? `?body=${encodeURIComponent(message)}` : ''}` };
          }
          case 'contact': {
            const first = fieldValue('first-name').trim();
            const last = fieldValue('last-name').trim();
            const organization = fieldValue('organization').trim();
            const email = field('contact-email');
            const website = field('website');
            if (!first && !last && !organization) return { error: 'Add a name or organization for this contact.' };
            if (email.value.trim() && !email.checkValidity()) return { error: 'Enter a valid contact email address.' };
            if (website.value.trim() && !website.checkValidity()) return { error: 'Enter a complete website address, such as https://example.com.' };
            const fullName = [first, last].filter(Boolean).join(' ');
            const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeVCard(last)};${escapeVCard(first)};;;`, `FN:${escapeVCard(fullName || organization)}`];
            if (organization) lines.push(`ORG:${escapeVCard(organization)}`);
            const rawPhone = fieldValue('contact-phone');
            const phone = cleanPhone(rawPhone);
            if (rawPhone.trim() && !phone) return { error: 'Enter the contact phone using digits and common separators.' };
            if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
            if (email.value.trim()) lines.push(`EMAIL:${email.value.trim()}`);
            if (website.value.trim()) lines.push(`URL:${website.value.trim()}`);
            lines.push('END:VCARD');
            return { value: lines.join('\r\n') };
          }
          case 'location': {
            const latitude = fieldValue('latitude');
            const longitude = fieldValue('longitude');
            if (!latitude || !longitude) return { error: 'Enter both latitude and longitude.' };
            const lat = Number(latitude), lon = Number(longitude);
            if (!Number.isFinite(lat) || lat < -90 || lat > 90) return { error: 'Latitude must be between −90 and 90.' };
            if (!Number.isFinite(lon) || lon < -180 || lon > 180) return { error: 'Longitude must be between −180 and 180.' };
            return { value: `geo:${lat},${lon}` };
          }
          default:
            return { value: '' };
        }
      }

      function updateFields() {
        root.querySelectorAll('[data-fields]').forEach(panel => { panel.hidden = panel.dataset.fields !== type.value; });
        const openNetwork = field('security').value === 'nopass';
        root.querySelector('[data-password-field]').hidden = openNetwork;
        const hints = {
          text: 'Enter a link or text to get started.',
          wifi: 'Add a network name and its security details.',
          email: 'Add a recipient to create an email QR code.',
          phone: 'Add a phone number to create a call QR code.',
          sms: 'Add a phone number to create a message QR code.',
          contact: 'Add a name or organization to create a contact card.',
          location: 'Add coordinates to create a map location.'
        };
        emptyHint.textContent = hints[type.value];
        exampleButton.hidden = type.value !== 'text';
      }

      function clearPreview(message) {
        latestCode = null;
        canvas.hidden = true;
        empty.hidden = false;
        pngButton.disabled = true;
        svgButton.disabled = true;
        downloadActions.hidden = true;
        version.hidden = true;
        error.textContent = message || '';
        error.hidden = !message;
        canvas.width = 0;
        canvas.height = 0;
      }

      function update() {
        correction.disabled = Boolean(logo);
        correction.value = logo ? 'H' : preferredCorrection;
        correctionNote.textContent = logo
          ? 'High correction is required while a logo is attached.'
          : 'Higher correction helps damaged codes scan but can make them denser.';
        status.textContent = '';
        status.hidden = true;
        const { value = '', error: payloadError } = makePayload();
        const characters = Array.from(value).length;
        count.textContent = `${characters.toLocaleString()} ${characters === 1 ? 'character' : 'characters'}`;
        error.hidden = true;
        error.textContent = '';

        if (!value.trim()) {
          clearPreview(payloadError && hasEnteredData() ? payloadError : '');
          return;
        }

        let code;
        try {
          code = logo
            ? qrcodegen.QrCode.encodeSegments(qrcodegen.QrSegment.makeSegments(value), ECC_LEVELS.H, 2)
            : qrcodegen.QrCode.encodeText(value, ECC_LEVELS[correction.value]);
        } catch {
          clearPreview(logo
            ? 'That content is too long for a QR code with a logo. Shorten it or remove the logo.'
            : 'That content is too long for one QR code. Shorten it or choose a lower correction level.');
          return;
        }

        latestCode = code;
        const fullSize = code.size + QUIET_ZONE * 2;
        const scale = Math.max(4, Math.min(PIXELS_PER_MODULE, Math.floor(1200 / fullSize)));
        canvas.width = fullSize * scale;
        canvas.height = fullSize * scale;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = '#000000';
        for (let y = 0; y < code.size; y++) {
          for (let x = 0; x < code.size; x++) {
            if (code.getModule(x, y)) {
              context.fillRect((x + QUIET_ZONE) * scale, (y + QUIET_ZONE) * scale, scale, scale);
            }
          }
        }
        if (logo) {
          const { start, size, x, y, width, height } = getLogoPlacement(code, logo.image);
          context.fillStyle = '#ffffff';
          context.fillRect(start * scale, start * scale, size * scale, size * scale);
          context.drawImage(logo.image, x * scale, y * scale, width * scale, height * scale);
        }
        canvas.hidden = false;
        empty.hidden = true;
        downloadActions.hidden = false;
        pngButton.disabled = logoLoading;
        svgButton.disabled = logoLoading;
        version.textContent = `Version ${code.version} · ${code.size} × ${code.size} modules`;
        version.hidden = false;
      }

      function queueUpdate() {
        clearTimeout(renderTimer);
        latestCode = null;
        pngButton.disabled = true;
        svgButton.disabled = true;
        renderTimer = setTimeout(update, 100);
      }

      function handleTypeChange() {
        updateFields();
        update();
      }

      async function updateLogo() {
        const file = logoInput.files[0];
        if (!file) return;
        logoInput.value = '';
        const request = ++logoRequest;
        logoLoading = true;
        logoError.hidden = true;
        logoInfo.textContent = 'Loading image…';
        logoInfo.removeAttribute('title');
        pngButton.disabled = true;
        svgButton.disabled = true;

        try {
          const loadedLogo = await loadLogo(file);
          if (request !== logoRequest) return;
          logo = loadedLogo;
          logoThumbnail.src = logo.dataUrl;
          logoThumbnail.hidden = false;
          pickLogoButton.textContent = 'Replace logo';
          removeLogoButton.hidden = false;
        } catch {
          if (request !== logoRequest) return;
          logoError.textContent = 'Could not open that image. Try another file.';
          logoError.hidden = false;
        }
        logoLoading = false;
        logoInfo.textContent = logo ? logo.name : 'PNG, JPEG, WebP, or SVG';
        if (logo) logoInfo.title = logo.name;
        update();
      }

      function buildSvg(code) {
        const size = code.size + QUIET_ZONE * 2;
        const paths = [];
        for (let y = 0; y < code.size; y++) {
          let x = 0;
          while (x < code.size) {
            if (!code.getModule(x, y)) { x++; continue; }
            const start = x;
            while (x < code.size && code.getModule(x, y)) x++;
            paths.push(`M${start + QUIET_ZONE} ${y + QUIET_ZONE}h${x - start}v1h-${x - start}z`);
          }
        }
        let overlay = '';
        if (logo) {
          const { start, size: backing, x, y, width, height } = getLogoPlacement(code, logo.image);
          overlay = `<rect x="${start}" y="${start}" width="${backing}" height="${backing}" fill="#fff"/><image href="${logo.dataUrl}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${paths.join('')}" fill="#000"/>${overlay}</svg>`;
      }

      root.querySelectorAll('[data-field]').forEach(input => {
        input.addEventListener('input', queueUpdate);
        input.addEventListener('change', queueUpdate);
      });
      type.addEventListener('change', handleTypeChange);
      correction.addEventListener('change', () => {
        preferredCorrection = correction.value;
        update();
      });
      pickLogoButton.addEventListener('click', () => logoInput.click());
      logoInput.addEventListener('change', updateLogo);
      removeLogoButton.addEventListener('click', () => {
        logoRequest++;
        logo = null;
        logoLoading = false;
        logoThumbnail.hidden = true;
        logoThumbnail.removeAttribute('src');
        logoInfo.textContent = 'PNG, JPEG, WebP, or SVG';
        logoInfo.removeAttribute('title');
        logoError.hidden = true;
        pickLogoButton.textContent = 'Add logo';
        pickLogoButton.focus();
        removeLogoButton.hidden = true;
        update();
      });
      pngButton.addEventListener('click', () => {
        if (!latestCode) return;
        canvas.toBlob(blob => {
          if (blob) window.downloadToolBlob(blob, 'qr-code.png');
          else {
            status.textContent = 'Could not create the PNG. Try downloading the SVG instead.';
            status.hidden = false;
          }
        }, 'image/png');
      });
      svgButton.addEventListener('click', () => {
        if (latestCode) window.downloadToolBlob(new Blob([buildSvg(latestCode)], { type: 'image/svg+xml;charset=utf-8' }), 'qr-code.svg');
      });
      exampleButton.addEventListener('click', () => {
        field('text').value = 'https://example.com';
        field('text').focus();
        update();
      });
      field('security').addEventListener('change', updateFields);
      root.querySelector('[data-reveal-password]').addEventListener('click', event => {
        const button = event.currentTarget;
        const password = field('password');
        const visible = password.type === 'password';
        password.type = visible ? 'text' : 'password';
        button.textContent = visible ? 'Hide' : 'Show';
        button.setAttribute('aria-pressed', String(visible));
      });
      updateFields();
      update();

      return () => {
        clearTimeout(renderTimer);
        logoRequest++;
      };
    }
  });
})();
