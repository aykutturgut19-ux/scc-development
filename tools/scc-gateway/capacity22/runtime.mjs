// Same-authority Durable Object integration factory. No public activation route.
// All network operations remain blocked until the server supplies independently verified evidence.
import {CapacityLedger} from '../capacity2/engine.mjs';
import {Scheduler} from '../capacity21/scheduler.mjs';
import {createTransports} from '../capacity21/transports.mjs';
import {createFenceVerifier} from '../capacity21/cutover.mjs';
import {nativeJob} from '../capacity2/adapter.mjs';
import {StageGate} from './stage.mjs';
export function createCapacity22Runtime({ctx,env,readSource,readTarget,readHost,verifyStage,clock=Date.now,fetcher=fetch}){
 if(env.SCC_CAP22_ENABLED!=='true')return null;
 if([readSource,readTarget,readHost,verifyStage].some(x=>typeof x!=='function'))throw Error('server_owned_readers_required');
 const ledger=new CapacityLedger(ctx.storage.sql,f=>ctx.storage.transactionSync(f)),stages=new StageGate(ledger);
 const verifyFence=createFenceVerifier({readSource,readTarget,readHost,clock});
 let scheduler;
 const transport=createTransports({env,fetcher,clock,authorize:async job=>job.provider==='cloudflare/ai'&&!!stages.current()&&await scheduler.active()});
 scheduler=new Scheduler({ledger,storage:ctx.storage,clock,verifyFence,transport});
 return Object.freeze({
  stage:()=>stages.current()?.stage??20,
  promote:async (stage,evidence,host)=>stages.promote({stage,evidence,host,verify:verifyStage,now:clock()}),
  certify:async (stage,windowStart,report)=>stages.certifyWindow({stage,windowStart,report,verify:verifyStage,now:clock()}),
  arm:async fence=>{if(!stages.current())throw Error('stage_not_promoted');return scheduler.arm(fence)},
  enqueueNative:async (id,worker)=>{if(!await scheduler.active())throw Error('exclusive_fence_required');return scheduler.enqueue(nativeJob(id,worker))},
  alarm:()=>scheduler.alarm(),
  // Legacy synchronous protocol must be disabled only after verified drain. Do not enable both paths.
  active:()=>scheduler.active()
 });
}
