'use strict';
const assert=require('node:assert/strict');
const keys=['coverage','activity','capacity'];
const choices={analyst:['coverage','activity','capacity'],agent:['coverage','capacity','activity']};
function localContext(data){
 if(data?.mode!=='live_notion'||!data.metrics||!Array.isArray(data.factories))throw Error('notion_read_failed');
 const n=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 const m=data.metrics,counts={visits:n(m.counts?.visits),samples:n(m.counts?.samples),trials:n(m.counts?.trials)},capacity=data.factories.flatMap(f=>(f.capacity||[]).filter(y=>y.year===2025));
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 return {counts,completed:n(m.completed),periodVisits:n(m.periodVisits),factories:data.factories.length,capacityRows:capacity.length,knownCapacity:capacity.filter(y=>finite(y.annualCapacity)).length,knownProduction:capacity.filter(y=>finite(y.production)).length,unknownSupplier:data.factories.filter(f=>!f.supplier).length};
}
function render(role,x,order,provider){
 const fmt=v=>v==null?'Kaynakta belirtilmemiş':v.toLocaleString('tr-TR');
 const blocks={
 coverage:'Veri kapsamı: '+fmt(x.factories)+' tesis; tedarikçi bilgisi boş '+fmt(x.unknownSupplier)+' tesis. Eksik bilgiyi tahmin etme.',
 activity:'Aktivite: '+fmt(x.counts.visits)+' ziyaret kaydı ('+fmt(x.completed)+' tamamlanan), '+fmt(x.counts.samples)+' numune, '+fmt(x.counts.trials)+' deneme. Haziran–Aralık ziyaret kayıtları: '+fmt(x.periodVisits)+'.',
 capacity:'2025 kapasite kapsamı: '+fmt(x.knownCapacity)+' / '+fmt(x.capacityRows)+' yıllık kapasite, '+fmt(x.knownProduction)+' / '+fmt(x.capacityRows)+' üretim tahmini. Eksik kayıtlar sıfır değildir.'
 };
 const actions={coverage:'Eksik tedarikçi ve veri kapsamı kayıtlarını kaynak kartından doğrula.',activity:'Tamamlanan ve planlanan aktiviteleri ayrı takip et; son numune ve deneme sonuçlarını gözden geçir.',capacity:'Kapasite ve üretim tahmini eksik olan tesisleri kontrol et; gerçekleşen üretim ile tahmini ayır.'};
 return (role==='analyst'?'AI Analist — kaynaklı durum değerlendirmesi':'AI Agent — salt okunur aksiyon önerisi')+'\n\n'+order.map(k=>blocks[k]+(role==='agent'?'\nÖneri: '+actions[k]:'')).join('\n\n')+'\n\nKaynak: canlı Notion. Sayısal değerler sunucuda hesaplandı. '+(provider?'Model yalnız genel bölüm sırasını önerdi; özel kayıtlar dış sağlayıcıya gönderilmedi.':'Ücretsiz model kotası dolu; değerlendirme sabit yerel kurallar ile oluşturuldu. Harici AI yanıtı değildir.')+' Herhangi bir kayıt değiştirilmedi.';
}
function configured(env){const enabled=env.SCC_PREVIEW_FREE_AI_ENABLED===undefined?env.SCC_FREE_AI_ENABLED==='true':env.SCC_PREVIEW_FREE_AI_ENABLED==='true';return env.VERCEL_ENV==='preview'&&enabled&&typeof env.SCC_OPENROUTER_API_KEY==='string'&&env.SCC_OPENROUTER_API_KEY.trim().length>0}
function createAdvisor({env=process.env,fetcher=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map();let blockedUntil=0;
 const localResult=(role,local)=>({ok:true,role,source:'notion_mcp',answer:render(role,local,choices[role],null),mode:'local_quota_fallback',provider:null,reason:'model_http_429',writes:0});
 return async(role,data)=>{
  if(!Object.hasOwn(choices,role))throw Error('invalid_role');
  if(!configured(env))throw Error('model_not_configured');
  const local=localContext(data);const old=cache.get(role);let order=old&&now()<old.expires?old.order:null;
  if(!order&&now()<blockedUntil)return localResult(role,local);
  if(!order){if(!pending.has(role)){pending.set(role,(async()=>{
    // Only anonymous fixed instructions leave the server. No retries on HTTP 429.
    const response=await fetcher('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+env.SCC_OPENROUTER_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'openrouter/free',temperature:0,max_tokens:128,messages:[{role:'system',content:'Return only JSON with order, a permutation of coverage, activity, capacity. Do not include any other fields.'},{role:'user',content:role==='analyst'?'For an anonymous business dashboard, rank generic data-quality, activity and capacity analysis sections.':'For an anonymous business dashboard, rank generic data-quality, activity and capacity follow-up sections.'}]})});
    if(response.status===429){const retry=response.headers.get('retry-after');const seconds=retry&&/^\\d+$/.test(retry)?Number(retry)*1000:retry?Date.parse(retry)-now():0;blockedUntil=Math.max(blockedUntil,now()+Math.max(600000,Number.isFinite(seconds)?seconds:0));return null;}
    if(!response.ok)throw Error('model_http_'+response.status);
    const j=await response.json();const raw=j.choices?.[0]?.message?.content;if(typeof raw!=='string')throw Error('model_invalid');
    let x;try{x=JSON.parse(raw.trim())}catch{throw Error('model_invalid')}
    if(!x||Object.keys(x).length!==1||!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(k=>keys.includes(k)))throw Error('model_invalid');
    cache.set(role,{order:x.order,expires:now()+600000});return x.order;
   })().finally(()=>pending.delete(role)));}order=await pending.get(role);}
  if(!order)return localResult(role,local);
  return {ok:true,role,source:'notion_mcp',answer:render(role,local,order,'openrouter/free'),mode:'model_assisted_local_analysis',provider:'openrouter/free',writes:0};
 };
}
module.exports={createAdvisor,configured,localContext};
