'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = process.env.SCC_UPSTREAM_NODE_MODULES;
assert.ok(root, 'SCC_UPSTREAM_NODE_MODULES must point to isolated upstream node_modules');
const { createRequire } = require('node:module');
const requireUpstream = createRequire(path.join(root, '..', 'package.json'));
async function main() {
  const { Client } = requireUpstream('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = requireUpstream('@modelcontextprotocol/sdk/client/stdio.js');
  const { chromium } = requireUpstream('playwright');
  const THREE = requireUpstream('three');
  assert.equal(typeof THREE.BoxGeometry, 'function');
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  assert.equal(geometry.attributes.position.count, 24);
  geometry.dispose();
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SCC_CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent('<!doctype html><html lang="tr"><body><main><h1>SCC</h1><button id="open">Aç</button><p id="result"></p></main><script>document.querySelector("button").onclick=()=>document.querySelector("#result").textContent="OK"</script></body></html>');
    await page.locator('#open').click();
    assert.equal(await page.locator('#result').textContent(), 'OK');
  } finally { await browser.close(); }
  const client = new Client({ name: 'scc-upstream-verification', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(__dirname, 'mcp', 'server-sdk.cjs')],
    env: { ...process.env, SCC_MANIFEST_PATH: path.join(__dirname, 'manifest.json') }
  });
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    assert.ok(tools.tools.some(t => t.name === 'scc_ecosystem_status'));
    const result = await client.callTool({ name: 'scc_ecosystem_status', arguments: {} });
    const status=JSON.parse(result.content[0].text);assert.equal(status.legacyTotal,20);assert.equal(status.total,require('./manifest.json').tools.length);assert.equal(status.operationalAccepted,0);
  } finally { await client.close(); }
  console.log('SCC_UPSTREAM_INTEGRATION_PASS three playwright mcp');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
