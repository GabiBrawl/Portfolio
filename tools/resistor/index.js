(function () {
  'use strict';

  const { bandOptions, decode, encode, formats, units, tolerances, coefficients } = window.resistorCalculator;
  const paints = {
    black: '#191919', brown: '#79462f', red: '#c72e32', orange: '#ed791e',
    yellow: '#f1cc26', green: '#27844c', blue: '#245db7', violet: '#8646a0',
    gray: '#777', white: '#f8f7f1', gold: '#b68b32', silver: '#adbac1', pink: '#e997b4'
  };
  const name = color => color[0].toUpperCase() + color.slice(1);
  const options = (values, label = value => value) => values.map(value =>
    `<option value="${value}">${label(value)}</option>`).join('');
  const defaults = {
    3: ['brown', 'black', 'red'],
    4: ['brown', 'black', 'red', 'gold'],
    5: ['brown', 'black', 'black', 'brown', 'brown'],
    6: ['brown', 'black', 'black', 'brown', 'brown', 'brown']
  };
  const state = { mode: 'decode', count: 4, bands: defaults[4], value: '1', unit: 'kΩ', tolerance: 'gold', coefficient: 'brown' };
  let sharedHash;

  function restore() {
    if (sharedHash === window.location.hash) return;
    sharedHash = window.location.hash;
    const params = window.readToolState();
    const count = Number(params.get('count'));
    if (!formats.includes(count)) return;
    state.count = count;
    state.mode = params.get('mode') === 'encode' ? 'encode' : 'decode';
    const colors = params.get('bands')?.split(',') || [];
    const allowed = bandOptions(count);
    state.bands = colors.length === count && allowed.every(([, choices], index) => choices.includes(colors[index]))
      ? colors : defaults[count];
    const result = decode(state.bands);
    state.value = result.value;
    state.unit = result.unit;
    if (count >= 4) state.tolerance = state.bands[count === 4 ? 3 : 4];
    if (count === 6) state.coefficient = state.bands[5];
    if (state.mode === 'encode' && params.has('value')) state.value = params.get('value').slice(0, 40);
    if (state.mode === 'encode' && Object.hasOwn(units, params.get('unit'))) state.unit = params.get('unit');
    if (state.mode === 'encode' && Object.hasOwn(tolerances, params.get('tolerance'))) state.tolerance = params.get('tolerance');
    if (state.mode === 'encode' && Object.hasOwn(coefficients, params.get('coefficient'))) state.coefficient = params.get('coefficient');
  }

  window.portfolioTools.set('resistor', {
    title: 'Resistor Color Codes',
    pageClass: 'resistor-page',
    description: 'Read a resistor’s color bands or find the bands for a resistance value.',
    getShareState: () => ({
      mode: state.mode, count: state.count, bands: state.bands.join(','),
      ...(state.mode === 'encode' && { value: state.value, unit: state.unit, tolerance: state.tolerance, coefficient: state.coefficient })
    }),
    render: () => `
      <section class="tool-workspace resistor-tool">
        <div class="resistor-toolbar">
          <div class="resistor-modes" role="group" aria-label="Conversion">
            <button type="button" class="tool-button" data-mode="decode">Bands to value</button>
            <button type="button" class="tool-button" data-mode="encode">Value to bands</button>
          </div>
          <label class="resistor-count"><span class="sr-only">Band count</span><select class="tool-control" data-count>${options(formats, count => count + ' bands')}</select></label>
        </div>
        <div class="resistor-results" data-result>
          <div class="resistor-illustration" aria-hidden="true"><div class="resistor-preview" data-preview></div></div>
          <div class="resistor-reading" aria-live="polite" aria-atomic="true">
            <h2 data-resistance></h2>
            <p data-specs></p>
            <p id="resistor-error" class="tool-error" hidden></p>
          </div>
        </div>
        <div class="tool-form" data-bands></div>
        <div data-value-fields hidden>
          <div class="tool-form">
            <label>Resistance<input data-value type="text" inputmode="decimal" maxlength="40" aria-describedby="resistor-error"></label>
            <label>Unit<select data-unit>${options(Object.keys(units))}</select></label>
            <label data-tolerance-field>Tolerance<select class="tool-control" data-tolerance>${options(Object.keys(tolerances), color => `±${tolerances[color]}%`)}</select></label>
            <label data-coefficient-field>Temperature coefficient<select class="tool-control" data-coefficient>${options(Object.keys(coefficients), color => `${coefficients[color]} ppm/°C`)}</select></label>
          </div>
        </div>
        <ol class="resistor-color-list" data-colors hidden></ol>
      </section>`,
    mount(container) {
      restore();
      const find = key => container.querySelector(`[data-${key}]`);
      const modes = container.querySelectorAll('[data-mode]');
      const count = find('count'), bandFields = find('bands'), colors = find('colors');
      const value = find('value'), unit = find('unit'), tolerance = find('tolerance'), coefficient = find('coefficient');
      const error = container.querySelector('#resistor-error');
      const preview = find('preview'), resistance = find('resistance'), specs = find('specs');

      function renderFields() {
        modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
        count.value = state.count;
        bandFields.hidden = state.mode !== 'decode';
        find('value-fields').hidden = state.mode !== 'encode';
        find('tolerance-field').hidden = state.count === 3;
        find('coefficient-field').hidden = state.count !== 6;
        value.value = state.value;
        unit.value = state.unit;
        tolerance.value = state.tolerance;
        coefficient.value = state.coefficient;
        bandFields.innerHTML = bandOptions(state.count).map(([label, colors], index) =>
          `<label>${label}<span class="resistor-color-field"><span class="resistor-swatch" aria-hidden="true"></span><select data-band="${index}">${options(colors, name)}</select></span></label>`).join('');
        bandFields.querySelectorAll('select').forEach((select, index) => {
          select.value = state.bands[index];
        });
        update();
      }

      function update() {
        try {
          if (state.mode === 'encode') {
            state.bands = encode(state.value, state.unit, state.count, state.tolerance, state.coefficient);
          }
          const decoded = decode(state.bands);
          resistance.textContent = `${decoded.value} ${decoded.unit}`;
          specs.textContent = `±${decoded.tolerance}% tolerance`
            + (decoded.coefficient === null ? '' : ` · ${decoded.coefficient} ppm/°C`);
          colors.hidden = state.mode !== 'encode';
          if (state.mode === 'encode') {
            colors.innerHTML = state.bands.map(color =>
              `<li><span class="resistor-swatch" style="--band-color:${paints[color]}" aria-hidden="true"></span>${name(color)}</li>`).join('');
          } else {
            bandFields.querySelectorAll('.resistor-swatch').forEach((swatch, index) => {
              swatch.style.setProperty('--band-color', paints[state.bands[index]]);
            });
          }
          preview.innerHTML = state.bands.map(color =>
            `<span style="background-color:${paints[color]}"></span>`).join('');
          value.removeAttribute('aria-invalid');
          error.hidden = true;
          specs.hidden = false;
        } catch (exception) {
          value.setAttribute('aria-invalid', 'true');
          error.textContent = exception.message;
          error.hidden = false;
          resistance.textContent = '—';
          specs.hidden = true;
          preview.replaceChildren();
          colors.hidden = true;
        }
      }

      function readBands() {
        const decoded = decode(state.bands);
        state.value = decoded.value;
        state.unit = decoded.unit;
        if (state.count >= 4) state.tolerance = state.bands[state.count === 4 ? 3 : 4];
        if (state.count === 6) state.coefficient = state.bands[5];
      }

      modes.forEach(button => button.addEventListener('click', () => {
        if (state.mode === button.dataset.mode) return;
        if (state.mode === 'decode') readBands();
        state.mode = button.dataset.mode;
        renderFields();
      }));
      count.addEventListener('change', () => {
        if (state.mode === 'decode') readBands();
        state.count = Number(count.value);
        try {
          state.bands = encode(state.value, state.unit, state.count, state.tolerance, state.coefficient);
        } catch {
          state.bands = defaults[state.count];
        }
        renderFields();
      });
      bandFields.addEventListener('change', () => {
        state.bands = [...bandFields.querySelectorAll('select')].map(select => select.value);
        update();
      });
      [value, unit, tolerance, coefficient].forEach((control, index) => {
        const key = ['value', 'unit', 'tolerance', 'coefficient'][index];
        control.addEventListener(index === 0 ? 'input' : 'change', () => {
          state[key] = control.value;
          update();
        });
      });
      renderFields();
    }
  });
})();
