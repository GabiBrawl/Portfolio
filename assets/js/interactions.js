/* interactions.js - User interaction handlers */

/**
 * Wires up project hover interactions with a single-card spam blocker
 * AND restores the rapid-hover 'crazyParty' easter egg!
 */
function wireProjectHoverInteractions() {
  const container = document.getElementById('dynamic-content');
  if (!container || container._hoverWired) return; // Prevent double-wiring completely!
  container._hoverWired = true;

  // ✦ EASTER EGG TRACKING STATE ✦
  let hoverCount = 0;
  let lastHoverTime = 0;

  container.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest('.project');
    if (!card || card.classList.contains('is-hovered')) return;
    
    card.classList.add('is-hovered');
    const isMobile = window.innerWidth <= CONFIG.MOBILE_BREAKPOINT;
    
    if (!isMobile) {
      const now = Date.now();

      // 1. Calculate a slight visual tilt
      const randomAngle = (Math.random() - 0.5) * 6;
      card.style.transform = `scale(1.03) rotate(${randomAngle}deg)`;
      
      // 2. ✦ TRACK GLOBAL RAPID HOVER FOR CRAZY PARTY EASTER EGG ✦
      if (now - lastHoverTime < 2000) {
        hoverCount++;
        if (hoverCount > 45) {
          crazyParty(); // Set off the big colorful burst!
          hoverCount = 0; // Reset counter
        }
      } else {
        hoverCount = 1; // Reset counter if they took too long
      }
      lastHoverTime = now;

      // 3. SINGLE-CARD SPAM BLOCKER: Check if previous local particles are still alive
      const particleLifetime = 700;
      
      if (!card._lastBurstTime || (now - card._lastBurstTime >= particleLifetime)) {
        const tag = card.querySelector('.tags a');
        if (tag) {
          const rect = tag.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          
          smallBurst(centerX, centerY, 17); 
          card._lastBurstTime = now; // Lock this specific card's local burst
        }
      }
    }
  });

  container.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest('.project');
    if (!card) return;
    
    // Ensure the mouse is genuinely leaving the card boundary
    const related = e.relatedTarget;
    if (related && card.contains(related)) return;

    card.classList.remove('is-hovered');
    card.style.transform = '';
  });
}

/** Give tool cards the same gentle, randomized lift and tilt as project cards. */
function wireToolCardHoverInteractions() {
  const container = document.getElementById('dynamic-content');
  if (!container || container._toolHoverWired) return;
  container._toolHoverWired = true;

  container.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest('.tool-card');
    if (!card || card.classList.contains('is-hovered')) return;
    card.classList.add('is-hovered');
    if (window.innerWidth > CONFIG.MOBILE_BREAKPOINT) {
      const angle = (Math.random() - 0.5) * 6;
      card.style.transform = `scale(1.03) rotate(${angle}deg)`;
    }
  });

  container.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest('.tool-card');
    if (!card) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;
    card.classList.remove('is-hovered');
    card.style.transform = '';
  });
}

/**
 * Wires up profile picture click effects
 */
