'use strict';
const {randomBytes}=require('node:crypto');
const {createHandler}=require('../../examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
const {runRole}=require('../notion-role-runtime.cjs');
const {complete}=require('../router/index.cjs');
const root='https://scc-unified-dashboard-v5.vercel.app';
const types=['visits','samples','trials'];
const number=v=>Number.isSafeInteger(v)&&v>=0;
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='GET'||req.headers.host!==process.env.VERCEL_URL)return res.status(403).json({ok:false});
 const role=req.query?.role;if(!['analyst','agent'].includes(role))return res.status(400).json({ok:false});
 const token=randomBytes(32).toString('hex');let metrics=null,notion=null,modelAnswered=false,model=null,sourceChecks=null;
 const env={...process.env,AI_AGENT_ACCESS_TOKEN:token,SCC_MODEL_PROVIDER:'openrouter',SCC_GATEWAY_URL:''};
 try{
 const crm=await Promise.all(types.map(async type=>{const r=await fetch(root+'/api/crm?type='+type,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('crm_http');const d=await r.json();if(!d.ok||!Array.isArray(d.items))throw Error('crm_shape');return [type,d.items.length];}));
 const lengths=Object.fromEntries(crm);
 const handler=createHandler({env,fetcher:async(url,opts)=>{const r=await fetch(url,opts);if(url===root+'/api/metrics'&&r.ok)metrics=await r.clone().json();return r;},roleRunner:args=>runRole({...args,model:async a=>{notion=a.aggregates.notionSearch;const r=await complete(a);modelAnswered=Boolean(r.answer);model=r.model;return r;}})});
 const question='Yalnızca geçerli JSON nesnesi döndür, açıklama veya kod bloğu yok. Şu alanları verilen aggregates verisinden aynen kopyala: visits=counts.visits, samples=counts.samples, trials=counts.trials, completed, periodVisits. monthlySum=monthly dizisinin toplamı (null varsa null). Eksik değer uydurma. Anahtarlar tam olarak visits,samples,trials,completed,periodVisits,monthlySum olsun.';
 const out={statusCode:200,body:null,setHeader(){},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}};
 await handler({method:'POST',headers:{authorization:'Bearer '+token},body:{role,question}},out);
 if(!metrics?.ok)throw Error('metrics_missing');
 const sourceAgreement=Object.fromEntries(types.map(k=>[k,number(metrics.counts?.[k])&&metrics.counts[k]===lengths[k]]));
 const monthlyValid=Array.isArray(metrics.monthly)&&metrics.monthly.length===7&&metrics.monthly.every(number);
 const monthlySum=monthlyValid?metrics.monthly.reduce((a,b)=>a+b,0):null;
 const kpiChecks={monthlyReconciles:monthlyValid&&number(metrics.periodVisits)&&monthlySum===metrics.periodVisits,completedWithinVisits:number(metrics.completed)&&number(metrics.counts?.visits)&&metrics.completed<=metrics.counts.visits,periodWithinVisits:number(metrics.periodVisits)&&number(metrics.counts?.visits)&&metrics.periodVisits<=metrics.counts.visits};
 sourceChecks={sourceAgreement,kpiChecks};
 const searchEvidence=Object.fromEntries(['visits','samples','trials','kpi'].map(k=>[k,number(notion?.searchEvidence?.[k]?.searchHits)]));
 let answerMatch=false,answerFields={};
 if(out.body?.ok&&typeof out.body.answer==='string'){try{const a=JSON.parse(out.body.answer.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi,''));const expected={visits:metrics.counts?.visits,samples:metrics.counts?.samples,trials:metrics.counts?.trials,completed:metrics.completed,periodVisits:metrics.periodVisits,monthlySum};answerFields=Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,Object.hasOwn(a,k)&&a[k]===v]));answerMatch=Object.values(answerFields).every(Boolean);}catch{}}
 const ok=out.statusCode===200&&modelAnswered&&answerMatch&&Object.values(sourceAgreement).every(Boolean)&&Object.values(kpiChecks).every(Boolean)&&Object.values(searchEvidence).every(Boolean);
 return res.status(ok?200:502).json({ok,role,model,modelAnswered,answerMatch,answerFields,...sourceChecks,searchEvidence,fullKpiTargetVerified:false,notionRecordLevelVerified:false,scope:'live aggregate reconciliation; no private values returned',error:out.body?.error??null});
 }catch{return res.status(502).json({ok:false,role,stage:'source_audit',sourceChecks,modelAnswered});}
};
