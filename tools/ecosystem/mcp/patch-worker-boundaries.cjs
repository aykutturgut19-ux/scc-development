'use strict';
// Apply only to a disposable checkout of the pinned actual worker source.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [checkout,bridge]=process.argv.slice(2);
const files=[
 ['tools/scc-gateway/queue-integration-task.cjs','85c3edfd3a678a7a7766430f1abd908f83915e25','pullfrog'],
 ['tools/scc-worker/queue-review-structured.cjs','78915d53565b8730d4dba17a143b29c4db13ade2','ai-auditor']
];
const digest=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
for(const [rel,hash,role] of files){
 const p=path.join(checkout,rel),s=fs.readFileSync(p,'utf8');
 if(digest(s)!==hash||!s.startsWith("'use strict';\n"))throw Error('SOURCE_DRIFT');
 // Model code is byte-for-byte unchanged after the early explicit exit.
 const entry="if(process.argv[2]==='--memory-preflight') { require("+JSON.stringify(path.resolve(bridge))+").main("+JSON.stringify(role)+",process.argv.slice(3)).catch(()=>{console.error('MEMORY_PREFLIGHT_DENIED');process.exitCode=1}); return; }\n";
 fs.writeFileSync(p,s.replace("'use strict';\n","'use strict';\n"+entry));
 if(fs.readFileSync(p,'utf8').replace(entry,'')!==s)throw Error('LEGACY_PATH_CHANGED');
 console.log('PINNED_WORKER_BOUNDARY_PATCHED '+role);
}
