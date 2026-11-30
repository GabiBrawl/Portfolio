(function (root) {
  'use strict';

  const digits = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white'];
  const multipliers = Object.fromEntries(
    ['pink', 'silver', 'gold', ...digits].map((color, index) => [color, index - 3])
  );
  const tolerances = { brown: 1, red: 2, green: 0.5, blue: 0.25, violet: 0.1, gray: 0.05, gold: 5, silver: 10 };
  const coefficients = { black: 250, brown: 100, red: 50, orange: 15, yellow: 25, green: 20, blue: 10, violet: 5, gray: 1 };
  const units = { 'Ω': 0, 'kΩ': 3, 'MΩ': 6, 'GΩ': 9 };
  const formats = [3, 4, 5, 6];

  function bandOptions(count) {
    if (!formats.includes(count)) throw new Error('Choose a supported band count.');
    const bands = [
      ['First digit', digits.slice(1)],
      ['Second digit', digits]
    ];
    if (count >= 5) bands.push(['Third digit', digits]);
    bands.push(['Multiplier', Object.keys(multipliers)]);
    if (count >= 4) bands.push(['Tolerance', Object.keys(tolerances)]);
    if (count === 6) bands.push(['Temperature coefficient', Object.keys(coefficients)]);
    return bands;
  }

  function decode(bands) {
    const options = bandOptions(bands.length);
    if (bands.some((color, index) => !options[index][1].includes(color))) {
      throw new Error('Choose a valid color for each band.');
    }
    const digitCount = bands.length >= 5 ? 3 : 2;
    const significant = bands.slice(0, digitCount).map(color => digits.indexOf(color)).join('');
    const power = multipliers[bands[digitCount]];
    const unit = Object.keys(units).reverse().find(key => Number(significant + 'e' + (power - units[key])) >= 1) || 'Ω';
    return {
      value: String(Number(significant + 'e' + (power - units[unit]))),
      unit,
      tolerance: bands.length === 3 ? 20 : tolerances[bands[digitCount + 1]],
      coefficient: bands.length === 6 ? coefficients[bands[5]] : null
    };
  }

  function encode(value, unit, count, tolerance, coefficient) {
    const options = bandOptions(count);
    const match = /^(\d*)(?:\.(\d*))?$/.exec(value.trim());
    const fraction = match?.[2] || '';
    const significant = ((match?.[1] || '') + fraction).replace(/^0+/, '');
    if (!significant || !Object.hasOwn(units, unit)) throw new Error('Enter a positive resistance.');
    const digitCount = count >= 5 ? 3 : 2;
    const power = units[unit] - fraction.length + significant.length - digitCount;
    const multiplier = Object.keys(multipliers).find(color => multipliers[color] === power);
    if (!multiplier || /[1-9]/.test(significant.slice(digitCount))) {
      throw new Error('This resistance cannot be represented exactly with the selected band count.');
    }
    const bands = Array.from(significant.slice(0, digitCount).padEnd(digitCount, '0'), digit => digits[Number(digit)]);
    bands.push(multiplier);
    if (count >= 4) bands.push(tolerance);
    if (count === 6) bands.push(coefficient);
    if (bands.some((color, index) => !options[index][1].includes(color))) {
      throw new Error('Choose a valid tolerance and temperature coefficient.');
    }
    return bands;
  }

  const api = { bandOptions, decode, encode, formats, units, tolerances, coefficients };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.resistorCalculator = api;
})(typeof window !== 'undefined' ? window : globalThis);
