const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseCron, nextRuns, parseMode, formatMode } = require('./calculator.js');

function runs(expression, after, count) {
  return nextRuns(parseCron(expression), new Date(after), count).map(date => date.toISOString());
}

test('previews ranges, steps, weekday names, and month names in UTC', () => {
  assert.deepEqual(runs('0,30 9-12/2 * JAN MON-FRI', '2026-01-02T09:00:00Z', 4), [
    '2026-01-02T09:30:00.000Z',
    '2026-01-02T11:00:00.000Z',
    '2026-01-02T11:30:00.000Z',
    '2026-01-05T09:00:00.000Z'
  ]);
});

test('uses cron day-of-month and weekday matching rules', () => {
  assert.deepEqual(runs('0 0 15 * 7', '2026-01-10T00:00:00Z', 3), [
    '2026-01-11T00:00:00.000Z',
    '2026-01-15T00:00:00.000Z',
    '2026-01-18T00:00:00.000Z'
  ]);
  assert.deepEqual(runs('0 0 */2 * SUN', '2026-01-10T00:00:00Z', 2), [
    '2026-01-11T00:00:00.000Z',
    '2026-01-25T00:00:00.000Z'
  ]);
});

test('handles aliases, leap days, and impossible dates', () => {
  assert.deepEqual(runs('@daily', '2026-01-01T22:00:00Z', 1), ['2026-01-02T00:00:00.000Z']);
  assert.deepEqual(runs('0 0 29 FEB *', '2096-03-01T00:00:00Z', 1), ['2104-02-29T00:00:00.000Z']);
  assert.deepEqual(runs('0 0 31 FEB *', '2026-01-01T00:00:00Z'), []);
});

test('rejects invalid fields and unsupported cron syntax', () => {
  for (const expression of ['* * *', '* * * * * *', '60 * * * *', '*/0 * * * *', '30-10 * * * *', '0 0 ? * *']) {
    assert.throws(() => parseCron(expression));
  }
});

test('converts every Unix mode and preserves special bits', () => {
  assert.equal(parseMode('drwxr-xr-x'), 0o755);
  assert.deepEqual(formatMode(0o7644), { octal: '7644', symbolic: 'rwSr-Sr-T' });
  assert.deepEqual(formatMode(0o7755), { octal: '7755', symbolic: 'rwsr-sr-t' });
  for (let mode = 0; mode <= 0o7777; mode += 1) {
    const formatted = formatMode(mode);
    assert.equal(parseMode(formatted.octal), mode);
    assert.equal(parseMode(formatted.symbolic), mode);
  }
  assert.throws(() => parseMode('888'));
  assert.throws(() => parseMode('rwxr-t---'));
});
