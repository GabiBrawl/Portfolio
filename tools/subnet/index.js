(function () {
  'use strict';
  const state = { address: '192.168.1.42', mask: '24', sharedHash: null };
  window.portfolioTools.set('subnet', {
    title: 'Subnet Calculator',
    pageClass: 'compact-tool-page',
    description: 'Calculate IPv4 ranges, convert masks, or find the subnet size you need.',
    getShareState: () => ({ ip: state.address, mask: state.mask }),
    render: () => `
      <section class="tool-workspace subnet-tool">
        <div class="tool-toolbar">
          <div class="subnet-prefix-options">
            <span class="tool-workspace-note" id="subnet-presets-title">Common prefixes</span>
            <div class="tool-button-group" role="group" aria-labelledby="subnet-presets-title">
              <button type="button" class="tool-button" data-prefix="24" aria-pressed="false">/24</button>
              <button type="button" class="tool-button" data-prefix="16" aria-pressed="false">/16</button>
              <button type="button" class="tool-button" data-prefix="8" aria-pressed="false">/8</button>
            </div>
          </div>
        </div>
        <div class="tool-grid">
          <section class="tool-pane" aria-labelledby="subnet-input-title">
            <h2 class="tool-pane-title" id="subnet-input-title">Subnet inputs</h2>
            <form class="tool-form subnet-form" novalidate>
              <label>IPv4 address
                <input name="address" type="text" inputmode="decimal" placeholder="192.168.1.42" spellcheck="false" autocomplete="off" aria-describedby="subnet-address-help subnet-error">
                <span class="tool-workspace-note" id="subnet-address-help">Paste an address or CIDR, such as 192.168.1.42/24.</span>
              </label>
              <label>Prefix length or subnet mask
                <input name="mask" type="text" inputmode="decimal" placeholder="24 or 255.255.255.0" spellcheck="false" autocomplete="off" aria-describedby="subnet-error">
              </label>
              <button class="tool-button tool-button-primary" type="submit">Calculate</button>
            </form>
            <p id="subnet-error" class="tool-error" role="alert" hidden></p>
            <details class="tool-details subnet-size-helper">
              <summary>Plan a subnet by host count</summary>
              <div class="tool-form"><label>Usable hosts needed<input data-hosts type="number" min="1" max="4294967294" inputmode="numeric" placeholder="e.g. 100"></label><button class="tool-button" type="button" data-size>Find prefix</button></div>
              <p class="tool-workspace-note" data-size-result role="status">This planner reserves network and broadcast addresses.</p>
            </details>
          </section>
          <section class="tool-pane" aria-labelledby="subnet-results-title">
            <h2 class="tool-pane-title" id="subnet-results-title">Results</h2>
            <div class="subnet-result-body">
              <p class="tool-workspace-note subnet-pending" role="status" hidden>Enter a valid address and prefix to see results.</p>
              <div class="tool-results" aria-live="polite" aria-atomic="true" hidden></div>
              <button class="tool-button subnet-copy" type="button" data-copy-subnet hidden>Copy results</button>
            </div>
            <p class="tool-status subnet-copy-status" data-copy-status role="status"></p>
            <details class="tool-details subnet-technical-details" hidden><summary>Network details</summary><dl class="tool-result-grid subnet-extra-details"></dl></details>
            <details class="tool-details subnet-summary" hidden><summary>Plain-text summary</summary><textarea class="tool-control subnet-summary-text" aria-label="Subnet results" rows="6" readonly></textarea></details>
          </section>
        </div>
        <div class="tool-footer tool-workspace-note">
          <span>Calculations run on this device.</span>
          <span>/31 is for point-to-point links. /32 represents one address.</span>
        </div>
      </section>`,
    mount(container) {
      const params = window.readToolState();
      if (window.location.hash !== state.sharedHash) {
        if (params.has('ip')) state.address = params.get('ip').slice(0, 64);
        if (params.has('mask')) state.mask = params.get('mask').slice(0, 32);
        state.sharedHash = window.location.hash;
      }
      const root = container.querySelector('.subnet-tool');
      const form = root.querySelector('.subnet-form'), { address, mask } = form.elements;
      const results = root.querySelector('.tool-results'), error = root.querySelector('#subnet-error');
      const pending = root.querySelector('.subnet-pending'), output = root.querySelector('.subnet-summary-text');
      const status = root.querySelector('[data-copy-status]'), copy = root.querySelector('[data-copy-subnet]');
      const extraDetails = root.querySelector('.subnet-extra-details');
      const resultDetails = root.querySelectorAll('.subnet-technical-details, .subnet-summary');
      const presets = root.querySelectorAll('[data-prefix]');
      address.value = state.address; mask.value = state.mask;
      function setResultAvailable(available, prefix) {
        copy.hidden = !available;
        results.hidden = !available;
        pending.hidden = available;
        resultDetails.forEach(details => { details.hidden = !available; });
        presets.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.prefix === prefix)));
      }
      function update(showError = false) {
        state.address = address.value; state.mask = mask.value;
        status.textContent = ''; error.hidden = true;
        address.removeAttribute('aria-invalid'); mask.removeAttribute('aria-invalid');
        try {
          const parsed = window.parseSubnetInput(address.value, mask.value), data = parsed.result;
          const special = parsed.prefix < 31 && parsed.address === data.network ? 'This address is the network address, not a usable host.' : parsed.prefix < 31 && parsed.address === data.broadcast ? 'This address is the broadcast address, not a usable host.' : 'This address is within the usable host range.';
          const maskOctets = data.mask.split('.').map(Number);
          const partialOctet = maskOctets.findIndex(octet => octet > 0 && octet < 255);
          const blockOctet = partialOctet >= 0 ? partialOctet : Math.min(3, Math.floor(parsed.prefix / 8));
          const blockSize = parsed.prefix === 32 ? '1 address' : parsed.prefix === 31 ? '2 addresses' : `${256 - maskOctets[blockOctet]} addresses`;
          const rows = [['Subnet mask', data.mask], ['Wildcard mask', data.wildcard], ['Network address', data.network], ['Broadcast address', data.broadcast]];
          results.innerHTML = `<dl class="subnet-result-grid">
            <div><dt>Network</dt><dd><strong>${data.cidr}</strong></dd></div>
            <div><dt>Block size</dt><dd><strong>${blockSize}</strong><small>256 − ${maskOctets[blockOctet]} = ${256 - maskOctets[blockOctet]} in octet ${blockOctet + 1}</small></dd></div>
            <div><dt>Usable host range</dt><dd><strong>${data.firstHost} <span aria-hidden="true">–</span> ${data.lastHost}</strong><small>${special}</small></dd></div>
            <div><dt>Usable hosts</dt><dd><strong>${data.usable.toLocaleString()}</strong><small>${data.total.toLocaleString()} total addresses</small></dd></div>
          </dl>`;
          extraDetails.innerHTML = rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
          output.value = [`Network: ${data.cidr}`, `Block size: ${blockSize} in octet ${blockOctet + 1}`, `Host range: ${data.firstHost} - ${data.lastHost}`, ...rows.map(([label, value]) => `${label}: ${value}`), `Usable hosts: ${data.usable}`, `Total addresses: ${data.total}`].join('\n');
          setResultAvailable(true, String(parsed.prefix));
          return parsed;
        } catch (exception) {
          results.textContent = '';
          extraDetails.textContent = '';
          output.value = '';
          setResultAvailable(false);
          if (showError) {
            error.textContent = exception.message; error.hidden = false;
            const maskError = !address.value.includes('/') && /prefix length|subnet mask|contiguous/i.test(exception.message);
            const invalidInput = maskError ? mask : address;
            invalidInput.setAttribute('aria-invalid', 'true');
            invalidInput.focus();
          }
        }
      }
      function normalizeCIDR(parsed) {
        if (parsed && address.value.includes('/')) {
          address.value = parsed.address; mask.value = String(parsed.prefix); update();
        }
      }
      function applyPrefix(prefix, showError = false) {
        address.value = address.value.split('/')[0];
        mask.value = String(prefix);
        update(showError);
      }
      form.addEventListener('submit', event => { event.preventDefault(); normalizeCIDR(update(true)); });
      [address, mask].forEach(input => {
        input.addEventListener('input', () => update());
        input.addEventListener('change', () => {
          normalizeCIDR(update(true));
        });
      });
      presets.forEach(button => button.addEventListener('click', () => {
        applyPrefix(button.dataset.prefix);
        mask.focus();
      }));
      const hostsInput = root.querySelector('[data-hosts]');
      const findPrefix = root.querySelector('[data-size]');
      findPrefix.addEventListener('click', () => {
        const result = root.querySelector('[data-size-result]');
        try {
          const prefix = window.prefixForHosts(hostsInput.value);
          const data = window.calculateSubnet('0.0.0.0', prefix);
          const apply = document.createElement('button');
          apply.type = 'button'; apply.className = 'tool-text-button subnet-apply-prefix'; apply.textContent = `Use /${prefix} above`;
          apply.addEventListener('click', () => {
            applyPrefix(prefix, true);
            address.focus();
          });
          result.replaceChildren(document.createTextNode(`A /${prefix} (${data.mask}) provides ${data.usable.toLocaleString()} usable hosts. `), apply);
        } catch (exception) { result.textContent = exception.message; hostsInput.focus(); }
      });
      hostsInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); findPrefix.click(); } });
      copy.addEventListener('click', () => window.copyToolText(output.value, status, output));
      update();
    }
  });
})();
