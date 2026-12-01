const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Core = require('../assets/data-core.js');
const demo = require('../data/demo-data.js');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('all public JavaScript parses and local page assets exist', () => {
  for (const file of ['assets/app.js', 'assets/data-core.js', 'assets/styles.css', 'data/demo-data.js']) {
    assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
    if (file.endsWith('.js')) {
      const check = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
      assert.equal(check.status, 0, `${file}: ${check.stderr}`);
    }
  }
  assert.equal(Core.TECHNICAL_FIELDS.length, 63);
  assert.match(read('index.html'), /assets\/app\.js/);
  assert.match(read('index.html'), /assets\/styles\.css/);
});

test('demo is explicitly fictional and no historical database files are packaged', () => {
  assert.equal(demo.records.length, 16);
  for (const row of demo.records) {
    assert.equal(row.status, 'synthetic demo');
    assert.match(row.notes, /fictional demonstration data/i);
    assert.equal(row.price, undefined);
  }
  const forbiddenNames = /(?:master|V1|R3|brochure|firmware|customer-map|historical).*\.(?:xlsx?|csv|pdf|bin|hex)$/i;
  const files = fs.readdirSync(root, { recursive: true }).filter(item => typeof item === 'string');
  assert.deepEqual(files.filter(file => forbiddenNames.test(file.replaceAll('\\', '/'))), []);
  assert.match(read('LICENSE'), /MIT License[\s\S]*Copyright \(c\) 2026 Elito Pavi/);
});

test('workflows pin official actions to complete immutable commit SHAs', () => {
  const ci = read('.github/workflows/ci.yml');
  const pages = read('.github/workflows/pages.yml');
  for (const workflow of [ci, pages]) {
    const uses = [...workflow.matchAll(/uses:\s*([^\s#]+)/g)].map(match => match[1]);
    assert.ok(uses.length > 0);
    for (const reference of uses) assert.match(reference, /^[^@]+@[0-9a-f]{40}$/i, reference);
  }
  assert.match(ci, /pull_request:/);
  assert.match(pages, /workflow_dispatch:/);
  assert.doesNotMatch(pages, /schedule:|push:|pull_request:/);
  assert.match(pages, /contents: read/);
  assert.match(pages, /pages: write/);
  assert.match(pages, /id-token: write/);
});

test('application does not add external runtime origins or telemetry', () => {
  for (const file of ['index.html', 'assets/app.js', 'assets/data-core.js', 'assets/styles.css']) {
    const contents = read(file);
    assert.doesNotMatch(contents, /https?:\/\//i, `${file} contains a remote URL`);
    assert.doesNotMatch(contents, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/, `${file} contains a network API call`);
  }
});
