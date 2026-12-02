(function () {
  'use strict';

  const mmFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const milFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let shareState = {};

  function formatWidth(value, scale, formatter) {
    // Round up so the displayed minimum never falls below the calculated width.
    if (value >= Number.MAX_SAFE_INTEGER / scale) {
      return value.toLocaleString();
    }
    return formatter.format(Math.ceil(value * scale) / scale);
  }

  function renderStepper(id, label, name, step, unit) {
    return `
      <div class="pcb-trace-field">
        <label for="pcb-${id}">${label}</label>
        <div class="pcb-trace-stepper">
          <button type="button" class="tool-button" data-step="-1" aria-label="Decrease ${name} by ${step} ${unit}">←</button>
          <input id="pcb-${id}" data-pcb-${id} data-increment="${step}" type="number" step="any" inputmode="decimal" aria-describedby="pcb-trace-error">
          <button type="button" class="tool-button" data-step="1" aria-label="Increase ${name} by ${step} ${unit}">→</button>
        </div>
      </div>`;
  }

  window.portfolioTools.set('pcb-trace', {
    title: 'PCB Trace Width Calculator',
    description: 'Estimate internal and external PCB trace widths in mm and mils using the IPC-2221 equation.',
    pageClass: 'compact-tool-page',
    getShareState: () => shareState,
    render: () => `
      <section class="tool-workspace pcb-trace-tool" aria-label="IPC-2221 trace width calculator">
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="pcb-input-title">
            <h2 class="tool-pane-title" id="pcb-input-title">Trace inputs</h2>
            <div class="tool-form pcb-trace-inputs">
              ${renderStepper('current', 'Current (A)', 'current', 0.1, 'A')}
              <label>Copper weight (oz/ft²)
                <select data-pcb-copper>
                  <option value="1">1 oz (≈ 35 µm)</option>
                  <option value="2">2 oz (≈ 70 µm)</option>
                </select>
              </label>
              ${renderStepper('rise', 'Allowable temperature rise (°C)', 'temperature rise', 0.5, '°C')}
            </div>
            <p class="tool-error" id="pcb-trace-error" role="alert" hidden></p>
          </section>
          <section class="tool-pane" aria-labelledby="pcb-result-title">
            <h2 class="tool-pane-title" id="pcb-result-title">Estimated minimum widths</h2>
            <figure class="pcb-trace-figure" aria-hidden="true" hidden>
              <div class="pcb-trace-board">
                <div class="pcb-trace-layer pcb-trace-layer-external">
                  <div class="pcb-trace-substrate">
                    <div class="pcb-trace-channel">
                      <div class="pcb-trace-copper" data-pcb-external><span class="pcb-trace-dimension"></span></div>
                    </div>
                  </div>
                  <div class="pcb-trace-layer-label">
                    <span>External <small>Top layer</small></span>
                    <strong data-pcb-diagram-mm></strong>
                    <small data-pcb-diagram-mils></small>
                  </div>
                </div>
                <div class="pcb-trace-layer pcb-trace-layer-internal">
                  <div class="pcb-trace-substrate">
                    <div class="pcb-trace-channel">
                      <div class="pcb-trace-copper" data-pcb-internal><span class="pcb-trace-dimension"></span></div>
                    </div>
                  </div>
                  <div class="pcb-trace-layer-label">
                    <span>Internal <small>Inner layer</small></span>
                    <strong data-pcb-diagram-mm></strong>
                    <small data-pcb-diagram-mils></small>
                  </div>
                </div>
              </div>
              <figcaption class="pcb-trace-caption">Arrows show the width of each copper trace.</figcaption>
            </figure>
            <div aria-live="polite" aria-atomic="true">
              <table class="pcb-trace-results" aria-labelledby="pcb-result-title">
                <thead><tr><th scope="col">Layer</th><th scope="col">mm</th><th scope="col">mils</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Internal</th><td data-pcb-width></td><td data-pcb-width></td></tr>
                  <tr><th scope="row">External</th><td data-pcb-width></td><td data-pcb-width></td></tr>
                </tbody>
              </table>
            </div>
            <details class="tool-details pcb-trace-method">
              <summary>IPC-2221 calculation</summary>
              <p class="tool-workspace-note">Current = k × ΔT<sup>0.44</sup> × area<sup>0.725</sup>. Use k = 0.024 for internal layers and 0.048 for external layers. Area is in square mils. Width is area divided by nominal copper thickness.</p>
            </details>
          </section>
        </div>
        <p class="tool-footer tool-workspace-note">Actual temperature rise depends on the board stackup, nearby copper, and airflow. Fabrication minimums still apply.</p>
      </section>`,
    mount(container) {
      const root = container.querySelector('.pcb-trace-tool');
      const current = root.querySelector('[data-pcb-current]');
      const copper = root.querySelector('[data-pcb-copper]');
      const rise = root.querySelector('[data-pcb-rise]');
      const output = root.querySelectorAll('[data-pcb-width]');
      const figure = root.querySelector('.pcb-trace-figure');
      const internalTrace = root.querySelector('[data-pcb-internal]');
      const externalTrace = root.querySelector('[data-pcb-external]');
      const [externalMm, internalMm] = figure.querySelectorAll('[data-pcb-diagram-mm]');
      const [externalMils, internalMils] = figure.querySelectorAll('[data-pcb-diagram-mils]');
      const error = root.querySelector('#pcb-trace-error');
      const params = window.readToolState();

      for (const [field, key, fallback] of [[current, 'current', '1'], [rise, 'rise', '10']]) {
        field.value = params.get(key) || fallback;
        if (!(field.valueAsNumber > 0)) field.value = fallback;
      }
      copper.value = params.get('copper') === '2' ? '2' : '1';

      function update() {
        const amps = current.valueAsNumber;
        const temperature = rise.valueAsNumber;
        const weight = Number(copper.value);
        const invalidCurrent = !(amps > 0);
        const invalidRise = !(temperature > 0);
        current.setAttribute('aria-invalid', String(invalidCurrent));
        rise.setAttribute('aria-invalid', String(invalidRise));

        try {
          const { internal, external } = window.calculateTraceWidths(amps, weight, temperature);
          const widths = [
            formatWidth(internal.mm, 1000, mmFormat), formatWidth(internal.mils, 100, milFormat),
            formatWidth(external.mm, 1000, mmFormat), formatWidth(external.mils, 100, milFormat)
          ];
          output.forEach((cell, index) => { cell.textContent = widths[index]; });

          // Use the same scale for either copper weight so changing it resizes the traces.
          const scale = 2 ** Math.ceil(Math.log2(internal.mm * weight) + 0.25);
          internalTrace.style.width = `${100 * (internal.mm / scale)}%`;
          externalTrace.style.width = `${100 * (external.mm / scale)}%`;
          const [innerMm, innerMils, outerMm, outerMils] = widths;
          internalMm.textContent = `${innerMm} mm`;
          internalMils.textContent = `${innerMils} mils`;
          externalMm.textContent = `${outerMm} mm`;
          externalMils.textContent = `${outerMils} mils`;
          figure.hidden = false;
          error.hidden = true;
          shareState = { current: amps, copper: weight, rise: temperature };
        } catch (exception) {
          output.forEach(cell => { cell.textContent = '—'; });
          figure.hidden = true;
          error.textContent = exception.message;
          error.hidden = false;
          shareState = {};
        }
      }

      const inputs = root.querySelector('.pcb-trace-inputs');
      inputs.querySelectorAll('.pcb-trace-stepper').forEach(stepper => {
        const field = stepper.querySelector('input');
        const increment = Number(field.dataset.increment);

        function changeValue(direction) {
          const value = Math.max(0, field.valueAsNumber || 0);
          const next = Number((value + direction * increment).toPrecision(15));
          if (next <= 0 || next === value) return;
          field.valueAsNumber = next;
          update();
        }

        stepper.querySelectorAll('[data-step]').forEach(button => {
          button.addEventListener('click', () => changeValue(Number(button.dataset.step)));
        });
        field.addEventListener('keydown', event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          changeValue(event.key === 'ArrowUp' ? 1 : -1);
        });
      });
      inputs.addEventListener('input', update);
      update();
    }
  });
})();
