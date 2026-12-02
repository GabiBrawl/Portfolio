(function () {
  'use strict';

  const encodings = [['base64', 'Base64'], ['base64url', 'Base64URL'], ['hex', 'Hex'], ['binary', 'Binary'], ['morse', 'Morse']];
  const transformations = [['reverse', 'Reverse'], ['rot13', 'ROT13'], ['atbash', 'Atbash'], ['caesar', 'Caesar']];
  const ciphers = [['aes', 'AES-256-GCM'], ['tripledes', 'Triple DES (legacy)'], ['rabbit', 'Rabbit (legacy)'], ['rc4', 'RC4 (legacy)']];
  const formattedNames = { morse: 'Morse code', reverse: 'Reversed text', rot13: 'ROT13 text', atbash: 'Atbash text', caesar: 'Caesar text' };
  const options = choices => choices.map(([id, name]) => `<option value="${id}">${name}</option>`).join('');

  window.createTextTool = function ({ title, description, encryptionModule }) {
    const encrypting = Boolean(encryptionModule);
    const settingName = encrypting ? 'cipher' : 'format';
    let settings = {};

    function render() {
      return `
        <section class="tool-workspace data-tool">
          <div class="tool-toolbar">
            <label class="data-select">${encrypting ? 'Cipher' : 'Format'}
              <select class="tool-control" data-text-choice>${encrypting ? options(ciphers) : `
                <optgroup label="Encodings">${options(encodings)}</optgroup>
                <optgroup label="Text transformations">${options(transformations)}</optgroup>`}
              </select>
            </label>
            <div class="data-direction">
              <span class="data-flow" data-flow></span>
              <button class="tool-button" type="button" data-reverse>Switch direction</button>
            </div>
          </div>
          <form class="tool-grid" novalidate>
            <section class="tool-pane">
              <label class="tool-pane-title" for="data-source" data-input-label>Plain text</label>
              <textarea class="tool-control base64-editor" id="data-source" name="source" rows="7" spellcheck="false" autocapitalize="off" aria-describedby="data-error"></textarea>
              ${encrypting ? `
                <label class="tool-label data-parameter">Passphrase
                  <input type="password" class="tool-control" name="password" autocomplete="off" aria-describedby="data-error">
                </label>` : `
                <label class="tool-label data-parameter" data-shift-field hidden>Shift
                  <input type="number" step="1" class="tool-control" name="shift" value="3" aria-describedby="data-error">
                </label>`}
              <div class="base64-actions">
                ${encrypting ? '<button class="tool-button tool-button-primary" type="submit">Encrypt</button>' : ''}
                <button class="tool-text-button" type="button" data-clear>Clear</button>
              </div>
              <p class="tool-error base64-feedback" id="data-error" role="alert" hidden></p>
            </section>
            <section class="tool-pane">
              <label class="tool-pane-title" for="data-output" data-output-label>Result</label>
              <textarea class="tool-control base64-editor" id="data-output" name="output" rows="7" readonly spellcheck="false"></textarea>
              <div class="base64-actions">
                <button class="tool-button" type="button" data-copy disabled>Copy output</button>
              </div>
              <p class="tool-status base64-feedback" role="status"></p>
            </section>
          </form>
          <div class="tool-footer tool-workspace-note" data-mode-note></div>
        </section>`;
    }

    function mount(container) {
      const root = container.querySelector('.data-tool');
      const find = selector => root.querySelector(selector);
      const form = find('form');
      const { source, output, shift, password } = form.elements;
      const choice = find('[data-text-choice]');
      const submit = find('[type="submit"]');
      const copy = find('[data-copy]');
      const reverse = find('[data-reverse]');
      const status = find('[role="status"]');
      const error = find('[role="alert"]');
      const params = window.readToolState();
      let direction = (params.get('direction') ?? params.get('mode')) === 'decode' ? 'decode' : 'encode';
      let generation = 0;
      let conversionTimer;
      let transferredInput;
      let result;

      const sharedChoice = params.get(settingName);
      if ([...choice.options].some(option => option.value === sharedChoice)) choice.value = sharedChoice;
      if (shift && params.get('shift') && Number.isSafeInteger(Number(params.get('shift')))) shift.value = Number(params.get('shift'));

      function updateReverse() {
        const forward = direction === 'encode';
        if (encrypting) {
          reverse.textContent = result ? (forward ? 'Decrypt result' : 'Encrypt result')
            : (forward ? 'Switch to decrypt' : 'Switch to encrypt');
        } else {
          reverse.textContent = result ? 'Convert result back' : 'Switch direction';
        }
      }

      function resetOutput() {
        clearTimeout(conversionTimer);
        generation += 1;
        result = undefined;
        output.value = '';
        copy.disabled = true;
        if (submit) submit.disabled = false;
        error.hidden = true;
        source.removeAttribute('aria-invalid');
        shift?.removeAttribute('aria-invalid');
        password?.removeAttribute('aria-invalid');
        status.textContent = '';
        updateReverse();
      }

      function showResult(value) {
        result = value;
        output.value = value;
        copy.disabled = !value;
        updateReverse();
      }

      function showError(exception, field) {
        field?.setAttribute('aria-invalid', 'true');
        status.textContent = '';
        error.textContent = exception.message;
        error.hidden = false;
      }

      function refreshOutput() {
        settings = { direction, [settingName]: choice.value };
        if (shift && !shift.disabled && shift.value) settings.shift = shift.value;
        resetOutput();
        const input = transferredInput ?? source.value;
        if (encrypting || !input) return;
        conversionTimer = setTimeout(() => {
          try {
            showResult(window.transformToolText(input, choice.value, direction, shift.valueAsNumber));
          } catch (exception) {
            showError(exception, choice.value === 'caesar' ? shift : source);
          }
        }, 120);
      }

      function updateMode() {
        if (shift) {
          shift.disabled = choice.value !== 'caesar';
          find('[data-shift-field]').hidden = shift.disabled;
        }
        const forward = direction === 'encode';
        const formatted = encrypting ? 'Ciphertext' : formattedNames[choice.value] ?? choice.selectedOptions[0].textContent;
        const [from, to] = forward ? ['Plain text', formatted] : [formatted, 'Plain text'];
        find('[data-flow]').textContent = `${from} → ${to}`;
        find('[data-input-label]').textContent = `${from} input`;
        find('[data-output-label]').textContent = `${to} result`;
        source.placeholder = `Type or paste ${from === 'Plain text' ? 'text' : from}…`;
        output.placeholder = encrypting
          ? `Click ${forward ? 'Encrypt' : 'Decrypt'} to see the result.`
          : 'The result appears as you type.';
        if (submit) submit.textContent = forward ? 'Encrypt' : 'Decrypt';

        let note = 'Text stays on your device. Share links include tool settings only.';
        if (encrypting && choice.value === 'aes') note = 'Keep your passphrase to decrypt this tool’s ciphertext.';
        if (encrypting && choice.value !== 'aes') note = 'Legacy cipher for compatibility. Use AES-256-GCM for new encryption.';
        if (choice.value === 'morse') note = 'Morse output uses spaces between letters and / between words. Decoded text is uppercase.';
        find('[data-mode-note]').textContent = note;
        refreshOutput();
      }

      choice.addEventListener('change', updateMode);
      shift?.addEventListener('input', refreshOutput);
      password?.addEventListener('input', resetOutput);
      source.addEventListener('input', () => {
        transferredInput = undefined;
        refreshOutput();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!encrypting || submit.disabled) return;
        resetOutput();
        const job = generation;
        const input = transferredInput ?? source.value;
        const algorithm = choice.value;
        const passphrase = password.value;
        const operation = direction;
        submit.disabled = true;
        status.textContent = operation === 'encode' ? 'Encrypting…' : 'Decrypting…';
        try {
          const { cipherText } = await import(encryptionModule);
          if (job !== generation) return;
          const processed = await cipherText(input, algorithm, operation, passphrase);
          if (job !== generation) return;
          showResult(processed);
          status.textContent = processed ? 'Output ready.' : 'The result is empty.';
        } catch (exception) {
          if (job === generation) showError(exception, passphrase ? null : password);
        } finally {
          if (job === generation) submit.disabled = false;
        }
      });
      copy.addEventListener('click', () => window.copyToolText(result, status, output));
      reverse.addEventListener('click', () => {
        // Keep the original line endings when reusing output from a textarea.
        if (result) {
          transferredInput = result;
          source.value = result;
        }
        direction = direction === 'encode' ? 'decode' : 'encode';
        updateMode();
      });
      find('[data-clear]').addEventListener('click', () => {
        transferredInput = undefined;
        source.value = '';
        if (password) password.value = '';
        resetOutput();
        source.focus();
      });

      updateMode();
      return () => {
        clearTimeout(conversionTimer);
        generation += 1;
        if (password) password.value = '';
      };
    }

    return { title, description, pageClass: 'compact-tool-page', render, mount, getShareState: () => settings };
  };
})();
