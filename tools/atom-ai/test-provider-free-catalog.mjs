import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import pool from '../scc-gateway/router/free-pool.cjs';

const catalog=JSON.parse(fs.readFileSync(path.join(process.cwd(),'tools/atom-ai/provider-catalog.json'),'utf8'));
const wrangler=fs.readFileSync(path.join(process.cwd(),'tools/scc-gateway/cloudflare/wrangler.toml'),'utf8');
const centralClient=fs.readFileSync(path.join(process.cwd(),'tools/scc-worker/central-gateway-client.cjs'),'utf8');
const openrouter=catalog.providers.find(p=>p.id==='openrouter-free');
assert(openrouter,'OpenRouter provider entry missing');
assert.equal(openrouter.dispatchAllowed,false);
assert.equal(openrouter.status,'public_free_catalog_verified_credentials_missing_route_closed');
assert.equal(openrouter.paidFallback,false);
assert.equal(catalog.rules.noPaidFallback,true);
assert.equal(catalog.rules.dispatchAllowed,false);
assert.deepEqual(pool.routes(),[],'retired direct-provider routes must remain closed');
assert(wrangler.includes('SCC_OPENROUTER_FREE_CONFIRMED = "false"'),'OpenRouter free gate must remain closed in deployment template');
assert.match(centralClient,/MODEL_DISPATCH_APPROVED\s*=\s*false/,'central dispatch gate must remain closed');
console.log('ATOM_PROVIDER_FREE_ROUTE_FAIL_CLOSED_PASS');
