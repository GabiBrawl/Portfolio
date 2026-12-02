// Mounts a registered portfolio tool directly inside its static SEO landing page.
(function () {
  'use strict';

  function openLegacyChmodLink() {
    if (window.readToolState().get('tab') !== 'chmod') return false;
    const url = new URL('../chmod-permissions-calculator/', window.location.href);
    url.hash = window.location.hash;
    window.location.replace(url);
    return true;
  }

  function mountStaticTool() {
    const root = document.querySelector('[data-static-tool-root]');
    if (!root) return;

    const toolId = root.dataset.toolId;
    if (toolId === 'cron-chmod') {
      if (openLegacyChmodLink()) return;
      window.addEventListener('hashchange', openLegacyChmodLink);
    }
    const tool = window.portfolioTools?.get(toolId);
    if (!tool) return;

    root.innerHTML = `
      <div class="tool-page${tool.pageClass ? ` ${tool.pageClass}` : ''}">
        <div class="tool-content-panel">
          <p class="tool-status tool-share-status" role="status" hidden></p>
          <label class="tool-label tool-share-fallback" hidden>Shareable link<textarea class="tool-control" readonly rows="2"></textarea></label>
          ${tool.render()}
        </div>
      </div>
    `;

    const cleanup = tool.mount(root);
    if (typeof cleanup === 'function') {
      window.addEventListener('pagehide', event => {
        if (!event.persisted) cleanup();
      });
    }

    const shareButton = document.querySelector('[data-share-tool]');
    if (shareButton && tool.share !== false) {
      shareButton.hidden = false;
      shareButton.addEventListener('click', () => {
        const status = root.querySelector('.tool-share-status');
        const fallback = root.querySelector('.tool-share-fallback');
        window.sharePortfolioTool(toolId, tool, status, fallback, shareButton);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountStaticTool);
  } else {
    mountStaticTool();
  }
})();
