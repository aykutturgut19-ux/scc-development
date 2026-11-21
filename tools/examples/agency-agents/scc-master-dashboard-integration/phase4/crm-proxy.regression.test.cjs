'use strict';
const assert = require('node:assert/strict');
const crm = require('./api/crm.js');

function invoke(method = 'GET', type = 'visits') {
  const res = {
    statusCode: 200, headers: {}, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.statusCode = n; return this; },
    json(v) { this.body = v; return this; }
  };
  return Promise.resolve(crm({ method, query: { type } }, res)).then(() => res);
}
(async () => {
  const originalFetch = global.fetch;
  try {
    let calls = 0;
    global.fetch = async () => { calls++; throw new Error('must not call'); };
    assert.equal((await invoke('POST')).statusCode, 405);
    assert.equal((await invoke('GET', 'unknown')).statusCode, 400);
    assert.equal(calls, 0, 'invalid requests must never reach upstream');

    global.fetch = async () => new Response('unavailable', { status: 503 });
    let r = await invoke();
    assert.equal(r.statusCode, 502);
    assert.deepEqual(r.body, { ok: false });
    assert.equal(r.headers['Cache-Control'], 'private, no-store');

    global.fetch = async () => new Response(JSON.stringify({ cards: [{ key: 'visits', items: {} }] }), { status: 200 });
    r = await invoke();
    assert.equal(r.statusCode, 502, 'malformed upstream must fail closed');
    assert.deepEqual(r.body, { ok: false });

    global.fetch = async () => new Response(JSON.stringify({ cards: [{
      key: 'visits', items: [
        { name: 'A', extra: '2026-06-01', url: 'https://attacker.example/a' },
        { name: 'B', extra: '2026-06-02', url: 'https://app.notion.com/p/synthetic-id' },
        { name: 'Duplicate', extra: '2026-06-03', url: 'https://app.notion.com/p/synthetic-id' }
      ]
    }] }), { status: 200 });
    r = await invoke();
    assert.equal(r.statusCode, 200);
    assert.equal(r.body.items.length, 2, 'stable source URL must deduplicate');
    assert.equal(r.body.items[0].url, '', 'untrusted links must be removed');
    assert.equal(r.body.items[1].url, 'https://app.notion.com/p/synthetic-id');
    console.log('PASS: phase4 CRM proxy failure-closed, allowlist, dedup, no-store (synthetic upstream)');
  } finally { global.fetch = originalFetch; }
})().catch(e => { console.error(e); process.exitCode = 1; });
