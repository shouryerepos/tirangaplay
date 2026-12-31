const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

test('art manifest covers all 30 games with existing local files', () => {
  const manifest = JSON.parse(fs.readFileSync('assets/art-manifest.json', 'utf8'));
  assert.equal(manifest.total, 30);
  const entries = Object.values(manifest.games);
  assert.equal(entries.length, 30);

  for (const e of entries) {
    assert.ok(fs.existsSync(e.path), `Missing asset file: ${e.path}`);
    assert.ok(fs.statSync(e.path).size > 0, `Empty asset file: ${e.path}`);
    assert.ok(!/^https?:\/\//i.test(e.path), `Must be local path: ${e.path}`);
  }
});
