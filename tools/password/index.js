(function () {
  'use strict';

  const { characterSets, bounds, generatePassword, generatePassphrase } = window.passwordGenerator;
  const labels = { lowercase: 'Lowercase', uppercase: 'Uppercase', digits: 'Numbers', symbols: 'Symbols' };

  window.portfolioTools.set('password', {
    title: 'Password & Passphrase Generator',
    pageClass: 'password-page',
    description: 'Generate random passwords or passphrases on your device and estimate their entropy.',
    getShareState: () => ({}),
    render: () => `
      <section class="tool-workspace password-tool">
        <form class="tool-form" novalidate>
          <fieldset class="password-modes">
            <legend class="sr-only">Generator mode</legend>
            <label><input class="sr-only" type="radio" name="mode" value="password" checked><span>Password</span></label>
            <label><input class="sr-only" type="radio" name="mode" value="passphrase"><span>Passphrase</span></label>
          </fieldset>
          <div class="password-result">
            <div class="password-result-heading">
              <label for="password-value" data-result-label>Generated password</label>
              <div class="password-entropy" data-entropy-group hidden>
                <span>Estimated entropy</span>
                <strong data-entropy aria-live="polite"></strong>
              </div>
            </div>
            <textarea id="password-value" class="tool-control" data-value rows="2" readonly spellcheck="false" autocomplete="off"></textarea>
            <p class="tool-error" data-error role="alert" hidden></p>
            <div class="password-result-actions">
              <button class="tool-button tool-button-primary" type="button" data-copy disabled>Copy</button>
              <button class="tool-button" type="submit">Regenerate</button>
              <p class="tool-status" data-status role="status"></p>
            </div>
            <details class="password-entropy-details" data-entropy-details hidden>
              <summary>How entropy is calculated</summary>
              <p data-calculation></p>
            </details>
          </div>
          <div class="password-settings">
            <div class="password-count">
              <label for="password-count" data-count-label>Characters</label>
              <div class="tool-number-stepper">
                <button class="tool-button" type="button" data-step="-1" aria-label="Decrease length">−</button>
                <input id="password-count" name="count" type="number" step="1" required aria-describedby="password-count-range">
                <button class="tool-button" type="button" data-step="1" aria-label="Increase length">+</button>
              </div>
              <small id="password-count-range"></small>
            </div>
            <label data-separator hidden>Word separator
              <select name="separator"><option value="-">Hyphen</option><option value=" ">Space</option><option value=".">Period</option><option value="_">Underscore</option></select>
            </label>
            <fieldset data-character-sets>
              <legend>Allowed characters</legend>
              <div class="password-sets">
                ${Object.entries(labels).map(([key, label]) => `<label><input type="checkbox" name="${key}" checked> ${label}</label>`).join('')}
              </div>
            </fieldset>
          </div>
        </form>
        <p class="password-privacy">Generated on this device. Share links only open the tool.</p>
      </section>`,
    mount(container) {
      const root = container.querySelector('.password-tool');
      const form = root.querySelector('form');
      const { mode, count, separator } = form.elements;
      const value = root.querySelector('[data-value]');
      const status = root.querySelector('[data-status]');
      const copy = root.querySelector('[data-copy]');
      const entropy = root.querySelector('[data-entropy]');
      const entropyGroup = root.querySelector('[data-entropy-group]');
      const entropyDetails = root.querySelector('[data-entropy-details]');
      const steps = [...root.querySelectorAll('[data-step]')];
      const error = root.querySelector('[data-error]');
      const lengths = { password: '20', passphrase: '3' };

      function generate() {
        status.textContent = '';
        error.hidden = true;
        const size = count.valueAsNumber;
        count.setAttribute('aria-invalid', String(!count.validity.valid));
        steps[0].disabled = count.validity.valid && size <= Number(count.min);
        steps[1].disabled = count.validity.valid && size >= Number(count.max);
        try {
          const isPhrase = mode.value === 'passphrase';
          const generated = isPhrase
            ? generatePassphrase(size, separator.value, window.passwordGeneratorWords)
            : generatePassword(size, Object.keys(characterSets).filter(key => form.elements[key].checked));
          value.value = generated.value;
          const bits = `${generated.bits.toFixed(1)} bits`;
          if (entropy.textContent !== bits) entropy.textContent = bits;
          const poolSize = generated.poolSize.toLocaleString();
          root.querySelector('[data-calculation]').textContent =
            isPhrase
              ? `${size} independent word and digit pairs. Each pair has ${poolSize} word choices from the EFF list and 10 digit choices.`
              : `${size} independent picks from ${poolSize} allowed characters. Each pick contributes log₂(${poolSize}) bits.`;
          copy.disabled = entropyGroup.hidden = entropyDetails.hidden = false;
        } catch (exception) {
          value.value = '';
          copy.disabled = entropyGroup.hidden = entropyDetails.hidden = true;
          error.textContent = exception.message;
          error.hidden = false;
        }
      }

      function updateMode() {
        const isPhrase = mode.value === 'passphrase';
        [count.min, count.max] = bounds[mode.value];
        count.value = lengths[mode.value];
        root.querySelector('[data-count-label]').textContent = isPhrase ? 'Words' : 'Characters';
        root.querySelector('[data-character-sets]').hidden = isPhrase;
        root.querySelector('[data-separator]').hidden = !isPhrase;
        root.querySelector('[data-result-label]').textContent = isPhrase ? 'Generated passphrase' : 'Generated password';
        root.querySelector('#password-count-range').textContent = `${count.min}–${count.max} ${isPhrase ? 'words' : 'characters'}`;
        generate();
      }

      form.addEventListener('submit', event => {
        event.preventDefault();
        generate();
      });
      form.addEventListener('change', event => {
        if (event.target.name === 'mode') {
          updateMode();
          return;
        }
        if (event.target === count && count.validity.valid) lengths[mode.value] = count.value;
        generate();
      });
      steps.forEach(button => button.addEventListener('click', () => {
        const size = count.validity.valid ? count.valueAsNumber : Number(lengths[mode.value]);
        count.value = Math.min(Number(count.max), Math.max(Number(count.min), size + Number(button.dataset.step)));
        lengths[mode.value] = count.value;
        generate();
      }));
      copy.addEventListener('click', () => {
        window.copyToolText(value.value, status, value);
      });
      updateMode();
    }
  });
})();
