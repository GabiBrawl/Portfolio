(function () {
  'use strict';

  const STORAGE_KEY = 'portfolio-totp-pins';
  const state = { label: '', secret: '', algorithm: 'SHA-1', digits: '6', period: '30', sharedHash: null };
  const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

  window.portfolioTools.set('totp', {
    title: 'TOTP Code Generator',
    pageClass: 'compact-tool-page',
    description: 'Generate time-based one-time passcodes locally from a Base32 secret or otpauth URI.',
    getShareState: () => ({ algorithm: state.algorithm, digits: state.digits, period: state.period }),
    render: () => `
      <section class="tool-workspace totp-tool">
        <div class="tool-toolbar">
          <div class="totp-actions" role="group" aria-label="Manage authenticators">
            <button class="tool-button" type="button" data-import-file>Import file</button>
            <input data-file type="file" accept="application/json,.json" hidden>
            <button class="tool-button" type="button" data-export hidden>Export</button>
            <button class="tool-button" type="button" data-clear hidden>Clear all</button>
          </div>
        </div>
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="totp-setup-title">
            <h2 class="tool-pane-title" id="totp-setup-title">Setup</h2>
            <form class="tool-form totp-form" novalidate>
              <label>Account<input name="label" type="text" maxlength="64" autocomplete="off" placeholder="e.g. GitHub"></label>
              <div class="totp-secret-control">
                <label for="totp-secret">Base32 secret</label>
                <div class="totp-secret-input">
                  <span class="totp-secret-field">
                    <input id="totp-secret" name="secret" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Paste setup key" aria-describedby="totp-error">
                    <span class="totp-secret-mask" data-secret-mask aria-hidden="true"></span>
                  </span>
                  <button class="tool-button" type="button" data-toggle-secret aria-label="Show secret">Show</button>
                </div>
              </div>
              <p class="tool-error" id="totp-error" data-error role="alert" hidden></p>
              <details class="tool-details totp-options-details">
                <summary>Advanced settings</summary>
                <div class="totp-options">
                  <label>Algorithm<select name="algorithm"><option>SHA-1</option><option>SHA-256</option><option>SHA-512</option></select></label>
                  <label>Digits<select name="digits"><option value="6">6 digits</option><option value="8">8 digits</option></select></label>
                  <label>Period<select name="period"><option value="30">30 seconds</option><option value="60">60 seconds</option></select></label>
                </div>
              </details>
              <div class="totp-actions">
                <button class="tool-button tool-button-primary" type="submit">Add authenticator</button>
                <button class="tool-button" type="button" data-import-toggle aria-controls="totp-import-uri" aria-expanded="false">Import setup URI</button>
              </div>
              <div class="totp-import" id="totp-import-uri" data-import-panel hidden><label>Setup URI<input data-uri type="text" autocomplete="off" spellcheck="false" placeholder="otpauth://totp/…"></label><button class="tool-button" type="button" data-import>Import</button></div>
              <p class="tool-status totp-status" data-status role="status"></p>
            </form>
          </section>
          <section class="tool-pane" aria-labelledby="totp-dashboard-title">
            <h2 class="tool-pane-title" id="totp-dashboard-title">Authenticators <span data-count></span></h2>
            <div class="totp-results">
              <p class="totp-empty tool-workspace-note" data-empty>Add an authenticator to see its live code.</p>
              <div class="totp-pin-list" data-pins hidden></div>
            </div>
            <p class="tool-status totp-status" data-result-status role="status"></p>
            <p class="tool-error" data-file-error role="alert" hidden></p>
            <details class="totp-copy-fallback"><summary>Copy manually</summary><input class="tool-control" data-copy-fallback type="text" readonly aria-label="Code to copy"></details>
          </section>
        </div>
        <div class="tool-footer tool-workspace-note">
          <span>Authenticators are saved for this tab.</span>
          <span>Codes are generated on your device.</span>
        </div>
        <dialog class="totp-export-dialog" data-export-dialog aria-labelledby="totp-export-title"><form method="dialog"><h2 id="totp-export-title">Export authenticators?</h2><p>This export is unencrypted and contains your secret keys in plain text. Anyone with the file can generate your codes. Store it securely and delete it when you no longer need it.</p><div class="totp-dialog-actions"><button class="tool-button" value="cancel">Cancel</button><button class="tool-button totp-export-confirm" type="button" data-confirm-export>Export</button></div></form></dialog>
      </section>`,
    mount(container) {
      const params = window.readToolState();
      if (window.location.hash !== state.sharedHash) { ['algorithm', 'digits', 'period'].forEach(key => { if (params.has(key)) state[key] = params.get(key); }); state.sharedHash = window.location.hash; }
      let pins = [];
      try { const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]'); if (Array.isArray(stored)) pins = stored.filter(pin => pin && typeof pin.secret === 'string' && typeof pin.label === 'string'); } catch { pins = []; }
      const root = container.querySelector('.totp-tool'), form = root.querySelector('.totp-form');
      const { label, secret, algorithm, digits, period } = form.elements;
      const secretMask = root.querySelector('[data-secret-mask]'), list = root.querySelector('[data-pins]'), empty = root.querySelector('[data-empty]');
      const status = root.querySelector('[data-status]'), error = root.querySelector('[data-error]'), fallback = root.querySelector('[data-copy-fallback]');
      const resultStatus = root.querySelector('[data-result-status]');
      const fileError = root.querySelector('[data-file-error]');
      const copyDetails = fallback.closest('details');
      const importToggle = root.querySelector('[data-import-toggle]');
      const importPanel = root.querySelector('[data-import-panel]');
      const addButton = root.querySelector('[type="submit"]');
      let timer = 0, clockSyncTimer = 0, clockRequest = 0;
      let syncedClock = null;
      let clockController;
      let disposed = false;
      algorithm.value = state.algorithm; digits.value = state.digits; period.value = state.period;
      const save = (feedback = resultStatus) => { try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pins.map(({ label, secret, algorithm, digits, period }) => ({ label, secret, algorithm, digits, period })))); } catch { feedback.textContent = 'Could not save to this tab. Check browser storage settings.'; } };
      const updateMask = () => { secretMask.textContent = secret.type === 'password' ? '•'.repeat(secret.value.length) : ''; };
      const currentTime = () => syncedClock ? syncedClock.unixMs + (performance.now() - syncedClock.performanceMs) : Date.now();
      const remain = seconds => seconds - Math.floor(currentTime() / 1000) % seconds;
      async function syncClock() {
        const request = ++clockRequest;
        let responseRecorded = false;
        const controller = new AbortController();
        clockController = controller;
        const timeout = window.setTimeout(() => controller.abort(), 5000);
        const startedAt = performance.now();
        try {
          const response = await fetch('https://utctime.app/api/now', { cache: 'no-store', signal: controller.signal });
          const payload = await response.json();
          if (request !== clockRequest) return;
          window.recordUtcTimeApiResponse({ endpoint: 'https://utctime.app/api/now', receivedAt: new Date().toISOString(), status: response.status, payload });
          responseRecorded = true;
          if (!response.ok) throw new Error(`Time service returned ${response.status}.`);
          const serverTime = Number(payload.unix_ms ?? Number(payload.unix) * 1000);
          if (!Number.isFinite(serverTime) || serverTime < 1) throw new Error('Time service returned an invalid timestamp.');
          const receivedAt = performance.now();
          syncedClock = { unixMs: serverTime + (receivedAt - startedAt) / 2, performanceMs: receivedAt };
          await refresh();
        } catch {
          if (request === clockRequest) {
            syncedClock = null;
            if (!responseRecorded) window.recordUtcTimeApiResponse({ endpoint: 'https://utctime.app/api/now', receivedAt: new Date().toISOString(), status: 'FETCH_FAILED', error: 'Could not read the online time; using the device clock.' });
            await refresh();
          }
        } finally {
          clearTimeout(timeout);
          if (clockController === controller) clockController = null;
        }
      }
      const errorMessage = exception => ['DataError', 'OperationError'].includes(exception?.name)
        ? 'This key could not generate a code. Check that the Base32 secret is complete and correct.'
        : exception?.message || 'Could not add this authenticator. Check the details and try again.';
      function render() {
        list.innerHTML = pins.map((pin, index) => `<article class="totp-row" data-index="${index}" data-revealed="false">
          <div class="totp-row-name"><strong>${esc(pin.label)}</strong><span>${pin.algorithm} · ${pin.digits} digits</span></div>
          <div class="totp-row-display">
            <div class="totp-row-code" data-code aria-label="${esc(pin.label)} code is hidden">${'•'.repeat(Number(pin.digits))}</div>
            <div class="totp-row-timer"><span data-remaining></span><span class="totp-row-progress"><span data-progress></span></span></div>
          </div>
          <div class="totp-actions totp-row-actions"><button type="button" class="tool-button" data-reveal>Reveal</button><button type="button" class="tool-button" data-copy>Copy</button><button type="button" class="tool-button" data-remove>Remove</button></div>
        </article>`).join('');
        const hasPins = pins.length > 0;
        empty.hidden = hasPins;
        list.hidden = !hasPins;
        root.querySelector('[data-clear]').hidden = !hasPins;
        root.querySelector('[data-export]').hidden = !hasPins;
        root.querySelector('[data-count]').textContent = hasPins ? `(${pins.length})` : '';
        copyDetails.open = false;
        fallback.value = '';
      }
      async function refresh() {
        const now = currentTime();
        await Promise.all(pins.map(async (pin, index) => {
          const periodValue = Number(pin.period), counter = Math.floor(now / 1000 / periodValue);
          if (pin.counter !== counter) { const nextCode = await window.generateTOTP(pin.secret, pin, now); pin.code = nextCode; pin.counter = counter; }
          const row = list.querySelector(`[data-index="${index}"]`); if (!row) return;
          const seconds = remain(periodValue); row.querySelector('[data-remaining]').textContent = `New code in ${seconds}s`; row.querySelector('[data-progress]').style.width = `${seconds / periodValue * 100}%`;
          const code = row.querySelector('[data-code]');
          if (row.dataset.revealed === 'true' && code.dataset.counter !== String(counter)) {
            code.dataset.counter = String(counter);
            code.replaceChildren(...Array.from(pin.code, (digit, digitIndex) => { const span = document.createElement('span'); span.className = 'totp-digit'; span.style.setProperty('--digit-index', digitIndex); span.textContent = digit; return span; }));
            code.setAttribute('aria-label', `${pin.label} code ${pin.code}`);
          }
        }));
      }
      function reveal(row, show) {
        const pin = pins[Number(row.dataset.index)]; row.dataset.revealed = String(show);
        const code = row.querySelector('[data-code]'), button = row.querySelector('[data-reveal]');
        if (show) { code.textContent = pin.code || '••••••'; code.dataset.counter = String(pin.counter); code.setAttribute('aria-label', `${pin.label} code ${pin.code || ''}`); }
        else { code.textContent = '•'.repeat(Number(pin.digits)); code.dataset.counter = ''; code.setAttribute('aria-label', `${pin.label} code is hidden`); }
        button.textContent = show ? 'Hide' : 'Reveal';
      }
      form.addEventListener('submit', async event => {
        event.preventDefault(); error.hidden = true; status.textContent = '';
        try {
          const cleanSecret = window.normalizeSecret(secret.value); const config = window.validateSettings({ algorithm: algorithm.value, digits: digits.value, period: period.value });
          const cleanLabel = label.value.trim() || `Authenticator ${pins.length + 1}`;
          if (pins.some(pin => pin.secret === cleanSecret && pin.algorithm === algorithm.value && pin.digits === digits.value && pin.period === period.value)) throw new Error('That authenticator is already in your list.');
          const candidate = { label: cleanLabel, secret: cleanSecret, algorithm: config.algorithm, digits: String(config.digits), period: String(config.period), counter: null, code: '' };
          const now = currentTime(); candidate.code = await window.generateTOTP(candidate.secret, candidate, now); candidate.counter = Math.floor(now / 1000 / Number(candidate.period));
          if (disposed) return;
          pins.push(candidate); resultStatus.textContent = ''; save(status); render(); await refresh(); addButton.textContent = 'Added!'; addButton.classList.add('copied'); setTimeout(() => { if (addButton.isConnected) { addButton.textContent = 'Add authenticator'; addButton.classList.remove('copied'); } }, 2000); label.value = ''; secret.value = ''; updateMask();
          if (!disposed && !timer) timer = window.setInterval(refresh, 1000);
        } catch (exception) { secret.setAttribute('aria-invalid', 'true'); error.textContent = errorMessage(exception); error.hidden = false; secret.focus(); }
      });
      secret.addEventListener('input', () => { updateMask(); secret.removeAttribute('aria-invalid'); error.hidden = true; });
      root.querySelector('[data-toggle-secret]').addEventListener('click', event => { const show = secret.type === 'password'; secret.type = show ? 'text' : 'password'; event.currentTarget.textContent = show ? 'Hide' : 'Show'; event.currentTarget.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} secret`); updateMask(); });
      function showImportPanel(show) {
        importPanel.hidden = !show;
        importToggle.setAttribute('aria-expanded', String(show));
      }
      importToggle.addEventListener('click', () => showImportPanel(importPanel.hidden));
      root.querySelector('[data-import]').addEventListener('click', () => {
        try {
          const imported = window.parseOtpauth(root.querySelector('[data-uri]').value);
          secret.value = imported.secret;
          label.value = imported.issuer || imported.label;
          algorithm.value = imported.algorithm;
          digits.value = String(imported.digits);
          period.value = String(imported.period);
          state.algorithm = algorithm.value;
          updateMask();
          secret.removeAttribute('aria-invalid');
          error.hidden = true;
          showImportPanel(false);
          addButton.focus();
          status.textContent = 'Setup imported. Add authenticator to save it for this tab.';
        } catch (exception) { error.textContent = errorMessage(exception); error.hidden = false; }
      });
      list.addEventListener('click', event => {
        const row = event.target.closest('.totp-row');
        if (!row) return;
        const index = Number(row.dataset.index);
        if (event.target.closest('[data-reveal]')) reveal(row, row.dataset.revealed !== 'true');
        if (event.target.closest('[data-copy]')) {
          copyDetails.open = false;
          fallback.value = pins[index].code || '';
          window.copyToolText(fallback.value, resultStatus, fallback);
        }
        if (event.target.closest('[data-remove]')) {
          pins.splice(index, 1);
          resultStatus.textContent = '';
          save();
          render();
        }
      });
      root.querySelector('[data-clear]').addEventListener('click', () => { pins = []; save(); render(); resultStatus.textContent = 'Authenticators cleared.'; });
      const exportDialog = root.querySelector('[data-export-dialog]');
      root.querySelector('[data-export]').addEventListener('click', () => { if (pins.length) exportDialog.showModal(); });
      root.querySelector('[data-confirm-export]').addEventListener('click', () => {
        const payload = { format: 'portfolio-totp-export', version: 1, authenticators: pins.map(({ label, secret, algorithm, digits, period }) => ({ label, secret, algorithm, digits: Number(digits), period: Number(period) })) };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        window.downloadToolBlob(blob, `totp-authenticators-${new Date().toISOString().slice(0, 10)}.json`);
        exportDialog.close();
        resultStatus.textContent = 'Export downloaded.';
      });
      root.querySelector('[data-import-file]').addEventListener('click', () => root.querySelector('[data-file]').click());
      root.querySelector('[data-file]').addEventListener('change', async event => {
        const file = event.target.files[0]; event.target.value = ''; if (!file) return;
        fileError.hidden = true;
        resultStatus.textContent = '';
        try {
          if (file.size > 1024 * 1024) throw new Error('Choose an export file smaller than 1 MB.');
          const data = JSON.parse(await file.text());
          if (data?.format !== 'portfolio-totp-export' || data.version !== 1 || !Array.isArray(data.authenticators)) throw new Error('This file is not a supported TOTP export.');
          if (!data.authenticators.length || data.authenticators.length > 100) throw new Error('The export must contain between 1 and 100 authenticators.');
          const imported = data.authenticators.map((entry, index) => {
            const cleanSecret = window.normalizeSecret(entry.secret); const config = window.validateSettings(entry);
            if (typeof entry.label !== 'string') throw new Error(`Authenticator ${index + 1} has no valid label.`);
            return { label: entry.label.slice(0, 64) || `Authenticator ${index + 1}`, secret: cleanSecret, algorithm: config.algorithm, digits: String(config.digits), period: String(config.period), counter: null, code: '' };
          });
          const now = currentTime();
          await Promise.all(imported.map(async pin => { pin.code = await window.generateTOTP(pin.secret, pin, now); pin.counter = Math.floor(now / 1000 / Number(pin.period)); }));
          if (disposed) return;
          const unique = imported.filter(entry => !pins.some(pin => pin.secret === entry.secret && pin.algorithm === entry.algorithm && pin.digits === entry.digits && pin.period === entry.period));
          if (!unique.length) throw new Error('All authenticators in this file are already imported.');
          const seen = new Set(pins.map(pin => `${pin.secret}|${pin.algorithm}|${pin.digits}|${pin.period}`));
          const additions = unique.filter(pin => { const key = `${pin.secret}|${pin.algorithm}|${pin.digits}|${pin.period}`; if (seen.has(key)) return false; seen.add(key); return true; });
          if (!additions.length) throw new Error('All authenticators in this file are already imported.');
          pins.push(...additions); save(); render(); if (!timer) timer = window.setInterval(refresh, 1000); resultStatus.textContent = `Imported ${additions.length} authenticator${additions.length === 1 ? '' : 's'}.`;
        } catch (exception) { fileError.textContent = errorMessage(exception); fileError.hidden = false; }
      });
      async function restorePins() {
        if (!pins.length) return;
        const now = currentTime(), saved = pins;
        const results = await Promise.all(saved.map(async pin => {
          try {
            const secretValue = window.normalizeSecret(pin.secret), config = window.validateSettings(pin);
            const clean = { label: String(pin.label).slice(0, 64) || 'Authenticator', secret: secretValue, algorithm: config.algorithm, digits: String(config.digits), period: String(config.period), counter: null, code: '' };
            clean.code = await window.generateTOTP(clean.secret, clean, now); clean.counter = Math.floor(now / 1000 / Number(clean.period)); return clean;
          } catch { return null; }
        }));
        if (disposed) return;
        pins = results.filter(Boolean);
        if (pins.length !== saved.length) { save(); resultStatus.textContent = 'An invalid saved key was removed. Re-import it with the correct Base32 secret.'; }
        render(); if (pins.length && !timer) timer = window.setInterval(refresh, 1000);
      }
      render(); restorePins();
      syncClock();
      clockSyncTimer = window.setInterval(syncClock, 5 * 60 * 1000);
      return () => {
        disposed = true;
        clearInterval(timer);
        clearInterval(clockSyncTimer);
        clockRequest++;
        clockController?.abort();
        syncedClock = null;
      };
    }
  });
})();
