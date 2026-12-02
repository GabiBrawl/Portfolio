(function () {
  'use strict';

  const { parseCron, nextRuns } = window.cronChmodCalculator;
  const presets = [
    ['Every 15 minutes', '*/15 * * * *'],
    ['Weekdays at 09:00', '0 9 * * MON-FRI'],
    ['Daily at midnight', '0 0 * * *']
  ];
  const utc = new Intl.DateTimeFormat(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC'
  });
  let validCron = '';

  function render() {
    return `
      <section class="tool-workspace system-tool">
        <div class="tool-grid">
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
      </section>`;
  }

  function mount(container) {
    const root = container.querySelector('.system-tool');
    const find = attr => root.querySelector(`[data-${attr}]`);
    const cron = find('system-cron');
    const cronError = find('cron-error');
    const runsList = find('cron-runs');
    const normalized = find('cron-normalized');
    const empty = find('cron-empty');
    const copyCron = find('copy-cron');
    const cronCopyStatus = find('cron-copy-status');
    const params = window.readToolState();
    cron.value = (params.get('cron') ?? '*/15 * * * *').slice(0, 160);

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
    copyCron.addEventListener('click', () => window.copyToolText(validCron, cronCopyStatus, cron));

    updateCron();
    const timer = setInterval(() => { if (validCron) updateCron(); }, 15000);
    return () => clearInterval(timer);
  }

  window.portfolioTools.set('cron-chmod', {
    title: 'Cron Expression Calculator',
    description: 'Validate five-field cron expressions and preview their next runs in UTC.',
    pageClass: 'compact-tool-page',
    render,
    mount,
    getShareState: () => validCron ? { cron: validCron } : {}
  });
})();
