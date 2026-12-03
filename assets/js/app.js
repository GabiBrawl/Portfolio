// app.js - Dynamic content render for the single-page app
// Handles projects, tools, and individual project views based on URL

(function () {
  'use strict';

// Store loaded project data - exposed globally for gallery.js
const loadedProjects = {};
window.loadedProjects = loadedProjects;
let cachedProjects = null;
let currentGalleryPreviewCount = null;
let unmountView = null;

  // Constants
  const SITE_ORIGIN = 'https://www.gabibrawl.dev';
  const DEFAULT_DESCRIPTION = 'Gabriel Yassin aka GabiBrawl. Developer, programmer and electronics enthusiast building clean web pages, custom hardware, and free online tools.';
  const DEFAULT_IMAGE = `${SITE_ORIGIN}/assets/images/embed.png`;
  const TOOL_PAGE_SLUGS = {
    subnet: 'subnet-calculator',
    password: 'password-generator',
    totp: 'totp-code-generator',
    hash: 'hash-generator',
    sweep: 'audio-frequency-sweep',
    resistor: 'resistor-color-code-calculator',
    'pcb-trace': 'pcb-trace-width-calculator',
    'cron-chmod': 'cron-chmod-calculator',
    chmod: 'chmod-permissions-calculator',
    'peer-share': 'peer-to-peer-file-share',
    'relay-chat': 'relay-chat',
    palette: 'color-palette-generator',
    'model-viewer': '3d-model-viewer',
    text: 'unicode-text-styles',
    invisible: 'invisible-characters',
    base64: 'base64-encoder-decoder',
    encryption: 'text-encryption',
    'qr-generator': 'qr-code-generator',
    qr: 'qr-code-scanner',
    'world-clock': 'world-clock'
  };
  const TOOL_CATALOG = [
    { id: 'subnet', category: 'Networking', code: 'NET', availability: 'Local', tags: ['IPv4', 'CIDR', 'Subnet mask'] },
    { id: 'peer-share', category: 'Networking', code: 'NET', availability: 'Peer-to-peer', tags: ['WebRTC', 'P2P', 'File sharing', 'LAN', 'QR'] },
    { id: 'relay-chat', category: 'Networking', code: 'NET', availability: 'Peer-to-peer', tags: ['WebRTC', 'Chat', 'Audio calls', 'Reactions', 'File sharing'] },
    { id: 'password', category: 'Security', code: 'SEC', availability: 'Local', tags: ['Password', 'Passphrase', 'Entropy', 'Diceware'] },
    { id: 'totp', category: 'Security', code: 'SEC', availability: 'Local', tags: ['TOTP', '2FA', 'Base32', 'Authenticator'] },
    { id: 'hash', category: 'Security', code: 'SEC', availability: 'Local', tags: ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512', 'Checksum'] },
    { id: 'encryption', category: 'Security', code: 'SEC', availability: 'Local', tags: ['AES-256', 'Triple DES', 'Rabbit', 'RC4', 'Cipher'] },
    { id: 'sweep', category: 'Audio & Electronics', code: 'AEL', availability: 'Local', tags: ['Frequency sweep', 'Waveforms', 'WAV'] },
    { id: 'resistor', category: 'Audio & Electronics', code: 'AEL', availability: 'Local', tags: ['Resistance', 'Ohms', 'Color bands', 'Tolerance'] },
    { id: 'pcb-trace', category: 'Audio & Electronics', code: 'AEL', availability: 'Local', tags: ['PCB', 'IPC-2221', 'Copper', 'Trace width', 'Current'] },
    { id: 'cron-chmod', category: 'System', code: 'SYS', availability: 'Local', tags: ['Cron', 'Schedule', 'UTC', 'Crontab'] },
    { id: 'chmod', category: 'System', code: 'SYS', availability: 'Local', tags: ['Chmod', 'Unix', 'Permissions', 'Octal'] },
    { id: 'palette', category: 'Design', code: 'DSN', availability: 'Local', tags: ['Color palette', 'Hex', 'CSS'] },
    { id: 'model-viewer', category: 'Design', code: 'DSN', availability: 'Local', tags: ['3D', 'STL', 'OBJ', 'PLY', 'GLB', 'glTF'] },
    { id: 'text', category: 'Design', code: 'DSN', availability: 'Local', tags: ['Unicode', 'Typography', 'Fonts'] },
    { id: 'invisible', category: 'Design', code: 'DSN', availability: 'Local', tags: ['Blank text', 'Unicode', 'Zero-width space'] },
    { id: 'base64', category: 'Codes', code: 'COD', availability: 'Local', tags: ['Base64', 'Base64URL', 'Hex', 'Binary', 'Morse', 'Reverse', 'ROT13', 'Atbash', 'Caesar'] },
    { id: 'qr-generator', category: 'Codes', code: 'COD', availability: 'Local', tags: ['QR code', 'Wi-Fi', 'PNG', 'SVG'] },
    { id: 'qr', category: 'Codes', code: 'COD', availability: 'Camera', tags: ['QR code', 'QR decoder', 'Webcam'] },
    { id: 'world-clock', category: 'Time', code: 'TIM', availability: 'Online', tags: ['Time zones', 'UTC', 'IANA'] }
  ];

  const slugifyTitle = value => String(value || '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  function setMetaContent(selector, content) {
    const element = document.querySelector(selector);
    if (element) element.content = content;
  }

  function setCanonicalUrl(url) {
    let link = document.querySelector('link[rel="canonical"]');
    if (!url) {
      link?.remove();
      return;
    }
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = url;
  }

  function setRobotsDirective(content) {
    let meta = document.querySelector('meta[name="robots"]');
    if (!content) {
      meta?.remove();
      return;
    }
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = content;
  }

  function applyPageMetadata({ title, description = DEFAULT_DESCRIPTION, url = `${SITE_ORIGIN}/`, image = DEFAULT_IMAGE, canonical = url, robots = null }) {
    document.title = title;
    setMetaContent('meta[name="description"]', description);
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[property="og:description"]', description);
    setMetaContent('meta[property="og:image"]', image);
    setMetaContent('meta[property="og:url"]', url);
    setMetaContent('meta[property="twitter:title"]', title);
    setMetaContent('meta[property="twitter:description"]', description);
    setMetaContent('meta[property="twitter:image"]', image);
    setMetaContent('meta[property="twitter:url"]', url);
    setCanonicalUrl(canonical);
    setRobotsDirective(robots);
  }

  const backLinkHTML = (label, href = '#', attributes = '') => `<a href="${href}" class="back-link" ${attributes}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"></path></svg>${label}</a>`;
  const LOADING_HTML = '<p style="padding: 40px; text-align: center;">Loading project...</p>';
  const ERROR_HTML = (message) => `
<div class="project-detail">
              <div class="project-header">
                <h1>ERROR</h1>
                <p class="project-subtitle">${message}</p>
              </div>
              ${backLinkHTML('Back to Portfolio')}
            </div>
          `;

  document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('main-content');
    if (!container) {
      console.error('main-content element not found');
      return;
    }

    const view = getViewMode();

    document.getElementById('tools-link')?.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const params = new URLSearchParams(window.location.search);
      if (params.has('tools')) {
        params.delete('tools');
        const query = params.toString();
        history.pushState(null, '', window.location.pathname + (query ? `?${query}` : ''));
      } else {
        history.pushState(null, '', '?tools');
      }
      renderContent();
      wireInteractions();
    });

    if (view.mode === 'project' && !loadedProjects[view.id]) {
      const dynamicContent = document.getElementById('dynamic-content');
      dynamicContent.innerHTML = LOADING_HTML;

      fetch(`posts/post${view.id}.json`)
        .then(response => {
          if (!response.ok) {
            throw new Error(`Project not found (HTTP ${response.status})`);
          }
          return response.json();
        })
        .then(data => {
          if (data && data.title) {
            loadedProjects[view.id] = data;
            renderContent();
            wireInteractions();
          } else {
            setRobotsDirective('noindex');
            setCanonicalUrl(null);
            const dynamicContent = document.getElementById('dynamic-content');
            dynamicContent.innerHTML = ERROR_HTML('Invalid project data format');
          }
        })
        .catch(error => {
          console.error('Error loading project:', error);
          setRobotsDirective('noindex');
          setCanonicalUrl(null);
          const isOffline = !navigator.onLine || error.message.includes('fetch') || error.message.includes('network');
          const errorMessage = isOffline
            ? 'You appear to be offline. Please check your internet connection to view this project.'
            : error.message.includes('Project not found')
              ? 'Project not found. Please check the URL and try again.'
              : 'Error loading project: ' + error.message;
          const dynamicContent = document.getElementById('dynamic-content');
          dynamicContent.innerHTML = ERROR_HTML(errorMessage);
        });
    } else {
      renderContent();
      wireInteractions();
    }
  });

  window.addEventListener('popstate', () => {
    renderContent();
    wireInteractions();
  });

  // Re-render the gallery strip if a resize changes how many tiles fit
  // (e.g. rotating a phone, or crossing the mobile breakpoint on desktop).
  let resizeDebounce;
  window.addEventListener('resize', () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      const view = getViewMode();
      if (view.mode !== 'project' || !loadedProjects[view.id]) return;
      const data = loadedProjects[view.id];
      if (!data.gallery || data.gallery.length === 0) return;
      if (computeGalleryPreviewCount() !== currentGalleryPreviewCount) {
        renderProjectView(document.getElementById('main-content'), view.id);
      }
    }, 200);
  });

  // One row of gallery tiles on desktop, two rows on mobile — column count
  // is derived from the same tile-width/gap math as the CSS grid so it
  // lines up with however many tiles actually fit per row.
  function computeGalleryPreviewCount() {
    const isMobile = window.innerWidth <= CONFIG.MOBILE_BREAKPOINT;
    const sidebarWidth = isMobile ? 0 : 310; // matches .sidebar width in layout.css
    const mainPadding = 40; // .main's 20px padding on each side
    const rawWidth = window.innerWidth - sidebarWidth - mainPadding;
    const availableWidth = Math.min(Math.max(rawWidth, 0), 1200);
    const tileMinWidth = isMobile ? 100 : 160; // matches .gallery-strip minmax()
    const gap = 12;
    const columns = Math.max(1, Math.floor((availableWidth + gap) / (tileMinWidth + gap)));
    const rows = isMobile ? 2 : 1;
    return Math.max(1, (columns * rows) - 1);
  }

  function getViewMode() {
    const params = new URLSearchParams(window.location.search);
    if (params.has('tools')) {
      const toolId = params.get('tools');
      return toolId ? { mode: 'tool', id: toolId } : { mode: 'tools' };
    }
    const postId = params.get('post');
    const img = params.get('img');
    if (postId && params.has('gallery')) {
      return { mode: 'gallery', id: postId, imgIndex: img ? parseInt(img) : 0 };
    }
    return postId ? { mode: 'project', id: postId } : { mode: 'projects' };
  }

  function renderContent() {
    const view = getViewMode();
    const container = document.getElementById('main-content');

    if (!container) {
      console.error('main-content element not found');
      return;
    }

    if (unmountView) {
      const cleanup = unmountView;
      unmountView = null;
      cleanup();
    }

    if (window._galleryKeyHandler && view.mode !== 'gallery') {
      document.removeEventListener('keydown', window._galleryKeyHandler);
      window._galleryKeyHandler = null;
    }

    if (window._sideTocMoveHandler && view.mode !== 'project') {
      document.removeEventListener('mousemove', window._sideTocMoveHandler);
      window._sideTocMoveHandler = null;
    }

    const heading = container.querySelector('.title-container h2');
    const isTools = view.mode === 'tools' || view.mode === 'tool';
    if (heading) {
      heading.innerHTML = isTools ? 'Tools <span class="tools-beta">Beta</span>' : 'My Projects';
    }
    const toolsLink = document.getElementById('tools-link');
    if (isTools) {
      toolsLink?.setAttribute('aria-current', 'page');
      toolsLink?.setAttribute('href', window.location.pathname);
    } else {
      toolsLink?.removeAttribute('aria-current');
      toolsLink?.setAttribute('href', '?tools');
    }

    if (view.mode === 'tools') {
      unmountView = renderToolsView(container);
    } else if (view.mode === 'tool') {
      renderToolView(container, view.id);
    } else if (view.mode === 'gallery') {
      window.renderGalleryView(container, view.id, view.imgIndex);
    } else if (view.mode === 'project') {
      renderProjectView(container, view.id);
    } else {
      renderProjectsListView(container);
    }
  }

  window.renderContent = renderContent;

  function renderToolsView(container) {
    applyPageMetadata({
      title: "Tools | Gabriel Yassin's Portfolio",
      description: 'Free browser-based developer, security, networking, electronics, design, QR, and world time tools running locally on your device.',
      url: `${SITE_ORIGIN}/tool-pages/`,
      canonical: `${SITE_ORIGIN}/tool-pages/`
    });
    const catalog = TOOL_CATALOG.map(entry => ({ ...entry, slug: TOOL_PAGE_SLUGS[entry.id] || entry.id, tool: window.portfolioTools.get(entry.id) })).filter(entry => entry.tool);
    const categories = [...new Set(catalog.map(entry => entry.category))];
    const card = (entry, index) => `
      <a class="tool-card tool-catalog-card" href="tool-pages/${encodeURIComponent(entry.slug)}/" data-tools-navigation="?tools=${encodeURIComponent(entry.id)}" data-category="${entry.category}" data-searchable="${entry.tool.title} ${entry.tool.description} ${entry.category} ${entry.tags.join(' ')}" aria-label="Open ${entry.tool.title}">
        <div class="tool-card-heading"><div><span class="tool-card-code">${entry.code}-${String(index + 1).padStart(2, '0')}</span><h3>${entry.tool.title}</h3></div><span class="tool-card-tag">${entry.availability}</span></div>
        <p>${entry.tool.description}</p>
        <div class="tags tool-card-topics">${entry.tags.map(tag => `<span>${tag}</span>`).join('')}</div>
      </a>`;

    container.querySelector('#dynamic-content').innerHTML = `
      <section class="tools-catalog" aria-labelledby="tools-catalog-title">
        <h1 class="sr-only" id="tools-catalog-title">Tools</h1>
        <div class="tools-catalog-controls">
          <nav class="tools-catalog-filters" aria-label="Filter tools by category">
            <button class="tool-button is-active" type="button" data-category-filter="all" aria-pressed="true">All <span>${catalog.length}</span></button>
            ${categories.map(category => `<button class="tool-button" type="button" data-category-filter="${category}" aria-pressed="false">${category} <span>${catalog.filter(entry => entry.category === category).length}</span></button>`).join('')}
          </nav>
          <label class="tools-search"><input type="search" placeholder="Search tools…" autocomplete="off" aria-label="Search tools"></label>
        </div>
        <p class="tools-results-summary" role="status" aria-live="polite"></p>
        <div class="tools-catalog-groups">
          ${categories.map(category => {
            const entries = catalog.filter(entry => entry.category === category);
            return `<section class="tool-category" data-category-section="${category}" aria-labelledby="category-${category.replaceAll(' ', '-').replaceAll('&', 'and')}">
              <header class="tool-category-heading"><h2 id="category-${category.replaceAll(' ', '-').replaceAll('&', 'and')}">${category}</h2><span></span><small>${String(entries.length).padStart(2, '0')}</small></header>
              <div class="tools-grid">${entries.map(card).join('')}</div>
            </section>`;
          }).join('')}
        </div>
        <p class="tools-empty" hidden>No tools match that search.</p>
      </section>`;

    const root = container.querySelector('.tools-catalog');
    const search = root.querySelector('input[type="search"]');
    const filters = [...root.querySelectorAll('[data-category-filter]')];
    const sections = [...root.querySelectorAll('[data-category-section]')];
    const empty = root.querySelector('.tools-empty');
    const summary = root.querySelector('.tools-results-summary');
    let selectedCategory = 'all';
    const updateCatalog = () => {
      const query = search.value.trim().toLocaleLowerCase();
      let visibleTools = 0;
      sections.forEach(section => {
        const category = section.dataset.categorySection;
        let sectionVisible = false;
        section.querySelectorAll('.tool-catalog-card').forEach(item => {
          const matchesCategory = selectedCategory === 'all' || selectedCategory === category;
          const matchesSearch = !query || item.dataset.searchable.toLocaleLowerCase().includes(query);
          const visible = matchesCategory && matchesSearch;
          item.hidden = !visible;
          sectionVisible ||= visible;
          if (visible) visibleTools += 1;
        });
        section.hidden = !sectionVisible;
      });
      empty.hidden = visibleTools !== 0;
      summary.textContent = query || selectedCategory !== 'all' ? `${visibleTools} tool${visibleTools === 1 ? '' : 's'} shown` : '';
    };
    filters.forEach(filter => filter.addEventListener('click', () => {
      selectedCategory = filter.dataset.categoryFilter;
      filters.forEach(button => {
        const active = button === filter;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      updateCatalog();
    }));
    search.addEventListener('input', updateCatalog);

    function typeToSearch(event) {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1 || event.key === ' ') return;

      const focused = document.activeElement;
      if (focused?.isContentEditable || focused?.matches('input, textarea, select, [role="textbox"], [role="combobox"]')) return;

      event.preventDefault();
      search.focus();
      search.value += event.key;
      updateCatalog();
    }

    window.addEventListener('keydown', typeToSearch);
    return () => window.removeEventListener('keydown', typeToSearch);
  }

  function renderToolView(container, toolId) {
    // Preserve the original sample URL after replacing it with the subnet tool.
    const savedChmodTab = toolId === 'cron-chmod' && window.readToolState().get('tab') === 'chmod';
    const canonicalId = savedChmodTab ? 'chmod' : toolId === 'sample_tool' ? 'subnet' : toolId === 'gothic' ? 'text' : toolId;
    const tool = window.portfolioTools.get(canonicalId);
    const title = tool ? tool.title : 'Tool not found';
    const toolSlug = TOOL_PAGE_SLUGS[canonicalId];
    const relatedGroup = [['base64', 'hash', 'encryption'], ['cron-chmod', 'chmod']]
      .find(group => group.includes(canonicalId));
    const related = (relatedGroup ?? []).filter(id => id !== canonicalId && window.portfolioTools.has(id));
    if (tool && toolSlug) {
      const toolUrl = `${SITE_ORIGIN}/tool-pages/${toolSlug}/`;
      applyPageMetadata({
        title: `${title} | Gabriel Yassin's Portfolio`,
        description: tool.description,
        url: toolUrl,
        canonical: toolUrl
      });
    } else {
      applyPageMetadata({
        title: `${title} | Gabriel Yassin's Portfolio`,
        canonical: null,
        robots: 'noindex'
      });
    }
    container.querySelector('#dynamic-content').innerHTML = `
      <div class="tool-page${tool?.pageClass ? ` ${tool.pageClass}` : ''}">
        <header class="tool-page-header">
          <h1>${title}</h1>
          <div class="tool-page-actions">
            ${tool && tool.share !== false ? '<button class="tool-button inverted-action-button" data-share-tool>Share tool</button>' : ''}
          </div>
        </header>
        <div class="tool-content-panel">
          <p class="tool-status tool-share-status" role="status" hidden></p>
          <label class="tool-label tool-share-fallback" hidden>Shareable link<textarea class="tool-control" readonly rows="2"></textarea></label>
          ${tool ? tool.render() : '<section class="tool-workspace"><p>This tool is unavailable.</p></section>'}
        </div>
        ${related.length ? `
          <nav class="tool-related-links" aria-label="Related tools">
            ${related.map(id => `<a href="tool-pages/${TOOL_PAGE_SLUGS[id]}/" data-tools-navigation="?tools=${id}">${window.portfolioTools.get(id).title}</a>`).join('')}
          </nav>` : ''}
        ${backLinkHTML('Back to Tools', '?tools', 'data-tools-navigation')}
      </div>
    `;
    if (tool) {
      const content = container.querySelector('#dynamic-content');
      const cleanup = tool.mount(content);
      if (typeof cleanup === 'function') unmountView = cleanup;
      const shareButton = content.querySelector('[data-share-tool]');
      shareButton?.addEventListener('click', () => {
        const status = content.querySelector('.tool-share-status');
        const fallback = content.querySelector('.tool-share-fallback');
        window.sharePortfolioTool(canonicalId, tool, status, fallback, shareButton);
      });
    }
  }

  // Loads the lightweight card manifest instead of every full post JSON.
  function loadProjects() {
    if (cachedProjects) {
      return Promise.resolve(cachedProjects);
    }

    return fetch('posts/index.json')
      .then(response => {
        if (!response.ok) {
          throw new Error(`Project index not found (HTTP ${response.status})`);
        }
        return response.json();
      })
      .then(manifest => {
        const projects = manifest.map(entry => ({
          id: entry.id,
          title: entry.title,
          description: entry.description,
          image: entry.cardImage,
          logo: entry.cardLogo,
          logoStyle: entry.cardLogoStyle,
          tags: entry.cardTags || [],
          flags: entry.flags || [],
          lastUpdated: entry.lastUpdated || null
        }));
        cachedProjects = projects;
        return projects;
      })
      .catch(error => ({ offline: true, error: error.message }));
  }

  function renderProjectsListView(container) {
    applyPageMetadata({
      title: "Gabriel Yassin's Portfolio — Developer, Hardware & Online Tools",
      description: DEFAULT_DESCRIPTION,
      url: `${SITE_ORIGIN}/`,
      canonical: `${SITE_ORIGIN}/`
    });

    const dynamicContent = document.getElementById('dynamic-content');
    dynamicContent.innerHTML = '<p style="padding: 40px; text-align: center;">Loading projects...</p>';

    loadProjects().then(projects => {
      if (getViewMode().mode !== 'projects') return;
      if (projects.offline) {
        const dynamicContent = document.getElementById('dynamic-content');
        dynamicContent.innerHTML = `
          <div class="error-box">
            <h2>Unable to load projects</h2>
            <p>You appear to be offline. Please check your internet connection.</p>
            <p><small>Error: ${projects.error}</small></p>
          </div>
        `;
        return;
      }
      const validProjects = projects.filter(p => p !== null);

      let html = `<div class="project-grid">`;

      validProjects.forEach(project => {
        if (!project.flags.includes('disabled')) {
          const projectSlug = slugifyTitle(project.title);
          html += `
            <div class="project" data-project-id="${project.id}" tabindex="0" role="button" aria-label="Open ${project.title}">
              <img src="${project.image}" alt="Project Image" width="400" height="200" loading="lazy" decoding="async">
              ${project.logo ? `<img class="project-logo" src="${project.logo}" alt="Project Logo" style="${project.logoStyle}">` : ''}
              ${project.flags.includes('in-progress') ? '<span class="in-progress-badge">In Progress</span>' : ''}
              <h3><a class="project-card-link" href="project-pages/${projectSlug}/" data-project-link="${project.id}">${project.title}</a></h3>
              <p>${project.description}</p>
              <div class="tags">
                ${project.tags.map(tag =>
                  tag.link
                    ? `<a href="${tag.link}" target="_blank">${tag.text}</a>`
                    : `<span>${tag.text}</span>`
                ).join('')}
              </div>
            </div>
          `;
        };
      });

      html += `</div>`;

      const dynamicContent = document.getElementById('dynamic-content');
      dynamicContent.innerHTML = html;

      setTimeout(() => {
        wireInteractions();
      }, 0);
    }).catch(error => {
      if (getViewMode().mode !== 'projects') return;
      console.error('Error loading project cards:', error);
      const dynamicContent = document.getElementById('dynamic-content');
      const isOffline = !navigator.onLine || error.message.includes('fetch');
      dynamicContent.innerHTML = `
        <div class="error-box">
          <h2>Unable to load projects</h2>
          <p>${isOffline ? 'You appear to be offline. Please check your internet connection.' : 'An error occurred while loading the projects.'}</p>
          <p><small>Error: ${error.message}</small></p>
        </div>
      `;
    });
  }

  function renderProjectView(container, projectId) {
    if (!container) {
      console.error('main-content element not found for rendering');
      return;
    }

    if (!loadedProjects[projectId]) {
      const dynamicContent = document.getElementById('dynamic-content');
      dynamicContent.innerHTML = LOADING_HTML;
      return;
    }

    const data = loadedProjects[projectId];
    updateMetaTags(data);

    const sections = (data.content || []).map((section, i) => Object.assign({}, section, { id: `sec-${i}` }));

    let html = `
<div class="project-detail">
        <div class="project-header">
          ${data.flags && data.flags.includes('hack-club') ? '<img src="assets/flag-orpheus-top.svg" alt="Hack Club Flag" class="hack-club-flag">' : ''}
          <div class="title-block">
            <h1>${data.title}</h1>
            <p class="project-subtitle">${data.subtitle}</p>
            <div class="project-links${data.links && data.links.length === 1 ? ' project-links--pair' : ''}">
              <button class="inverted-action-button" type="button" data-share-project="${projectId}" data-project-title="${encodeURIComponent(data.title)}" data-project-description="${encodeURIComponent(data.description || data.subtitle || '')}">Share</button>
              ${data.links ? data.links.map(link => `<a class="inverted-action-button" href="${link.href}" target="_blank">${link.text}</a>`).join('') : ''}
            </div>
          </div>
        </div>
    `;

    // Gallery strip (click through to the full gallery viewer) — replaces the old autoplay carousel
    if (data.gallery && data.gallery.length > 0) {
      const previewCount = computeGalleryPreviewCount();
      currentGalleryPreviewCount = previewCount;
      const preview = data.gallery.slice(0, previewCount);
      html += `<div class="gallery-strip">`;
      html += preview.map((img, i) => `
        <a href="?post=${projectId}&gallery&img=${i}" class="gallery-strip-item" data-gallery-index="${i}">
          <img src="${img.src}" alt="${img.alt || ''}" loading="lazy" decoding="async">
        </a>
      `).join('');
      if (data.gallery.length > previewCount) {
        html += `<a href="?post=${projectId}&gallery&img=0" class="gallery-strip-more" data-gallery-index="0">+${data.gallery.length - previewCount}</a>`;
      }
      html += `</div>`;
    }

    html += '<div class="project-content">';
    sections.forEach(section => {
      html += `<section class="project-section" id="${section.id}"><h2>${section.heading}</h2>`;

      if (section.text) {
        html += `<p>${processMarkdownText(section.text)}</p>`;
      }

      if (section.list) {
        html += `
          <ul class="feature-list">
            ${section.list.map(item => `<li>${processMarkdownText(item)}</li>`).join('')}
          </ul>
        `;
      }

      if (section.textAfter) {
        html += `<p>${processMarkdownText(section.textAfter)}</p>`;
      }

      html += `</section>`;
    });

    html += '</div>';
    if (data.lastUpdated) {
      html += `<p class="project-last-updated">Last updated ${data.lastUpdated}</p>`;
    }
    html += backLinkHTML('Back to Portfolio');
    html += '</div>';

    // Slim right-edge "tick marks" section nav — hover reveals the name, current section highlights on scroll
    if (sections.length > 0) {
      html += `
        <nav class="side-toc" aria-label="Section navigation">
          ${sections.map(s => `<a href="#${s.id}" class="side-toc-tick"><span class="side-toc-label">${s.heading}</span></a>`).join('')}
        </nav>
      `;
    }

    const dynamicContent = document.getElementById('dynamic-content');
    dynamicContent.innerHTML = html;

    setTimeout(() => {
      initializeSideToc();
      wireInteractions();
    }, 0);
  }

  // Highlights the tick for whichever section is currently in view
  function initializeSideToc() {
    const nav = document.querySelector('.side-toc');

    if (window._sideTocMoveHandler) {
      document.removeEventListener('mousemove', window._sideTocMoveHandler);
      window._sideTocMoveHandler = null;
    }

    if (!nav) return;

    const edgeZoneWidth = 90;
    window._sideTocMoveHandler = (e) => {
      const isNearEdge = e.clientX >= window.innerWidth - edgeZoneWidth;
      nav.classList.toggle('edge-hover', isNearEdge);
    };
    document.addEventListener('mousemove', window._sideTocMoveHandler);

    if (!('IntersectionObserver' in window)) return;

    const ticks = Array.from(nav.querySelectorAll('.side-toc-tick'));
    const sections = ticks.map(tick => document.querySelector(tick.getAttribute('href')));

    if (ticks.length > 0) {
      ticks[0].classList.add('is-active');
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const index = sections.indexOf(entry.target);
        if (index === -1) return;
        ticks.forEach(t => t.classList.remove('is-active'));
        ticks[index].classList.add('is-active');
      });
    }, { rootMargin: '-40% 0px -50% 0px' });

    sections.forEach(section => {
      if (section) observer.observe(section);
    });
  }

  function updateMetaTags(data) {
    const projectSlug = slugifyTitle(data.title);
    const canonical = projectSlug ? `${SITE_ORIGIN}/project-pages/${projectSlug}/` : `${SITE_ORIGIN}/`;
    const image = String(data.metaImage || DEFAULT_IMAGE).replace(/^https:\/\/gabibrawl\.github\.io\/Portfolio\//i, `${SITE_ORIGIN}/`);
    const isDisabled = Array.isArray(data.flags) && data.flags.includes('disabled');
    applyPageMetadata({
      title: data.metaTitle,
      description: data.description,
      image,
      url: data.metaUrl || canonical,
      canonical: isDisabled ? null : canonical,
      robots: isDisabled ? 'noindex, follow' : null
    });
  }

function wireInteractions() {
  const view = getViewMode();

  if (view.mode === 'projects') {
    const container = document.getElementById('dynamic-content');

    container.removeEventListener('click', handleProjectClick);
    container.removeEventListener('keydown', handleProjectKeydown);

    container.addEventListener('click', handleProjectClick);
    container.addEventListener('keydown', handleProjectKeydown);

    if (typeof wireProjectHoverInteractions === 'function') {
      wireProjectHoverInteractions();
    }
  } else if (view.mode === 'tools') {
    if (typeof wireToolCardHoverInteractions === 'function') {
      wireToolCardHoverInteractions();
    }
    wireProjectPageInteractions();
  } else {
    wireProjectPageInteractions();
  }
}

function handleProjectClick(e) {
  const card = e.target.closest('.project');
  if (!card) return;
  const projectLink = e.target.closest('.project-card-link');
  if (projectLink) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigateToProject(card.dataset.projectId);
    return;
  }
  if (!e.target.closest('a')) {
    const projectId = card.dataset.projectId;
    navigateToProject(projectId);
  }
}