function wirePfpEffects() {
  const stage = document.querySelector('.pfp-stage');
  const pfp = document.querySelector('.pfp');
  const wrap = document.querySelector('.pfp-wrap');
  if (!stage || !pfp || !wrap) return;

  const front = stage.querySelector('.crate-front');
  const left = stage.querySelector('.crate-left');
  const right = stage.querySelector('.crate-right');
  const close = stage.querySelector('.crate-close');
  const caption = wrap.querySelector('.crate-caption');
  if (!front || !left || !right) return;

  let albums = [];
  let idx = 0;
  let dealt = false;
  let suppressClick = false;
  let touchStartX = null;
  let touchStartY = null;

  function wrapIndex(n) {
    return ((n % albums.length) + albums.length) % albums.length;
  }

  function paint() {
    if (!albums.length) return;
    const current = albums[idx];
    front.style.backgroundImage = `url("${current.image}")`;
    left.style.backgroundImage = `url("${albums[wrapIndex(idx - 1)].image}")`;
    right.style.backgroundImage = `url("${albums[wrapIndex(idx + 1)].image}")`;
    if (caption) {
      caption.textContent = current.name;
      caption.classList.add('is-visible');
    }
    [front, left, right].forEach(el => el.setAttribute('aria-hidden', 'false'));
  }

  function deal() {
    if (!albums.length || dealt) return;
    dealt = true;
    paint();
    stage.classList.add('is-dealt');
    // flashGlitch();
  }

  function putBack() {
    if (!dealt) return;
    dealt = false;
    stage.classList.remove('is-dealt');
    if (caption) caption.classList.remove('is-visible');
    [front, left, right].forEach(el => el.setAttribute('aria-hidden', 'true'));
    pfp.focus();
  }

  function cycle(direction) {
    if (!albums.length || !dealt) return;
    idx = wrapIndex(idx + direction);
    paint();
  }

  function openCurrentAlbum() {
    if (!albums.length || !dealt || suppressClick) return;
    window.open(albums[idx].url, '_blank', 'noopener');
  }

  // Touch devices: swipe the front album left/right to cycle instead of
  // relying on precisely tapping the thin peeking edges.
  function handleTouchStart(e) {
    if (!dealt) return;
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  }

  function handleTouchEnd(e) {
    if (!dealt || touchStartX === null) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;

    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;

    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 300);
    cycle(dx < 0 ? 1 : -1);
  }

  fetch('assets/music.json')
    .then(response => {
      if (!response.ok) throw new Error(`Music list not found (HTTP ${response.status})`);
      return response.json();
    })
    .then(data => {
      albums = Array.isArray(data) ? data.filter(a => a && a.image && a.url) : [];
    })
    .catch(error => {
      console.log('Album crate unavailable:', error.message);
    });

  pfp.addEventListener('click', deal);
  pfp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      deal();
    }
  });

  front.addEventListener('click', openCurrentAlbum);
  front.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openCurrentAlbum();
    }
  });

  left.addEventListener('click', () => cycle(-1));
  left.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cycle(-1);
    }
  });

  right.addEventListener('click', () => cycle(1));
  right.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cycle(1);
    }
  });

  front.addEventListener('touchstart', handleTouchStart, { passive: true });
  front.addEventListener('touchend', handleTouchEnd, { passive: true });

  if (close) {
    close.addEventListener('click', putBack);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dealt) putBack();
  });
}

/**
 * Wires up cursor change on mouse down
 */
function wireCursorGrab() {
  const body = document.body;

  document.addEventListener('mousedown', (e) => {
    if (e.button === 0) { // Left mouse button
      body.classList.add('grabbing');
    }
  });

  document.addEventListener('mouseup', () => {
    body.classList.remove('grabbing');
  });
}

/**
 * Wires up Ko-fi widget toggle
 */
function wireKoFiWidget() {
  const trigger = document.getElementById('kofi-trigger');
  const panel = document.getElementById('kofi-widget-panel');
  const koFiWidgetUrl = 'https://ko-fi.com/gabibrawl/?hidefeed=true&widget=true&embed=true&preview=true';

  if (!trigger || !panel) return;

  if (panel.parentElement !== document.body) {
    document.body.appendChild(panel);
  }

  let isIframeLoaded = false;

  const ensureIframe = () => {
    let iframe = panel.querySelector('#kofiframe');
    if (iframe) return iframe;

    iframe = document.createElement('iframe');
    iframe.id = 'kofiframe';
    iframe.title = 'gabibrawl';
    iframe.className = 'kofi-widget-frame';
    iframe.loading = 'lazy';
    iframe.addEventListener('load', () => {
      isIframeLoaded = true;
      panel.classList.remove('is-loading');
    });
    panel.appendChild(iframe);
    return iframe;
  };

  const setOpen = (isOpen) => {
    if (isOpen && !isIframeLoaded) {
      const iframe = ensureIframe();
      panel.classList.add('is-loading');
      if (!iframe.getAttribute('src')) {
        iframe.setAttribute('src', koFiWidgetUrl);
      }
    }

    if (!isOpen) {
      panel.classList.remove('is-loading');
    }

    panel.hidden = !isOpen;
    panel.setAttribute('aria-busy', isOpen && !isIframeLoaded ? 'true' : 'false');
    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  };

  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    const isOpen = !panel.hidden;
    setOpen(!isOpen);
  });

  document.addEventListener('click', (e) => {
    if (panel.hidden) return;
    if (trigger.contains(e.target) || panel.contains(e.target)) return;
    setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      setOpen(false);
    }
  });
}

