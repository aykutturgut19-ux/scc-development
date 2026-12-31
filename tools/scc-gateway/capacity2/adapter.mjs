// Isolated worker adapter: consumes the same identities as existing native fixtures and role paths.
// The caller supplies an authenticated, server-owned transport; never a browser-selected provider or raw prompt.
import {workerNames,fixtures} from '../cloudflare/native-fixtures.mjs';
export const existingWorkers=[...workerNames,'analyst','agent','researcher','formulator','reviewer'];
export function nativeJob(id,worker,priority=50){if(!workerNames.includes(worker)||!fixtures[worker])throw Error('worker_scope');return {id,role:worker,kind:'native',priority,classification:'synthetic'};}
export async function dispatchOne(ledger,transports,now,bounds){
 const r=ledger.reserveNext(now,bounds);if(r.state!=='reserved')return r;
 // The existing fixtures are deliberately bounded; arbitrary repository content is never forwarded.
 if(r.kind==='native'&&!fixtures[r.role])throw Error('fixture_missing');
 const send=transports[r.provider];
 if(typeof send!=='function')return ledger.finish(r,{status:0},now);
 let result;try{result=await send({id:r.id,role:r.role,kind:r.kind,model:r.model,bounds:r.bounds,fixture:r.kind==='native'?fixtures[r.role].prompt:undefined});}catch{result={status:0};}
 return ledger.finish(r,result,now);
}