function handleProjectKeydown(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.project');
  if (!card || e.target.closest('a')) return;
  e.preventDefault();
  navigateToProject(card.dataset.projectId);
}

  function navigateToProject(projectId) {
    if (!loadedProjects[projectId]) {
      const dynamicContent = document.getElementById('dynamic-content');
      dynamicContent.innerHTML = LOADING_HTML;

      fetch(`posts/post${projectId}.json`)
        .then(response => {
          if (!response.ok) throw new Error(`Project not found (HTTP ${response.status})`);
          return response.json();
        })
        .then(data => {
          if (data && data.title) {
            loadedProjects[projectId] = data;
            history.pushState({ projectId }, '', `?post=${projectId}`);
            renderContent();
            wireInteractions();
            if (window.innerWidth <= CONFIG.MOBILE_BREAKPOINT) {
              const mainContent = document.getElementById('main-content');
              if (mainContent) {
                mainContent.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }
          } else {
            setRobotsDirective('noindex');
            setCanonicalUrl(null);
            const dynamicContent = document.getElementById('dynamic-content');
            dynamicContent.innerHTML = ERROR_HTML('Invalid project data format');
          }
        })
        .catch(error => {
          console.error('Error loading project:', error);
          setRobotsDirective('noindex');
          setCanonicalUrl(null);
          const dynamicContent = document.getElementById('dynamic-content');
          const isOffline = !navigator.onLine || error.message.includes('fetch') || error.message.includes('network');
          dynamicContent.innerHTML = ERROR_HTML(
            isOffline
              ? 'You appear to be offline. Please check your internet connection to view this project.'
              : `Error loading project: ${error.message}`
          );
        });
    } else {
      history.pushState({ projectId }, '', `?post=${projectId}`);
      renderContent();
      wireInteractions();
      if (window.innerWidth <= CONFIG.MOBILE_BREAKPOINT) {
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
          mainContent.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  }

function wireProjectPageInteractions() {
  const container = document.getElementById('dynamic-content');

  container.removeEventListener('click', handleProjectPageClick);
  container.addEventListener('click', handleProjectPageClick);
}

function handleProjectPageClick(e) {
  const shareButton = e.target.closest('[data-share-project]');
  if (shareButton) {
    e.preventDefault();
    shareProject(
      shareButton.dataset.shareProject,
      decodeURIComponent(shareButton.dataset.projectTitle),
      decodeURIComponent(shareButton.dataset.projectDescription),
      shareButton
    );
    return;
  }

  const toolsNavigation = e.target.closest('[data-tools-navigation]');
  if (toolsNavigation) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState(null, '', toolsNavigation.dataset.toolsNavigation || toolsNavigation.getAttribute('href'));
    renderContent();
    wireInteractions();
    if (toolsNavigation.matches('.tool-catalog-card') && window.innerWidth <= CONFIG.MOBILE_BREAKPOINT) {
      document.querySelector('#main-content .title-container')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    return;
  }

  const backLink = e.target.closest('.back-link');
  if (backLink) {
    e.preventDefault();
    history.pushState(null, '', window.location.pathname);
    renderContent();
    wireInteractions();
    return;
  }

  const galleryItem = e.target.closest('.gallery-strip-item, .gallery-strip-more');
  if (galleryItem) {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('post');
    const imgIndex = galleryItem.dataset.galleryIndex || 0;
    history.pushState(null, '', `?post=${projectId}&gallery&img=${imgIndex}`);
    renderContent();
    wireInteractions();
  }
}

async function shareProject(projectId, title, description, button) {
  const url = new URL(window.location.href);
  url.search = `?post=${encodeURIComponent(projectId)}`;
  url.hash = '';
  const shareData = { title, text: description, url: url.href };

  const originalLabel = button.textContent;
  const feedback = (label) => {
    button.textContent = label;
    button.setAttribute('aria-label', `${originalLabel}: ${label}`);
    setTimeout(() => {
      button.textContent = originalLabel;
      button.removeAttribute('aria-label');
    }, 1800);
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      feedback('Shared');
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(url.href);
    feedback('Link copied');
  } catch (error) {
    window.prompt('Copy this project link:', url.href);
  }
}

function processMarkdownText(text) {
  let processed = text.replace(/\n\n/g, '</p><p>');

  processed = processed.replace(/__(.*?)__/g, '<u>$1</u>');
  processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  processed = processed.replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');
  processed = processed.replace(/(?<!_)_([^_]+?)_(?!_)/g, '<em>$1</em>');
  processed = processed.replace(/~~(.*?)~~/g, '<del>$1</del>');
  processed = processed.replace(/`([^`]+?)`/g, '<code>$1</code>');
  processed = processed.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');
  processed = processed.replace(/\n/g, '<br>');

  return processed;
}

  window.renderContent = renderContent;
  window.wireInteractions = wireInteractions;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.source === 'service-worker' && event.data?.type === 'debug') {
        if (event.data.message === 'cache-progress') {
          const { completed, total, url } = event.data.data;
          window.terminalUpdateProgress?.(`[${completed}/${total}] ✓ Cached: ${url}`);
        }
        if (event.data.message === 'cache-complete') {
          window.terminalUpdateProgress?.('Asset caching complete!');
        }
        console.log('[SW debug]', event.data.message, event.data.data || '');
      }
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      console.log('[SW debug] controller changed', navigator.serviceWorker.controller?.scriptURL || 'no controller');
    });

    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('Service Worker registered with scope:', registration.scope);
        console.log('[SW debug] page controlled:', !!navigator.serviceWorker.controller);
      })
      .catch(error => {
        console.log('Service Worker registration failed:', error);
      });
  }

})();