const TOOLS_TOGGLE_STYLE_STORAGE_KEY = 'portfolio.tools-toggle-style';
const TOOLS_TOGGLE_STYLES = [
  { id: 'default', label: 'Default' },
  { id: 'signal', label: 'Signal' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'prism-edge', label: 'Prism Edge' },
  { id: 'flare', label: 'Flare' }
];

function applySidebarToolsToggleStyle(style) {
  const selected = TOOLS_TOGGLE_STYLES.some(option => option.id === style) ? style : 'default';
  document.body.dataset.toolsToggleStyle = selected === 'default' ? '' : selected;

  try {
    localStorage.setItem(TOOLS_TOGGLE_STYLE_STORAGE_KEY, selected);
  } catch {
    // The visual flag remains usable when storage is unavailable.
  }

  document.querySelectorAll('[data-tools-toggle-style]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.toolsToggleStyle === selected));
  });
}

function wireSidebarToolsToggleStyleFlags() {
  try {
    applySidebarToolsToggleStyle(localStorage.getItem(TOOLS_TOGGLE_STYLE_STORAGE_KEY) || 'default');
  } catch {
    applySidebarToolsToggleStyle('default');
  }
}

/**
 * Wires up the secret 7-click footer easter egg to open the telemetry dashboard.
 * Features a clean, unadorned console readout with a 1-second dynamic data loop.
 */
