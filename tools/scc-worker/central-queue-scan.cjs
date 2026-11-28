'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {checks,runCheck}=require('./wide-discovery.cjs');
const selected=['worker-gateway','crm-api','dashboard-panel','mcp-policy'];
// The four routes use only existing offline regression contracts, not synthetic failed tasks.
function scan(root,run,commit){
 assert(/^\d+$/.test(run));assert(/^[a-f0-9]{40}$/.test(commit));
 return selected.map(id=>{const c=checks.find(x=>x[0]===id);assert(c&&!c[4]);const result=runCheck(root,c);return {id,status:result.status,run,commit}});
}
if(require.main===module){const [out,run,commit]=process.argv.slice(2);const result=scan(process.cwd(),run,commit);fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log('SCC_CENTRAL_QUEUE_SCAN='+JSON.stringify(result.map(({id,status})=>({id,status}))));}
module.exports={scan,selected};
