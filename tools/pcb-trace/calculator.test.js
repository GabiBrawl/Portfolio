const { test } = require('node:test');
const assert = require('node:assert/strict');
const calculateTraceWidths = require('./calculator.js');

test('uses the IPC-2221 coefficients and converts mils to millimeters', () => {
  const { internal, external } = calculateTraceWidths(1, 1, 10);
  assert.ok(Math.abs(internal.mils - 30.7642) < 0.00001);
  assert.ok(Math.abs(external.mils - 11.82584) < 0.00001);
  assert.equal(internal.mm, internal.mils * 0.0254);
  assert.equal(external.mm, external.mils * 0.0254);
});

test('doubling copper weight halves the width and greater temperature rise reduces it', () => {
  const baseline = calculateTraceWidths(2.5, 1, 10);
  const heavier = calculateTraceWidths(2.5, 2, 10);
  const warmer = calculateTraceWidths(2.5, 1, 20);
  for (const layer of ['internal', 'external']) {
    assert.equal(heavier[layer].mils, baseline[layer].mils / 2);
    assert.ok(warmer[layer].mils < baseline[layer].mils);
  }
});

test('rejects invalid current, copper weight, and temperature rise', () => {
  for (const current of [0, -1, NaN, Infinity]) {
    assert.throws(() => calculateTraceWidths(current, 1, 10), /current/);
  }
  assert.throws(() => calculateTraceWidths(1, 3, 10), /copper/);
  assert.throws(() => calculateTraceWidths(1, 1, 0), /temperature rise/);
});
