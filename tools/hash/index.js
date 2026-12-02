(function () {
  'use strict';

  const MAX_FILE_SIZE = 100 * 1024 * 1024;
  const state = { algorithm: 'SHA-256', mode: 'text', sharedHash: null };
  const formatSize = bytes => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(bytes < 1024 ? 1 : 0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

  window.portfolioTools.set('hash', {
    title: 'Hash Generator',
    pageClass: 'compact-tool-page hash-page',
    description: 'Create SHA checksums for text or local files without uploading them.',
    getShareState: () => ({ algorithm: state.algorithm, mode: state.mode }),
    render: () => `
      <section class="tool-workspace hash-tool">
        <div class="tool-toolbar">
          <div class="tool-button-group" role="group" aria-label="Input type">
            <button class="tool-button" type="button" data-mode="text" aria-pressed="true" aria-controls="hash-text-source">Text</button>
            <button class="tool-button" type="button" data-mode="file" aria-pressed="false" aria-controls="hash-file-source">File</button>
          </div>
          <label class="hash-algorithm">Algorithm<select name="algorithm" form="hash-form" class="tool-control">${window.hashAlgorithms.map(algorithm => `<option value="${algorithm}">${algorithm}${algorithm === 'SHA-1' ? ' (legacy)' : ''}</option>`).join('')}</select></label>
        </div>
        <div class="tool-grid">
          <form id="hash-form" class="tool-pane hash-form">
            <div id="hash-text-source" data-text-source>
              <label class="tool-pane-title" for="hash-text">Text to hash</label>
              <textarea id="hash-text" name="text" class="tool-control hash-editor" maxlength="1000000" spellcheck="false" placeholder="Type or paste text…" aria-describedby="hash-byte-count"></textarea>
              <p id="hash-byte-count" class="hash-note" data-text-count>0 UTF-8 bytes</p>
            </div>
            <div id="hash-file-source" data-file-source hidden>
              <span class="tool-pane-title">File to hash</span>
              <button class="hash-drop" type="button" data-drop aria-describedby="hash-file-info">
                <span class="hash-drop-icon" aria-hidden="true">↓</span>
                <strong data-browse-label>Choose a file</strong>
                <span class="hash-note">or drop it here</span>
              </button>
              <input name="file" type="file" hidden>
              <p id="hash-file-info" class="hash-note" data-file-name aria-live="polite">Up to 100 MB</p>
            </div>
            <p class="tool-error" data-error role="alert" hidden></p>
            <div class="hash-actions">
              <button class="tool-button tool-button-primary" type="submit" aria-keyshortcuts="Control+Enter Meta+Enter">Generate hash</button>
              <button class="tool-text-button" type="button" data-clear disabled>Clear</button>
            </div>
          </form>
          <section class="tool-pane" aria-labelledby="hash-result-title">
            <h2 class="tool-pane-title" id="hash-result-title">Checksum</h2>
            <div class="hash-result-body">
              <p class="hash-empty" data-empty>Generate a hash to see the checksum here.</p>
              <textarea class="hash-output" data-output readonly aria-label="Hexadecimal checksum" spellcheck="false" hidden></textarea>
            </div>
            <div class="hash-actions hash-result-actions">
              <div class="tool-button-group" role="group" aria-label="Checksum format">
                <button class="tool-button" type="button" data-format="hex" aria-pressed="true">Hex</button>
                <button class="tool-button" type="button" data-format="base64" aria-pressed="false">Base64</button>
              </div>
              <button class="tool-button" type="button" data-copy disabled>Copy hash</button>
            </div>
            <p class="hash-note hash-status" data-status role="status"></p>
          </section>
        </div>
        <footer class="tool-footer hash-note"><span>Text and files stay on your device.</span><span><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> to generate</span></footer>
      </section>`,
    mount(container) {
      const params = window.readToolState();
      if (window.location.hash !== state.sharedHash) {
        if (params.has('algorithm')) { try { state.algorithm = window.validateHashAlgorithm(params.get('algorithm')); } catch {} }
        if (['text', 'file'].includes(params.get('mode'))) state.mode = params.get('mode');
        state.sharedHash = window.location.hash;
      }
      const root = container.querySelector('.hash-tool');
      const find = selector => root.querySelector(selector);
      const form = find('form');
      const { algorithm, text, file } = form.elements;
      const textSource = find('[data-text-source]');
      const fileSource = find('[data-file-source]');
      const drop = find('[data-drop]');
      const clear = find('[data-clear]');
      const copy = find('[data-copy]');
      const submit = find('[type="submit"]');
      const error = find('[data-error]');
      const empty = find('[data-empty]');
      const output = find('[data-output]');
      const status = find('[data-status]');
      const modeButtons = root.querySelectorAll('[data-mode]');
      const formatButtons = root.querySelectorAll('[data-format]');
      const encoder = new TextEncoder();
      let selectedFile = null;
      let format = 'hex';
      let result = null;
      let generation = 0;
      algorithm.value = state.algorithm;

      function updateInput() {
        textSource.hidden = state.mode !== 'text';
        fileSource.hidden = state.mode !== 'file';
        clear.disabled = state.mode === 'text' ? !text.value : !selectedFile;
        modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
      }

      function updateResult(message = 'Generate a hash to see the checksum here.') {
        empty.hidden = Boolean(result);
        empty.textContent = message;
        output.hidden = !result;
        output.value = result?.[format] ?? '';
        output.setAttribute('aria-label', format === 'hex' ? 'Hexadecimal checksum' : 'Base64 checksum');
        copy.disabled = !result;
      }

      function resetResult() {
        generation += 1;
        result = null;
        error.hidden = true;
        status.textContent = '';
        submit.disabled = false;
        submit.textContent = 'Generate hash';
        updateResult();
      }

      function updateText() {
        find('[data-text-count]').textContent = `${encoder.encode(text.value).length.toLocaleString()} UTF-8 bytes`;
        resetResult();
        updateInput();
      }

      function setFile(nextFile) {
        selectedFile = nextFile;
        find('[data-browse-label]').textContent = nextFile ? 'Replace file' : 'Choose a file';
        find('[data-file-name]').textContent = nextFile ? `${nextFile.name} · ${formatSize(nextFile.size)}` : 'Up to 100 MB';
        resetResult();
        updateInput();
      }

      modeButtons.forEach(button => button.addEventListener('click', () => {
        if (state.mode === button.dataset.mode) return;
        state.mode = button.dataset.mode;
        resetResult();
        updateInput();
      }));
      formatButtons.forEach(button => button.addEventListener('click', () => {
        format = button.dataset.format;
        formatButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
        status.textContent = '';
        if (result) updateResult();
      }));

      text.addEventListener('input', updateText);
      algorithm.addEventListener('change', () => {
        state.algorithm = algorithm.value;
        resetResult();
      });
      drop.addEventListener('click', () => file.click());
      file.addEventListener('change', () => {
        if (file.files[0]) setFile(file.files[0]);
        file.value = '';
      });
      drop.addEventListener('dragover', event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        drop.classList.add('is-dragging');
      });
      drop.addEventListener('dragleave', event => {
        if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging');
      });
      drop.addEventListener('drop', event => {
        event.preventDefault();
        drop.classList.remove('is-dragging');
        if (event.dataTransfer.files.length === 1) setFile(event.dataTransfer.files[0]);
        else {
          error.textContent = 'Drop one file at a time.';
          error.hidden = false;
        }
      });

      root.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
        event.preventDefault();
        if (!submit.disabled) form.requestSubmit();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        resetResult();
        const currentGeneration = generation;
        const inputFile = state.mode === 'file' ? selectedFile : null;
        try {
          if (state.mode === 'file' && !inputFile) throw new Error('Choose a file to hash.');
          if (inputFile?.size > MAX_FILE_SIZE) throw new Error('Choose a file up to 100 MB.');
          const selectedAlgorithm = window.validateHashAlgorithm(algorithm.value);
          submit.disabled = true;
          submit.textContent = 'Hashing…';
          updateResult('Calculating checksum…');
          status.textContent = 'Calculating checksum.';
          const data = inputFile ? await inputFile.arrayBuffer() : text.value;
          if (currentGeneration !== generation) return;
          const checksum = await window.digest(data, selectedAlgorithm);
          if (currentGeneration !== generation) return;
          result = checksum;
          updateResult();
          status.textContent = `${result.algorithm} checksum ready.`;
        } catch (exception) {
          if (currentGeneration !== generation) return;
          updateResult();
          status.textContent = '';
          error.textContent = exception.message || 'Could not generate the hash.';
          error.hidden = false;
        } finally {
          if (currentGeneration === generation) {
            submit.disabled = false;
            submit.textContent = 'Generate hash';
          }
        }
      });
      copy.addEventListener('click', () => window.copyToolText(output.value, status, output));
      clear.addEventListener('click', () => {
        if (state.mode === 'text') {
          text.value = '';
          updateText();
          text.focus();
        } else {
          setFile(null);
          drop.focus();
        }
      });
      updateText();
      return () => { generation += 1; };
    }
  });
})();
