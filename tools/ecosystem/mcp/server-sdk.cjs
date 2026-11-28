'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = process.env.SCC_UPSTREAM_NODE_MODULES;
if (!root) throw new Error('SCC_UPSTREAM_NODE_MODULES is required');
const upstream = createRequire(path.join(root, '..', 'package.json'));
const { Server } = upstream('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = upstream('@modelcontextprotocol/sdk/server/stdio.js');
const { ListToolsRequestSchema, CallToolRequestSchema } = upstream('@modelcontextprotocol/sdk/types.js');
const manifest = process.env.SCC_MANIFEST_PATH || path.resolve(__dirname, '../manifest.json');
const server = new Server({ name: 'scc-readonly-sdk', version: '0.1.0' }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{ name: 'scc_ecosystem_status', description: 'Read-only SCC inventory', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }]
}));
server.setRequestHandler(CallToolRequestSchema, async request => {
  if (request.params.name !== 'scc_ecosystem_status') throw new Error('Unknown tool');
  const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  return { content: [{ type: 'text', text: JSON.stringify({ total: data.tools.length, tools: data.tools.map(t => ({ name: t.name, status: t.status, auditLevel:t.issue59_audit?.level||null, mode:t.issue59_audit?.mode||null })), codeMemoryPilot:data.issue59?{mode:data.issue59.pilot.mode,nativeExecuted:false,liveConnected:false,modelDispatch:false}:null }) }] };
});
server.connect(new StdioServerTransport()).catch(err => { console.error(err); process.exitCode = 1; });
