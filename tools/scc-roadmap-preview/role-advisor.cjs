'use strict';
const assert=require('node:assert/strict');
const {routes,createPool}=require('../scc-gateway/router/free-pool.cjs');
const {endpoint,createCentralRole}=require('./central-role-client.cjs');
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
function configured(env,now=Date.now()){const enabled=env.SCC_PREVIEW_FREE_AI_ENABLED===undefined?env.SCC_FREE_AI_ENABLED==='true':env.SCC_PREVIEW_FREE_AI_ENABLED==='true';return env.VERCEL_ENV==='preview'&&enabled&&(env.SCC_PREVIEW_CENTRAL_GATEWAY_ENABLED==='true'?Boolean(endpoint(env)):routes(env,now).length>0)}
function createAdvisor({env=process.env,fetcher=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map(),central=env.SCC_PREVIEW_CENTRAL_GATEWAY_ENABLED==='true',pool=central?createCentralRole({env,fetcher}):createPool({env,fetcher,now});
 const localResult=(role,local)=>({ok:true,role,source:'notion_mcp',answer:render(role,local,choices[role],null),mode:'local_quota_fallback',provider:null,reason:'model_http_429',writes:0});
 return async(role,data,{oidcToken}={})=>{
  if(!Object.hasOwn(choices,role))throw Error('invalid_role');
  if(!configured(env,now()))throw Error('model_not_configured');
  const local=localContext(data),old=cache.get(role);let selected=old&&now()<old.expires?old:null;
  if(!selected){if(!pending.has(role)){pending.set(role,(async()=>{const x=await pool(role,oidcToken);if(!x)return null;const entry={...x,expires:now()+600000};cache.set(role,entry);return entry;})().finally(()=>pending.delete(role)));}selected=await pending.get(role);}
  if(!selected)return localResult(role,local);
  return {ok:true,role,source:'notion_mcp',answer:render(role,local,selected.order,selected.provider),mode:'model_assisted_local_analysis',provider:selected.provider,...(central?{transport:'central_gateway',authMode:selected.authMode}:{}),writes:0};
 };
}
module.exports={createAdvisor,configured,localContext};
