(function () {
  'use strict';

  let mode = 'encode';

  window.portfolioTools.set('base64', {
    title: 'Base64 Encoder / Decoder',
    pageClass: 'compact-tool-page',
    description: 'Convert UTF-8 text to Base64 and decode standard or URL-safe Base64.',
    getShareState: () => ({ mode }),
    render: () => `
      <section class="tool-workspace base64-tool">
        <div class="tool-toolbar">
          <div class="tool-button-group" role="group" aria-label="Conversion direction">
            <button class="tool-button" type="button" data-mode="encode" aria-pressed="true">Encode</button>
            <button class="tool-button" type="button" data-mode="decode" aria-pressed="false">Decode</button>
          </div>
        </div>
        <form class="tool-grid">
          <section class="tool-pane" aria-labelledby="base64-input-title">
            <h2 class="tool-pane-title" id="base64-input-title" data-input-label>UTF-8 text</h2>
            <textarea class="tool-control base64-editor" name="source" rows="7" spellcheck="false" autocapitalize="off" aria-labelledby="base64-input-title" aria-describedby="base64-error"></textarea>
            <div class="base64-actions">
              <button class="tool-button tool-button-primary" type="submit">Encode</button>
              <button class="tool-text-button" type="button" data-clear>Clear</button>
            </div>
            <p class="tool-error base64-feedback" id="base64-error" role="alert" hidden></p>
          </section>
          <section class="tool-pane" aria-labelledby="base64-output-title">
            <h2 class="tool-pane-title" id="base64-output-title" data-output-label>Base64 output</h2>
            <textarea class="tool-control base64-editor" name="output" rows="7" readonly spellcheck="false" aria-labelledby="base64-output-title"></textarea>
            <div class="base64-actions">
              <button class="tool-button" type="button" data-copy disabled>Copy output</button>
              <button class="tool-button" type="button" data-reverse disabled>Use output as input</button>
            </div>
            <p class="tool-status base64-feedback" role="status"></p>
          </section>
        </form>
        <div class="tool-footer tool-workspace-note">Conversion runs on your device. Share links include only the selected mode.</div>
      </section>`,
    mount(container) {
      const sharedMode = window.readToolState().get('mode');
      if (sharedMode === 'encode' || sharedMode === 'decode') mode = sharedMode;

      const root = container.querySelector('.base64-tool');
      const form = root.querySelector('form');
      const { source, output } = form.elements;
      const modeButtons = root.querySelectorAll('[data-mode]');
      const convert = form.querySelector('[type="submit"]');
      const copy = form.querySelector('[data-copy]');
      const reverse = form.querySelector('[data-reverse]');
      const status = root.querySelector('[role="status"]');
      const error = root.querySelector('[role="alert"]');
      let transferredInput = null;
      let result = '';

      function resetOutput() {
        result = '';
        output.value = '';
        copy.disabled = true;
        reverse.disabled = true;
        error.hidden = true;
        source.removeAttribute('aria-invalid');
        status.textContent = '';
      }

      function updateMode() {
        const encoding = mode === 'encode';
        modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
        root.querySelector('[data-input-label]').textContent = encoding ? 'UTF-8 text' : 'Base64 input';
        root.querySelector('[data-output-label]').textContent = encoding ? 'Base64 output' : 'Decoded text';
        convert.textContent = encoding ? 'Encode' : 'Decode';
        resetOutput();
      }

      modeButtons.forEach(button => button.addEventListener('click', () => {
        if (mode === button.dataset.mode) return;
        mode = button.dataset.mode;
        updateMode();
      }));
      source.addEventListener('input', () => {
        transferredInput = null;
        resetOutput();
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        resetOutput();
        try {
          result = window.base64Codec[mode](transferredInput ?? source.value);
          output.value = result;
          copy.disabled = !result;
          reverse.disabled = !result;
          status.textContent = result ? 'Conversion complete.' : 'The result is empty.';
        } catch (exception) {
          source.setAttribute('aria-invalid', 'true');
          error.textContent = exception.message;
          error.hidden = false;
        }
      });

      copy.addEventListener('click', () => window.copyToolText(result, status, output));
      reverse.addEventListener('click', () => {
        // Keep decoded line endings when moving output into a textarea.
        transferredInput = result;
        source.value = result;
        mode = mode === 'encode' ? 'decode' : 'encode';
        updateMode();
        source.focus();
      });
      form.querySelector('[data-clear]').addEventListener('click', () => {
        transferredInput = null;
        source.value = '';
        resetOutput();
        source.focus();
      });

      updateMode();
    }
  });
})();
