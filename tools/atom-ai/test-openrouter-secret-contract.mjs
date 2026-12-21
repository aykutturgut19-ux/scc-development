import assert from 'node:assert/strict';
import fs from 'node:fs';

const root=process.cwd();
const workflow=fs.readFileSync(root+'/.github/workflows/scc-free-provider-preflight.yml','utf8');
const vars=fs.readFileSync(root+'/tools/scc-gateway/cloudflare/wrangler.toml','utf8');
const adapter=fs.readFileSync(root+'/tools/scc-gateway/cloudflare/openrouter-free.mjs','utf8');
const gateway=fs.readFileSync(root+'/tools/scc-gateway/cloudflare/gateway.mjs','utf8');

assert.match(workflow,/SCC_OPENROUTER_API_KEY/);
assert.match(workflow,/SCC_OPENROUTER_MANAGEMENT_KEY/);
assert.match(workflow,/https:\/\/openrouter\.ai\/api\/v1\/key/);
assert.match(workflow,/https:\/\/openrouter\.ai\/api\/v1\/credits/);
assert.match(workflow,/OPENROUTER_API_KEY: \$\{\{ secrets\.SCC_OPENROUTER_API_KEY \}\}/);
assert.match(workflow,/OPENROUTER_MANAGEMENT_KEY: \$\{\{ secrets\.SCC_OPENROUTER_MANAGEMENT_KEY \}\}/);
assert.match(workflow,/sk-or-v1-\[a-f0-9\]\{64\}/);
assert.match(workflow,/No response body, credential, prompt or key content is printed/);
assert.match(workflow,/never bound to a Worker/);
assert.doesNotMatch(workflow,/wrangler secret put/);
assert.doesNotMatch(workflow,/wrangler versions deploy/);

assert.match(vars,/SCC_FREE_GATEWAY_ENABLED = "false"/);
assert.match(vars,/SCC_OPENROUTER_FREE_CONFIRMED = "false"/);
assert.match(vars,/SCC_OPENROUTER_CANDIDATE_ONLY = "true"/);
assert.match(vars,/SCC_OPENROUTER_FREE_MODEL = "nvidia\/nemotron-3\.5-super-vl:free"/);
assert.match(vars,/SCC_OPENROUTER_FREE_LEASE = ""/);
assert.equal((vars.match(/SCC_OPENROUTER_FREE_CONFIRMED\s*=/g)||[]).length,1);
assert.doesNotMatch(vars,/SCC_OPENROUTER_API_KEY\s*=/);
assert.match(adapter,/value\.length===73&&\/\^sk-or-v1-\[a-f0-9\]\{64\}\$\//);
assert.match(adapter,/max_price:\{prompt:0,completion:0\}/);
assert.match(adapter,/data_collection:'deny'/);
assert.match(adapter,/zdr:true/);
assert.match(adapter,/allow_fallbacks:false/);
assert.match(adapter,/payload\?\.usage\?\.cost!==0/);
assert.match(gateway,/SCC_OPENROUTER_CANDIDATE_ONLY==='true'/);
assert.match(gateway,/openRouterFreeEligible\(env,now\(\)\)/);
console.log('ATOM_OPENROUTER_SECRET_AND_NO_DEPLOY_CONTRACT_PASS');
