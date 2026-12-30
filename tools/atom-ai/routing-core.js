'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  if(root) root.SCCAtomRouting=api;
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this),function(){
  const rules=[
    {agent:'chemical_expert',keywords:['formülasyon','amin','tea','tipa','deipa','öğütme yardımcısı','dayanım artırıcı','dozaj','g/ton','blaine','c3s','c2s','c3a','c4af','hidrasyon','xrd','tg-dtg']},
    {agent:'cement_sales',keywords:['müşteri','fabrika','çimento tesisi','ziyaret','numune','satış','teklif','fırsat','rakip','deneme','satın alma']},
    {agent:'software_developer',keywords:['kod','bug','arayüz','dashboard','api','gateway','bridge','github','vercel','kurulum','atom ai','ajan kur']},
    {agent:'researcher',keywords:['literatür','makale','patent','yayın','kaynak taraması','araştırma','bilimsel kanıt']},
    {agent:'independent_auditor',keywords:['denetle','audit','güvenlik incelemesi','kanıt doğrula','test sonucu','bağımsız inceleme','güvenlik','mutabakat']},
    {agent:'data_analyst',keywords:['kpi','raporla','veri analizi','mutabakat','kayıt sayısı','istatistik','grafik','tutarsızlık']}
  ];
  const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/ı/g,'i').normalize('NFKC');
  function containsKeyword(text,keyword){
    const word=normalize(keyword);
    if(/[\s/.-]/u.test(word)) return text.includes(word);
    const tokens=text.match(/[\p{L}\p{N}]+/gu)||[];
    return tokens.some(token=>token===word||(word.length>=5&&token.startsWith(word)));
  }
  function routeTask(input){
    const text=normalize(typeof input==='string'?input:input&&input.text);
    if(!text.trim()) return {status:'needs_input',agents:['ana_yonetici'],modelCalls:0,dispatched:false,paidFallback:false,productionWrites:false};
    const matched=rules.filter(rule=>rule.keywords.some(word=>containsKeyword(text,word))).map(rule=>rule.agent);
    const unique=[...new Set(matched)];
    if(!unique.length) return {status:'manager_review',agents:['ana_yonetici_review'],modelCalls:0,dispatched:false,paidFallback:false,productionWrites:false};
    const agents=unique.length>1&&!unique.includes('independent_auditor')?[...unique,'independent_auditor']:unique;
    return {status:'classified_not_dispatched',agents,modelCalls:0,dispatched:false,paidFallback:false,productionWrites:false,reason:'Deterministic routing only. Worker execution remains hard-stopped pending verified free-account and identity evidence.'};
  }
  return Object.freeze({version:1,rules:Object.freeze(rules.map(r=>Object.freeze({agent:r.agent,keywords:Object.freeze(r.keywords.slice())}))),routeTask,normalize,containsKeyword});
});