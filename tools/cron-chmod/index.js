(function () {
  'use strict';

  const { parseCron, nextRuns, parseMode, formatMode } = window.cronChmodCalculator;
  const presets = [
    ['Every 15 minutes', '*/15 * * * *'],
    ['Weekdays at 09:00', '0 9 * * MON-FRI'],
    ['Daily at midnight', '0 0 * * *']
  ];
  const utc = new Intl.DateTimeFormat(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC'
  });
  const permissionNames = ['Read', 'Write', 'Execute'];
  let shareState = {};

  const checkbox = (bit, label) => `<label class="system-bit"><input type="checkbox" data-system-bit="${bit}"> ${label}</label>`;

  function render() {
    return `
      <section class="tool-workspace system-tool">
        <div class="tool-toolbar">
          <div class="tool-button-group" role="group" aria-label="Calculator">
            <button type="button" class="tool-button" data-system-tab="cron" aria-pressed="true">Cron</button>
            <button type="button" class="tool-button" data-system-tab="chmod" aria-pressed="false">Chmod</button>
          </div>
        </div>
        <div class="tool-grid" data-system-panel="cron">
          <section class="tool-pane">
            <h2 class="tool-pane-title">Cron expression</h2>
            <label class="tool-label">
              <span class="sr-only">Cron expression</span>
              <input class="tool-control system-code" data-system-cron type="text" autocomplete="off" spellcheck="false" maxlength="160" aria-describedby="system-cron-fields system-cron-error">
            </label>
            <p class="tool-workspace-note" id="system-cron-fields">Minute · Hour · Day of month · Month · Day of week</p>
            <div class="tool-presets">${presets.map(([label, expression]) =>
              `<button type="button" class="tool-button" data-cron-preset="${expression}">${label}</button>`
            ).join('')}</div>
            <p class="tool-error" id="system-cron-error" data-cron-error role="status" hidden></p>
          </section>
          <section class="tool-pane">
            <h2 class="tool-pane-title">Next runs (UTC)</h2>
            <p class="tool-workspace-note" data-cron-normalized hidden></p>
            <ol class="system-runs" data-cron-runs aria-live="polite"></ol>
            <p class="tool-workspace-note" data-cron-empty hidden>No matching times in the next 40 years.</p>
            <div class="system-copy">
              <button type="button" class="tool-button" data-copy-cron>Copy expression</button>
              <span class="tool-workspace-note" data-cron-copy-status role="status"></span>
            </div>
          </section>
        </div>
        <div class="tool-grid" data-system-panel="chmod" hidden>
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
    const cron = find('system-cron');
    const octal = find('system-octal');
    const symbolic = find('system-symbolic');
    const bits = [...root.querySelectorAll('[data-system-bit]')];
    const cronError = find('cron-error');
    const modeError = root.querySelector('#system-mode-error');
    const runsList = find('cron-runs');
    const normalized = find('cron-normalized');
    const empty = find('cron-empty');
    const copyCron = find('copy-cron');
    const copyMode = find('copy-mode');
    const cronCopyStatus = find('cron-copy-status');
    const modeCopyStatus = find('mode-copy-status');
    const params = window.readToolState();
    let tab = params.get('tab') === 'chmod' ? 'chmod' : 'cron';
    let validCron = '';
    let mode = 0o755;
    cron.value = (params.get('cron') ?? '*/15 * * * *').slice(0, 160);
    if (/^[0-7]{3,4}$/.test(params.get('mode') ?? '')) mode = parseMode(params.get('mode'));

    function remember() {
      shareState = { tab, ...(validCron && { cron: validCron }), ...(mode !== null && { mode: formatMode(mode).octal }) };
    }

    function showTab(next) {
      tab = next;
      root.querySelectorAll('[data-system-tab]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.systemTab === tab));
      });
      root.querySelectorAll('[data-system-panel]').forEach(panel => {
        panel.hidden = panel.dataset.systemPanel !== tab;
      });
      remember();
    }

    function updateCron() {
      let runs = [];
      try {
        const parsed = parseCron(cron.value);
        validCron = cron.value.trim();
        runs = nextRuns(parsed);
        normalized.textContent = parsed.expression;
        normalized.hidden = parsed.expression === validCron;
        cronError.hidden = true;
      } catch (error) {
        validCron = '';
        normalized.hidden = true;
        cronError.textContent = error.message;
        cronError.hidden = false;
      }
      cron.setAttribute('aria-invalid', String(!validCron));
      copyCron.disabled = !validCron;
      empty.hidden = !validCron || runs.length > 0;
      const items = runs.map(date => {
        const item = document.createElement('li');
        const time = document.createElement('time');
        time.dateTime = date.toISOString();
        time.textContent = utc.format(date);
        item.append(time);
        return item;
      });
      if (runsList.textContent !== items.map(item => item.textContent).join('')) runsList.replaceChildren(...items);
      remember();
    }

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
      remember();
    }

    cron.addEventListener('input', () => {
      cronCopyStatus.textContent = '';
      updateCron();
    });
    root.querySelectorAll('[data-cron-preset]').forEach(button => button.addEventListener('click', () => {
      cron.value = button.dataset.cronPreset;
      cronCopyStatus.textContent = '';
      updateCron();
    }));
    root.querySelectorAll('[data-system-tab]').forEach(button => button.addEventListener('click', () => {
      showTab(button.dataset.systemTab);
      if (tab === 'cron') updateCron();
    }));
    copyCron.addEventListener('click', () => window.copyToolText(validCron, cronCopyStatus, cron));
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

    updateCron();
    updateMode();
    showTab(tab);
    const timer = setInterval(() => { if (tab === 'cron' && validCron) updateCron(); }, 15000);
    return () => clearInterval(timer);
  }

  window.portfolioTools.set('cron-chmod', {
    title: 'Cron Expression & Chmod Permissions Calculator',
    description: 'Preview cron schedules and convert octal or symbolic Unix file permissions.',
    pageClass: 'compact-tool-page',
    render,
    mount,
    getShareState: () => shareState
  });
})();
