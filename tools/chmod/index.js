(function () {
  'use strict';

  const { parseMode, formatMode } = window.cronChmodCalculator;
  const permissionNames = ['Read', 'Write', 'Execute'];
  let shareState = {};

  const checkbox = (bit, label) => `<label class="system-bit"><input type="checkbox" data-system-bit="${bit}"> ${label}</label>`;

  function render() {
    return `
      <section class="tool-workspace system-tool">
        <div class="tool-grid">
          <section class="tool-pane">
            <h2 class="tool-pane-title">Permission mode</h2>
            <div class="system-mode-fields">
              <label class="tool-label">Octal
                <input class="tool-control system-code" data-system-octal type="text" inputmode="numeric" autocomplete="off" maxlength="4" aria-describedby="system-mode-error">
              </label>
              <label class="tool-label">Symbolic
                <input class="tool-control system-code" data-system-symbolic type="text" autocomplete="off" spellcheck="false" maxlength="10" aria-describedby="system-mode-error">
              </label>
            </div>
            <p class="tool-error" id="system-mode-error" role="status" hidden></p>
            <div class="system-copy">
              <button type="button" class="tool-button" data-copy-mode>Copy octal</button>
              <span class="tool-workspace-note" data-mode-copy-status role="status"></span>
            </div>
          </section>
          <section class="tool-pane">
            <h2 class="tool-pane-title">Permission bits</h2>
            <div class="system-permissions">
              ${['Owner', 'Group', 'Others'].map((label, index) => `
                <fieldset><legend>${label}</legend>
                  ${permissionNames.map((name, column) => checkbox(1 << (8 - index * 3 - column), name)).join('')}
                </fieldset>`).join('')}
              <fieldset><legend>Special</legend>
                ${checkbox(0o4000, 'Setuid')}${checkbox(0o2000, 'Setgid')}${checkbox(0o1000, 'Sticky')}
              </fieldset>
            </div>
          </section>
        </div>
      </section>`;
  }

  function mount(container) {
    const root = container.querySelector('.system-tool');
    const find = attr => root.querySelector(`[data-${attr}]`);
    const octal = find('system-octal');
    const symbolic = find('system-symbolic');
    const bits = [...root.querySelectorAll('[data-system-bit]')];
    const modeError = root.querySelector('#system-mode-error');
    const copyMode = find('copy-mode');
    const modeCopyStatus = find('mode-copy-status');
    const shared = window.readToolState().get('mode') ?? '';
    let mode = /^[0-7]{3,4}$/.test(shared) ? parseMode(shared) : 0o755;

    function updateMode(source, error = '') {
      const display = mode === null ? { octal: '', symbolic: '' } : formatMode(mode);
      if (source !== octal) octal.value = display.octal;
      if (source !== symbolic) symbolic.value = display.symbolic;
      for (const input of [octal, symbolic]) input.setAttribute('aria-invalid', String(Boolean(error) && input === source));
      bits.forEach(bit => { bit.checked = Boolean(mode & Number(bit.dataset.systemBit)); });
      modeError.hidden = !error;
      modeError.textContent = error;
      copyMode.disabled = mode === null;
      modeCopyStatus.textContent = '';
      shareState = mode === null ? {} : { mode: display.octal };
    }

    copyMode.addEventListener('click', () => window.copyToolText(formatMode(mode).octal, modeCopyStatus, octal));
    for (const input of [octal, symbolic]) {
      input.addEventListener('input', () => {
        try {
          if (input === octal && !/^[0-7]{3,4}$/.test(input.value.trim())) throw new Error('Enter 3 or 4 digits from 0 to 7.');
          if (input === symbolic && /^[0-7]+$/.test(input.value.trim())) throw new Error('Enter symbolic permissions such as rwxr-xr-x.');
          mode = parseMode(input.value);
          updateMode(input);
        } catch (error) {
          mode = null;
          updateMode(input, error.message);
        }
      });
    }
    bits.forEach(bit => bit.addEventListener('change', () => {
      const flag = Number(bit.dataset.systemBit);
      const current = mode ?? 0;
      mode = bit.checked ? current | flag : current & ~flag;
      updateMode();
    }));

    updateMode();
  }

  window.portfolioTools.set('chmod', {
    title: 'Chmod Permissions Calculator',
    description: 'Convert octal and symbolic Unix permission modes and toggle individual bits.',
    pageClass: 'compact-tool-page',
    render,
    mount,
    getShareState: () => shareState
  });
})();
