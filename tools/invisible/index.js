(function () {
  'use strict';

  const groups = [
    {
      title: 'Blank characters',
      characters: [
        [0x2800, 'Braille Pattern Blank', 'A blank-looking Braille cell.'],
        [0x3164, 'Hangul Filler', 'A Korean script filler that looks blank in many fonts.']
      ]
    },
    {
      title: 'Special spaces',
      characters: [
        [0x00A0, 'No-Break Space', 'A regular-width space that keeps words on the same line.'],
        [0x2002, 'En Space', 'A space half the size of an em.'],
        [0x2003, 'Em Space', 'A space one em wide.'],
        [0x2007, 'Figure Space', 'A space designed to match the width of a digit.'],
        [0x2009, 'Thin Space', 'A narrow space often used around numbers and units.'],
        [0x202F, 'Narrow No-Break Space', 'A narrow space that prevents line breaks.'],
        [0x3000, 'Ideographic Space', 'A full-width space used in East Asian text.']
      ]
    },
    {
      title: 'Zero-width characters',
      characters: [
        [0x200B, 'Zero Width Space', 'Allows a line break without adding a visible gap.'],
        [0x200C, 'Zero Width Non-Joiner', 'Prevents adjacent letters from joining in scripts that support joining.'],
        [0x200D, 'Zero Width Joiner', 'Joins compatible letters or emoji into a combined form.'],
        [0x2060, 'Word Joiner', 'Prevents a line break without adding a visible gap.']
      ]
    }
  ];

  window.portfolioTools.set('invisible', {
    title: 'Invisible Characters',
    pageClass: 'compact-tool-page',
    description: 'Copy blank Unicode characters, special spaces, and zero-width characters.',
    getShareState: () => ({}),
    render: () => `
      <section class="tool-workspace invisible-tool">
        <div class="tool-toolbar">
          <p class="tool-status sr-only" role="status"></p>
          <details class="invisible-manual-copy">
            <summary>Manual copy</summary>
            <label class="tool-label">Character from the last copy attempt
              <input class="tool-control" data-copy-fallback type="text" readonly>
            </label>
          </details>
        </div>
        <div class="tool-grid">
          ${[groups.slice(0, 2), groups.slice(2)].map(column => `
            <div class="tool-pane">
              ${column.map(group => `
                <section class="invisible-group">
                  <h2 class="tool-pane-title">${group.title}</h2>
                  <ul>${group.characters.map(([point, name, description]) => {
                    const hex = point.toString(16).toUpperCase().padStart(4, '0');
                    return `
                      <li class="invisible-row">
                        <div><strong>${name}</strong> <code>U+${hex}</code><p class="tool-workspace-note">${description}</p></div>
                        <button class="tool-button" type="button" data-copy="${point}" aria-label="Copy ${name}">Copy</button>
                      </li>`;
                  }).join('')}</ul>
                </section>`).join('')}
            </div>`).join('')}
        </div>
        <div class="tool-footer tool-workspace-note">Some apps remove invisible characters or display them differently.</div>
      </section>`,
    mount(container) {
      const workspace = container.querySelector('.invisible-tool');
      const status = workspace.querySelector('[role="status"]');
      const fallback = workspace.querySelector('[data-copy-fallback]');
      let feedbackTimer;
      let previousButton;
      let copying = false;

      workspace.addEventListener('click', async event => {
        const button = event.target.closest('button[data-copy]');
        if (!button || copying) return;

        clearTimeout(feedbackTimer);
        if (previousButton) {
          previousButton.textContent = 'Copy';
          previousButton.classList.remove('copied');
        }
        previousButton = button;
        const character = String.fromCodePoint(Number(button.dataset.copy));
        fallback.value = character;
        status.textContent = '';
        copying = true;
        await window.copyToolText(character, status, fallback);
        copying = false;
        if (!button.isConnected) return;

        const copied = status.textContent === 'Copied to clipboard.';
        button.textContent = copied ? 'Copied!' : 'Copy manually';
        button.classList.toggle('copied', copied);
        feedbackTimer = setTimeout(() => {
          button.textContent = 'Copy';
          button.classList.remove('copied');
        }, 2000);
      });
      return () => clearTimeout(feedbackTimer);
    }
  });
})();
