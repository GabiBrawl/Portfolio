(function () {
  'use strict';
  const groups = ['All styles', 'Gothic', 'Classic', 'Script', 'Clean', 'Playful'];
  const state = { text: 'GabiBrawl', group: 'All styles', sharedHash: null };
  window.portfolioTools.set('text', {
    title: 'Text Styles',
    pageClass: 'compact-tool-page',
    description: 'Compare 18 copyable styles, from gothic and script to bold and monospace.',
    getShareState: () => ({ text: state.text, group: state.group }),
    render: () => `
      <section class="tool-workspace text-tool">
        <div class="tool-toolbar">
          <div class="tool-filters" role="group" aria-label="Filter text styles">${groups.map((group, index) => {
            const count = index === 0 ? window.textStyles.length : window.textStyles.filter(style => style.group === group).length;
            return `<button class="tool-button" type="button" data-group="${index}" aria-pressed="false">${group}<span class="text-filter-count">${count}</span></button>`;
          }).join('')}</div>
        </div>
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="text-source-title">
            <h2 class="tool-pane-title" id="text-source-title">Your text</h2>
            <textarea class="tool-control text-source" data-input maxlength="2000" rows="5" placeholder="Write a name, bio, or short message…" spellcheck="false" aria-labelledby="text-source-title" aria-describedby="text-count"></textarea>
            <div class="text-input-meta tool-workspace-note"><span id="text-count" data-count></span><button type="button" class="tool-text-button" data-clear disabled>Clear</button></div>
          </section>
          <section class="tool-pane" aria-labelledby="text-styles-title">
            <div class="text-results-heading">
              <h2 class="tool-pane-title" id="text-styles-title">Previews</h2>
              <button class="tool-button" type="button" data-copy-visible disabled>Copy visible styles</button>
            </div>
            <p class="text-visible-count tool-workspace-note" data-visible-count aria-live="polite"></p>
            <p class="tool-status text-status" role="status"></p>
            <div class="text-previews">${window.textStyles.map(style => `
              <article class="text-preview" data-style="${style.id}" data-category="${style.group}">
                <div class="text-preview-heading"><h3>${style.name}</h3><button class="tool-button" type="button" data-copy="${style.id}">Copy</button></div>
                <textarea class="text-preview-output" data-output="${style.id}" readonly rows="2" aria-label="${style.name} output"></textarea>
              </article>`).join('')}</div>
            <details class="tool-details text-copy-fallback"><summary>Plain text for visible styles</summary><textarea class="tool-control" data-copy-all-fallback readonly rows="8" aria-label="Visible styles as plain text"></textarea></details>
          </section>
        </div>
        <div class="tool-footer tool-workspace-note">Decorative Unicode can be harder to read or announce with a screen reader. Some styles leave digits unchanged.</div>
      </section>`,
    mount(container) {
      const params = window.readToolState();
      if (window.location.hash !== state.sharedHash) {
        if (params.has('text')) state.text = params.get('text').slice(0, 2000);
        if (groups.includes(params.get('group'))) state.group = params.get('group');
        state.sharedHash = window.location.hash;
      }
      const root = container.querySelector('.text-tool');
      const input = root.querySelector('[data-input]'), count = root.querySelector('[data-count]');
      const status = root.querySelector('.tool-status'), clear = root.querySelector('[data-clear]');
      const visibleCount = root.querySelector('[data-visible-count]');
      const copyVisible = root.querySelector('[data-copy-visible]');
      const copyFallback = root.querySelector('[data-copy-all-fallback]');
      input.value = state.text;
      function update() {
        state.text = input.value;
        count.textContent = `${Array.from(input.value).length.toLocaleString()} characters`;
        clear.disabled = !input.value;
        status.textContent = '';
        let shown = 0;
        root.querySelectorAll('[data-style]').forEach(row => {
          const output = row.querySelector('textarea');
          output.value = window.generateStyledText(input.value, row.dataset.style);
          output.placeholder = 'Your text appears here';
          row.querySelector('button').disabled = !input.value;
          row.hidden = state.group !== 'All styles' && row.dataset.category !== state.group;
          if (!row.hidden) shown++;
        });
        root.querySelectorAll('[data-group]').forEach(button => button.setAttribute('aria-pressed', String(groups[Number(button.dataset.group)] === state.group)));
        visibleCount.textContent = `Showing ${shown} ${shown === 1 ? 'style' : 'styles'}`;
        copyVisible.disabled = !input.value || shown === 0;
      }
      input.addEventListener('input', update);
      clear.addEventListener('click', () => { input.value = ''; update(); input.focus(); });
      root.querySelector('.tool-filters').addEventListener('click', event => {
        const button = event.target.closest('[data-group]');
        if (button) { state.group = groups[Number(button.dataset.group)]; update(); }
      });
      root.querySelector('.text-previews').addEventListener('click', event => {
        const button = event.target.closest('[data-copy]');
        if (!button) return;
        const output = button.closest('.text-preview').querySelector('textarea');
        window.copyToolText(output.value, status, output);
      });
      copyVisible.addEventListener('click', () => {
        const rows = [...root.querySelectorAll('.text-preview:not([hidden])')];
        copyFallback.value = rows.map(row => `${row.querySelector('h3').textContent}: ${row.querySelector('textarea').value}`).join('\n');
        window.copyToolText(copyFallback.value, status, copyFallback);
      });
      update();
    }
  });
})();
