'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const tasks={"aider":{"path":"tools/scc-gateway/router/provider-health.cjs","old":"max_tokens:32","next":"max_tokens:2048","title":"Aider: prevent false model health failures","task":"Change only the health probe max_tokens:32 to max_tokens:2048. Leave every other byte unchanged. Edit the supplied file, not a patch description."},"codex":{"path":"tools/scc-gateway/router/index.cjs","old":"if(url.username||url.password||url.hash)throw Error('unsafe_model_endpoint');","next":"if(url.username||url.password||url.hash||url.search)throw Error('unsafe_model_endpoint');","title":"Codex: reject model endpoint query strings","task":"Change only the unsafe_model_endpoint condition to also reject url.search. Preserve every other byte. Edit the supplied file."}};
const [name,original,edited]=process.argv.slice(2),t=tasks[name];
assert(t,'unknown task');
const a=fs.readFileSync(original,'utf8'),b=fs.readFileSync(edited,'utf8');
assert.equal(a.split(t.old).length,2,'expected unique anchor');
assert.equal(b,a.replace(t.old,t.next),'candidate outside exact allowed change');
console.log('SCC_NATIVE_WORKER_PATCH_VALID='+name);
