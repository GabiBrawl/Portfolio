(function () {
  'use strict';

  const viewerModule = new URL('./viewer.mjs', document.currentScript.src).href;
  const formats = ['stl', 'obj', 'ply', 'glb', 'gltf'];

  function render() {
    return `
      <section class="tool-workspace model-tool" aria-label="Model viewer">
        <div class="tool-toolbar model-toolbar">
          <div class="model-actions">
            <button type="button" class="tool-button tool-button-primary" data-model-open>Open model</button>
            <input type="file" accept="${formats.map(format => '.' + format).join(',')}" hidden>
            <button type="button" class="tool-button" data-model-sample>Load sample</button>
          </div>
          <p class="tool-workspace-note">STL, OBJ, PLY, GLB, glTF</p>
        </div>
        <p class="tool-status model-status" role="status" hidden></p>
        <div class="model-layout">
          <div class="model-stage">
            <canvas tabindex="0" aria-label="Interactive 3D viewport" aria-describedby="model-controls-help"></canvas>
            <p class="model-placeholder" data-model-placeholder>Loading 3D viewer…</p>
            <p class="model-drop-prompt" aria-hidden="true">Drop a model to open it</p>
          </div>
          <aside class="model-inspector" aria-label="Model inspector">
            <section>
              <h2 class="tool-pane-title">Model</h2>
              <p class="model-name" data-model-name>—</p>
              <dl class="model-details">
                <div><dt>Format</dt><dd data-model-format>—</dd></div>
                <div><dt>Vertices</dt><dd data-model-vertices>—</dd></div>
                <div><dt>Triangles</dt><dd data-model-triangles>—</dd></div>
                <div><dt>Size · X × Y × Z</dt><dd data-model-size>—</dd></div>
              </dl>
            </section>
            <section data-model-controls inert>
              <h2 class="tool-pane-title">View</h2>
              <label class="model-view-label">
                Angle
                <select class="tool-control" data-model-angle>
                  <option value="iso">Isometric</option>
                  <option value="front">Front</option>
                  <option value="top">Top</option>
                  <option value="right">Right</option>
                  <option value="custom" disabled>Custom</option>
                </select>
              </label>
              <div class="model-actions model-display-options">
                <button type="button" class="tool-button" data-model-wire aria-pressed="false">Wireframe</button>
                <button type="button" class="tool-button" data-model-grid aria-pressed="true">Grid</button>
              </div>
              <button type="button" class="tool-button model-fit" data-model-fit>Fit model</button>
            </section>
          </aside>
        </div>
        <div class="tool-footer model-footer">
          <p id="model-controls-help">Drag to orbit<span class="model-mouse-help"> · Right-drag to pan · Scroll to zoom · Arrow keys and + / − also work</span><span class="model-touch-help"> · Two-finger drag to pan · Pinch to zoom</span></p>
          <p>Files stay on your device</p>
        </div>
      </section>`;
  }

  function mount(container) {
    const root = container.querySelector('.model-tool');
    const input = root.querySelector('input[type="file"]');
    const canvas = root.querySelector('canvas');
    const controls = root.querySelector('[data-model-controls]');
    const placeholder = root.querySelector('[data-model-placeholder]');
    const status = root.querySelector('.model-status');
    const wire = root.querySelector('[data-model-wire]');
    const grid = root.querySelector('[data-model-grid]');
    const angle = root.querySelector('[data-model-angle]');
    const events = new AbortController();
    const options = { signal: events.signal };
    const number = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 5 });
    const integer = new Intl.NumberFormat();
    let viewer;
    let requestId = 0;
    let dragDepth = 0;

    function displayStatus(message, error = false) {
      status.hidden = !message;
      status.textContent = message;
      status.classList.toggle('is-error', error);
    }

    const ready = import(viewerModule).then(({ createViewer }) => {
      if (events.signal.aborted) return;
      viewer = createViewer(canvas, {
        onOrbit: () => { angle.value = 'custom'; },
        onContextChange: lost => {
          placeholder.textContent = 'Graphics paused. The viewer will resume when WebGL is restored.';
          placeholder.hidden = !lost;
          controls.inert = lost;
        }
      });
      return viewer;
    }).catch(error => {
      if (events.signal.aborted) return;
      placeholder.textContent = 'The 3D viewer could not start.';
      displayStatus(error.message || 'The 3D viewer could not start.', true);
    });

    async function open(file) {
      const current = ++requestId;
      const name = file ? file.name : 'Flanged bearing housing';
      const format = file ? name.split('.').pop().toLowerCase() : 'sample';
      let model;

      try {
        if (file && (!name.includes('.') || !formats.includes(format))) {
          throw new Error('Choose an STL, OBJ, PLY, GLB, or glTF file.');
        }
        if (file && !file.size) {
          throw new Error('Choose a non-empty model file.');
        }
        displayStatus(file ? `Opening ${name}…` : '');
        const active = await ready;
        if (!active || current !== requestId) return;

        if (file) {
          const data = await file.arrayBuffer();
          if (current !== requestId) return;
          model = await active.parse(data, format);
        } else {
          model = active.sample();
        }
        if (current !== requestId) return;

        const stats = active.show(model);
        model = null;
        angle.value = 'iso';
        placeholder.hidden = true;
        controls.inert = false;
        root.querySelector('[data-model-name]').textContent = name;
        root.querySelector('[data-model-format]').textContent = file ? format.toUpperCase() : 'Built-in sample';
        root.querySelector('[data-model-vertices]').textContent = integer.format(stats.vertices);
        root.querySelector('[data-model-triangles]').textContent = integer.format(stats.triangles);
        const unit = format === 'glb' || format === 'gltf' ? 'm' : 'units';
        root.querySelector('[data-model-size]').textContent = stats.size.map(value => number.format(value)).join(' × ') + ' ' + unit;
        displayStatus('');
      } catch (error) {
        if (current === requestId) {
          const message = error.message || 'The model could not be opened.';
          const memoryError = /out of memory|allocation failed|invalid (?:array buffer|typed array|string) length/i.test(message);
          displayStatus(memoryError ? 'This model exceeds the memory or data-size limits of your browser.' : message, true);
        }
      } finally {
        if (model) viewer.disposeModel(model);
      }
    }

    function toggle(button, apply) {
      const enabled = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(enabled));
      apply(enabled);
    }

    root.querySelector('[data-model-open]').addEventListener('click', () => input.click(), options);
    root.querySelector('[data-model-sample]').addEventListener('click', () => open(), options);
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (file) open(file);
      input.value = '';
    }, options);
    angle.addEventListener('change', () => viewer.setView(angle.value), options);
    wire.addEventListener('click', () => toggle(wire, viewer.setWireframe), options);
    grid.addEventListener('click', () => toggle(grid, viewer.setGrid), options);
    root.querySelector('[data-model-fit]').addEventListener('click', () => viewer.fit(), options);

    root.addEventListener('dragenter', event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      dragDepth += 1;
      root.classList.add('is-dragging');
    }, options);
    root.addEventListener('dragover', event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }, options);
    root.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) root.classList.remove('is-dragging');
    }, options);
    root.addEventListener('drop', event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      dragDepth = 0;
      root.classList.remove('is-dragging');
      if (event.dataTransfer.files.length === 1) open(event.dataTransfer.files[0]);
      else displayStatus('Drop one model file at a time.', true);
    }, options);

    open();
    return () => {
      ++requestId;
      events.abort();
      viewer?.dispose();
    };
  }

  window.portfolioTools.set('model-viewer', {
    title: '3D Model Viewer',
    description: 'Open STL, OBJ, PLY, GLB, and glTF files locally and inspect them in 3D.',
    pageClass: 'compact-tool-page',
    render,
    mount
  });
})();