function wireSecretDashboard() {
  const footer = document.querySelector('footer');
  const dashboard = document.getElementById('nerdy-dashboard');
  if (!footer || !dashboard) return;

  const diagnosticsPanels = [
    {
      id: 'diag-commit',
      title: 'REPOSITORY TRANSMISSION',
      placeholder: 'Accessing network array...'
    },
    {
      id: 'diag-runtime',
      title: 'RUNTIME PIPELINE',
      placeholder: 'Loading layout footprints...'
    },
    {
      id: 'diag-network',
      title: 'CONNECTIVITY PROFILE',
      placeholder: 'Querying infrastructure...'
    },
    {
      id: 'diag-cache',
      title: 'CACHE STATE',
      placeholder: 'Reading cache tables...'
    },
    {
      id: 'diag-time-api',
      title: 'UTC TIME API RESPONSE',
      placeholder: 'No time API request recorded yet...',
      preformatted: true
    }
  ];

  let clickCount = 0;
  let clickTimeout = null;
  let telemetryInterval = null; 

  footer.addEventListener('click', (e) => {
    const gbMark = e.target.closest('.gb');
    const isFooterTarget = gbMark || e.target.classList.contains('line') || e.target.tagName === 'FOOTER';
    if (!isFooterTarget) return;

    e.preventDefault();
    window.getSelection().removeAllRanges(); // Clears text selection highlights
    
    clickCount++;

    clearTimeout(clickTimeout);
    clickTimeout = setTimeout(() => { clickCount = 0; }, 2500);

    if (clickCount === 7) {
      clickCount = 0;
      clearTimeout(clickTimeout);
      
      if (!dashboard.hidden) return;

      dashboard.innerHTML = buildDiagnosticsDashboardMarkup(diagnosticsPanels);

      dashboard.hidden = false;
      dashboard.removeAttribute('hidden');

      document.getElementById('diag-clear-cache')?.addEventListener('click', clearCacheAndReload);
      applySidebarToolsToggleStyle(document.body.dataset.toolsToggleStyle || 'default');
      dashboard.querySelectorAll('[data-tools-toggle-style]').forEach(button => {
        button.addEventListener('click', () => applySidebarToolsToggleStyle(button.dataset.toolsToggleStyle));
      });

      // Execute data pipelines
      fetchLatestCommit();
      populateStaticMetrics();
      populateCacheMetrics();
      const timeApiOutput = document.getElementById('diag-time-api');
      if (window.latestUtcTimeApiResponse && timeApiOutput) {
        timeApiOutput.textContent = JSON.stringify(window.latestUtcTimeApiResponse, null, 2);
      }

      // Spin up background telemetry loop
      clearInterval(telemetryInterval); 
      updateLiveTelemetry(); 
      telemetryInterval = setInterval(updateLiveTelemetry, 1000);
    }
  });

  function buildDiagnosticsDashboardMarkup(panels) {
    const cards = panels
      .map(panel => {
        const content = panel.preformatted
          ? `<pre id="${panel.id}">${panel.placeholder}</pre>`
          : `<p id="${panel.id}">${panel.placeholder}</p>`;
        return `
          <div class="nerdy-card">
            <h4>${panel.title}</h4>
            ${content}
          </div>
        `;
      })
      .join('');
    const toolsToggleFlags = TOOLS_TOGGLE_STYLES.map(option => `
      <button type="button" class="nerdy-flag" data-tools-toggle-style="${option.id}" aria-pressed="false">${option.label}</button>
    `).join('');

    return `
        <h3>[ DEVELOPER DIAGNOSTICS ]</h3>
        <section class="nerdy-flag-panel" aria-labelledby="tools-toggle-style-title">
          <h4 id="tools-toggle-style-title">SIDEBAR TOOLS TOGGLE STYLE</h4>
          <div class="nerdy-flag-group" role="group" aria-label="Sidebar Tools toggle style">
            ${toolsToggleFlags}
          </div>
        </section>
        <div class="nerdy-grid">
          ${cards}
        </div>
        <button id="diag-clear-cache" class="nerdy-clear-btn">CLEAR CACHE &amp; RELOAD</button>
      `;
  }

  async function fetchLatestCommit() {
    const commitEl = document.getElementById('diag-commit');
    if (!commitEl) return;
    try {
      const res = await fetch('https://api.github.com/repos/GabiBrawl/Portfolio/commits?per_page=2');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      
      // Bypasses automated workflow pushes, target-isolates your manual code commits
      const trueCommit = data[1] || data[0]; 
      
      renderDiagLines(commitEl, [
        `SHA: ${trueCommit.sha.substring(0, 7)}`,
        `MSG: "${trueCommit.commit.message.split('\n')[0]}"`,
        `DATE: ${new Date(trueCommit.commit.committer.date).toLocaleDateString()}`
      ]);
    } catch (err) {
      renderDiagLines(commitEl, [
        'ERROR: Tree payload unreachable.',
        'STATUS: Offline / Rate-Limited'
      ]);
    }
  }

  function renderDiagLines(element, lines) {
    if (!element) return;
    element.innerHTML = lines.join('<br>');
  }

  function populateStaticMetrics() {
    const networkEl = document.getElementById('diag-network');
    if (!networkEl) return;

    const protocol = window.location.protocol.toUpperCase().replace(':', '');
    const resolution = `${window.screen.width}x${window.screen.height}`;

    let platform = navigator.platform || 'UNKNOWN';
    if (navigator.userAgentData && navigator.userAgentData.platform) {
      platform = navigator.userAgentData.platform;
    }

    let bootLatency = 'N/A';
    if (window.performance) {
      const [navigation] = performance.getEntriesByType('navigation');
      if (navigation) {
        bootLatency = `${Math.round(navigation.duration)}ms`;
      }
    }

    const render = (swActive) => {
      renderDiagLines(networkEl, [
        `PROTOCOL: ${protocol}`,
        `CACHE_CTRL: ${swActive}`,
        `DISPLAY: ${resolution}`,
        `OS_PLATFORM: ${platform.toUpperCase()}`,
        `BOOT_LATENCY: ${bootLatency}`
      ]);
    };

    const requestId = `sw-mode-${Date.now()}-${Math.random().toString(16).slice(2)}`;

    if (!('serviceWorker' in navigator)) {
      render('BYPASS');
      return;
    }

    const handleMessage = (event) => {
      if (event.data?.source !== 'service-worker' || event.data?.type !== 'sw-mode') return;
      if (event.data.requestId !== requestId) return;
      navigator.serviceWorker.removeEventListener('message', handleMessage);
      render(event.data.isDevelopment ? 'BYPASS' : 'ACTIVE');
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);

    navigator.serviceWorker.ready.then((registration) => {
      const target = navigator.serviceWorker.controller || registration.active;
      if (!target) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
        render('BYPASS');
        return;
      }

      target.postMessage({
        type: 'GET_SW_MODE',
        requestId
      });
    }).catch(() => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
      render('BYPASS');
    });
  }

  async function populateCacheMetrics() {
    const cacheEl = document.getElementById('diag-cache');
    if (!cacheEl) return;

    try {
      const cacheNames = await caches.keys();
      const activeCache = cacheNames[cacheNames.length - 1] || 'NONE';

      let entryCount = 'N/A';
      if (activeCache !== 'NONE') {
        const cache = await caches.open(activeCache);
        entryCount = (await cache.keys()).length;
      }

      const reg = await navigator.serviceWorker.getRegistration();
      const swState = reg?.active ? 'ACTIVE'
        : reg?.installing ? 'INSTALLING'
        : reg?.waiting ? 'WAITING'
        : 'NONE';

      renderDiagLines(cacheEl, [
        `LOADED: ${activeCache}`,
        `CACHED_ENTRIES: ${entryCount}`,
        `SW_STATE: ${swState}`,
        `SCOPE: ${reg?.scope || 'N/A'}`
      ]);
    } catch (err) {
      renderDiagLines(cacheEl, [
        'ERROR: Cache Storage unreachable.',
        'STATUS: SW unsupported / blocked'
      ]);
    }
  }

  async function clearCacheAndReload() {
    const btn = document.getElementById('diag-clear-cache');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'CLEARING...';
    }

    try {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
    } catch (err) {
      console.warn('[Diagnostics] Cache clear failed:', err);
    }

    location.reload();
  }

  function updateLiveTelemetry() {
    const runtimeEl = document.getElementById('diag-runtime');
    if (!runtimeEl) return;

    // Pull active JavaScript memory allocation live
    let memUsage = 'N/A';
    if (window.performance && window.performance.memory) {
      memUsage = `${Math.round(window.performance.memory.usedJSHeapSize / (1024 * 1024))}MB`;
    }

    const domNodes = document.getElementsByTagName('*').length;
    const netMode = navigator.onLine ? 'ONLINE' : 'OFFLINE';

    // Calculate system session uptime string
    const uptimeSeconds = Math.floor(performance.now() / 1000);
    const uptimeFormatted = uptimeSeconds >= 60 
      ? `${Math.floor(uptimeSeconds / 60)}m ${uptimeSeconds % 60}s` 
      : `${uptimeSeconds}s`;

    // ✦ REPLACEMENT: Swapped out the mobile network api for universal processor thread mapping ✦
    const cpuThreads = navigator.hardwareConcurrency || 'UNKNOWN';

    renderDiagLines(runtimeEl, [
      `DOM_NODES: ${domNodes}`,
      `ALLOC_HEAP: ${memUsage}`,
      `NET_STATUS: ${netMode}`,
      `SYS_UPTIME: ${uptimeFormatted}`,
      `CPU_THREADS: ${cpuThreads}`
    ]);
  }
}
