(function (root) {
  'use strict';

  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const weekdays = 'sun mon tue wed thu fri sat'.split(' ');
  const fields = [
    { name: 'Minute', min: 0, max: 59 },
    { name: 'Hour', min: 0, max: 23 },
    { name: 'Day of month', min: 1, max: 31 },
    { name: 'Month', min: 1, max: 12, names: months, offset: 1 },
    { name: 'Day of week', min: 0, max: 7, names: weekdays, offset: 0 }
  ];
  const aliases = new Map([
    ['@yearly', '0 0 1 1 *'], ['@annually', '0 0 1 1 *'], ['@monthly', '0 0 1 * *'],
    ['@weekly', '0 0 * * 0'], ['@daily', '0 0 * * *'], ['@midnight', '0 0 * * *'], ['@hourly', '0 * * * *']
  ]);

  function parseField(text, { name, min, max, names, offset }) {
    function number(token) {
      const index = names?.indexOf(token) ?? -1;
      const value = index >= 0 ? index + offset : /^\d+$/.test(token) ? Number(token) : NaN;
      if (!(value >= min && value <= max)) {
        throw new Error(`${name} must be between ${min} and ${max}.`);
      }
      return value;
    }

    const values = new Set();
    for (const part of text.split(',')) {
      const match = part.match(/^(\*|[a-z]{3}|\d+)(?:-([a-z]{3}|\d+))?(?:\/(\d+))?$/);
      if (!match || (match[1] === '*' && match[2])) throw new Error(`Invalid ${name.toLowerCase()} field.`);
      const [, first, last, stepText] = match;
      const step = stepText === undefined ? 1 : Number(stepText);
      if (!Number.isSafeInteger(step) || step < 1) throw new Error(`${name} step must be a positive integer.`);
      if (stepText && first !== '*' && !last) throw new Error(`Use a range or * before the step in ${name.toLowerCase()}.`);
      const start = first === '*' ? min : number(first);
      const end = first === '*' ? max : last ? number(last) : start;
      if (start > end) throw new Error(`${name} ranges must be in ascending order.`);
      for (let value = start; value <= end; value += step) {
        values.add(name === 'Day of week' && value === 7 ? 0 : value);
      }
    }

    return { values, wildcard: text.startsWith('*') };
  }

  function parseCron(text) {
    const input = text.trim().toLowerCase();
    const expression = aliases.get(input) ?? input;
    const tokens = expression.split(/\s+/);
    if (tokens.length !== 5) throw new Error('Enter five fields: minute, hour, day of month, month, day of week.');
    return { expression, schedule: tokens.map((token, index) => parseField(token, fields[index])) };
  }

  function nextRuns({ schedule }, after = new Date(), count = 5) {
    const [minute, hour, day, month, weekday] = schedule;
    const minutes = [...minute.values].sort((a, b) => a - b);
    const hours = [...hour.values].sort((a, b) => a - b);
    const date = new Date(after);
    date.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCFullYear(end.getUTCFullYear() + 40);
    const runs = [];

    for (; date < end; date.setUTCDate(date.getUTCDate() + 1)) {
      if (!month.values.has(date.getUTCMonth() + 1)) continue;
      const matchesDay = day.values.has(date.getUTCDate());
      const matchesWeekday = weekday.values.has(date.getUTCDay());
      const matchesDate = day.wildcard || weekday.wildcard
        ? matchesDay && matchesWeekday
        : matchesDay || matchesWeekday;
      if (!matchesDate) continue;

      for (const h of hours) {
        for (const m of minutes) {
          const time = date.getTime() + (h * 60 + m) * 60000;
          if (time <= after.getTime()) continue;
          runs.push(new Date(time));
          if (runs.length === count) return runs;
        }
      }
    }
    return runs;
  }

  const permissionBits = [
    [0o400, 'r', '-'], [0o200, 'w', '-'], [0o100, 'x', '-', 0o4000, 's', 'S'],
    [0o040, 'r', '-'], [0o020, 'w', '-'], [0o010, 'x', '-', 0o2000, 's', 'S'],
    [0o004, 'r', '-'], [0o002, 'w', '-'], [0o001, 'x', '-', 0o1000, 't', 'T']
  ];

  function parseMode(text) {
    const value = text.trim();
    if (/^[0-7]{3,4}$/.test(value)) return Number.parseInt(value, 8);
    const symbolic = /^[bcdlps-][r-]/.test(value) && value.length === 10 ? value.slice(1) : value;
    if (symbolic.length !== 9) throw new Error('Enter 3 or 4 octal digits, or 9 symbolic characters such as rwxr-xr-x.');

    let mode = 0;
    for (const [index, [bit, on, off, special, both, specialOnly]] of permissionBits.entries()) {
      const character = symbolic[index];
      if (character === on || character === both) mode |= bit;
      if (character === both || character === specialOnly) mode |= special;
      if (character !== on && character !== off && character !== both && character !== specialOnly) {
        throw new Error('Invalid symbolic permissions. Use rwxr-xr-x as a template.');
      }
    }
    return mode;
  }

  function formatMode(mode) {
    return {
      octal: mode.toString(8).padStart(3, '0'),
      symbolic: permissionBits.map(([bit, on, off, special, both, specialOnly]) =>
        mode & special ? (mode & bit ? both : specialOnly) : mode & bit ? on : off
      ).join('')
    };
  }

  const api = { parseCron, nextRuns, parseMode, formatMode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.cronChmodCalculator = api;
})(typeof window !== 'undefined' ? window : globalThis);
