(function (root) {
  'use strict';

  const milToMm = 0.0254;
  const thicknessMilsPerOz = 1.378;

  function calculateTraceWidths(current, copperWeight, temperatureRise) {
    if (!Number.isFinite(current) || current <= 0) {
      throw new RangeError('Enter a current greater than 0 A.');
    }
    if (copperWeight !== 1 && copperWeight !== 2) {
      throw new RangeError('Choose 1 oz or 2 oz copper.');
    }
    if (!Number.isFinite(temperatureRise) || temperatureRise <= 0) {
      throw new RangeError('Enter a temperature rise greater than 0 °C.');
    }

    const thickness = copperWeight * thicknessMilsPerOz;
    const riseFactor = temperatureRise ** 0.44;

    function widthFor(coefficient) {
      const area = (current / (coefficient * riseFactor)) ** (1 / 0.725);
      const mils = area / thickness;
      const mm = mils * milToMm;
      if (!Number.isFinite(mils) || mm <= 0) {
        throw new RangeError('These inputs produce a width outside the calculator’s numeric range.');
      }
      return { mm, mils };
    }

    return { internal: widthFor(0.024), external: widthFor(0.048) };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = calculateTraceWidths;
  else root.calculateTraceWidths = calculateTraceWidths;
})(typeof window !== 'undefined' ? window : globalThis);
