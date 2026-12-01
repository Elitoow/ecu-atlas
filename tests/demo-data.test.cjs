const test = require('node:test');
const assert = require('node:assert/strict');
const demo = require('../data/demo-data.js');
const core = require('../assets/data-core.js');

test('synthetic demo contains 12–20 unique fictional profiles with no price or source links', () => {
  assert.equal(demo.format, 'ecu-atlas-dataset');
  assert.equal(demo.schemaVersion, 1);
  assert.ok(demo.records.length >= 12 && demo.records.length <= 20);
  assert.equal(new Set(demo.records.map(row => `${row.brand}/${row.model}`)).size, demo.records.length);
  for (const row of demo.records) {
    assert.match(row.brand, /^Demo Maker /);
    assert.match(row.model, /^Bench Profile /);
    assert.equal(row.status, 'synthetic demo');
    assert.equal(row.price, undefined);
    assert.equal(row.sources, undefined);
    assert.match(row.notes, /fictional demonstration data/i);
  }
});

test('synthetic demo validates using the public import schema', () => {
  const result = core.validateDataset(demo);
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.equal(result.records.length, 16);
});
