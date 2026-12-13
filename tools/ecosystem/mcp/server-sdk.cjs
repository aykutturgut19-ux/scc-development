'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const gate=require('../evidence-gate.cjs');
const root = process.env.SCC_UPSTREAM_NODE_MODULES;
if (!root) throw new Error('SCC_UPSTREAM_NODE_MODULES is required');
const upstream = createRequire(path.join(root, '..', 'package.json'));
const { Server } = upstream('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = upstream('@modelcontextprotocol/sdk/server/stdio.js');
const { ListToolsRequestSchema, CallToolRequestSchema } = upstream('@modelcontextprotocol/sdk/types.js');
const manifest = process.env.SCC_MANIFEST_PATH || path.resolve(__dirname, '../manifest.json');
const server = new Server({ name: 'scc-readonly-sdk', version: '0.1.0' }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{ name: 'scc_ecosystem_status', description: 'Read-only SCC inventory', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },{name:'scc_ecosystem_plan',description:'Read-only role-specific readiness; never dispatch',inputSchema:{type:'object',properties:{profile:{type:'string'}},required:['profile'],additionalProperties:false}}]
}));
server.setRequestHandler(CallToolRequestSchema, async request => {
  const data=gate.load(manifest),args=request.params.arguments||{};let out;
  if(request.params.name==='scc_ecosystem_status'&&Object.keys(args).length===0)out=gate.status(data);
  else if(request.params.name==='scc_ecosystem_plan'&&Object.keys(args).length===1)out=gate.plan(data,args.profile);
  else throw Error('Unknown tool or arguments');
  return {content:[{type:'text',text:JSON.stringify(out)}]};
});
server.connect(new StdioServerTransport()).catch(err => { console.error(err); process.exitCode = 1; });
