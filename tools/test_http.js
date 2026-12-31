const assert = require('node:assert/strict');
const test = require('node:test');
const http = require('../js/http.js');

test('http helper tracks offline state and rejects cleanly without API URL', async () => {
  const states = [];
  const off = http.onStatusChange((s) => states.push(s));
  http.setOffline(true, 'network down');
  assert.equal(http.isOffline(), true);
  http.setOffline(false, '');
  assert.equal(http.isOffline(), false);
  off();
  assert.equal(states.length, 2);

  await assert.rejects(() => http.api('/api/health'), /not configured/i);
});
