(function () {
  'use strict';

  let mode = 'encode';

  window.portfolioTools.set('base64', {
    title: 'Base64 Encoder / Decoder',
    description: 'Convert UTF-8 text to Base64 and decode standard or URL-safe Base64.',
    getShareState: () => ({ mode }),
    render: () => `
      <section class="tool-workspace base64-tool">
        <form>
          <div class="tool-filters" role="group" aria-label="Conversion direction">
            <button class="tool-button" type="button" data-mode="encode" aria-pressed="true">Encode</button>
            <button class="tool-button" type="button" data-mode="decode" aria-pressed="false">Decode</button>
          </div>
          <div class="base64-fields">
            <label class="tool-label"><span data-input-label>UTF-8 text</span><textarea class="tool-control" name="source" rows="7" spellcheck="false" autocapitalize="off"></textarea></label>
            <label class="tool-label"><span data-output-label>Base64 output</span><textarea class="tool-control" name="output" rows="7" readonly spellcheck="false"></textarea></label>
          </div>
          <div class="base64-actions">
            <button class="tool-button tool-button-primary" type="submit">Encode</button>
            <button class="tool-button" type="button" data-copy disabled>Copy output</button>
            <button class="tool-button" type="button" data-reverse disabled>Use output as input</button>
            <button class="tool-text-button" type="button" data-clear>Clear</button>
          </div>
        </form>
        <p class="tool-error" role="alert" hidden></p>
        <p class="tool-status" role="status"></p>
        <p class="tool-note">Conversion runs on your device. Share links include only the selected mode.</p>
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
