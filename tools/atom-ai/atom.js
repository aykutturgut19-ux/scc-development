'use strict';
(() => {
const agents=[{id:'cement_sales',name:'Cement Sales Uzmanı',desc:'Fabrika, ziyaret, numune, deneme ve fırsat takibi',icon:'S',domain:'Cement Sales',capabilities:'Fabrika bağlamı · Ziyaret/numune/deneme analizi · Fırsat önceliklendirme · Takip taslağı',boundary:'Yalnız satış verisi'},{id:'chemical_expert',name:'Chemical Intelligence Uzmanı',desc:'Formülasyon, teknik kanıt ve deney tasarımı',icon:'C',domain:'Chemical Intelligence',capabilities:'Kanıt inceleme · Formülasyon adayı · Deney tasarımı · Negatif sonuç analizi',boundary:'Yalnız kimya verisi'},{id:'software_developer',name:'Yazılım Geliştirici',desc:'Mimari, arayüz, gateway ve geliştirme görevleri',icon:'⌘',domain:'Development',capabilities:'Mimari inceleme · UI inceleme · Patch önerisi · Test planı',boundary:'Yalnız geliştirme alanı'},{id:'researcher',name:'Araştırmacı',desc:'Yayın, patent ve bilimsel kanıt incelemesi',icon:'R',domain:'Research',capabilities:'Literatür · Patent haritası · Kanıt derecelendirme · Araştırma soruları',boundary:'Yalnız araştırma alanı'},{id:'independent_auditor',name:'Bağımsız Denetçi',desc:'Güvenlik, test kanıtı ve karar tutarlılığı',icon:'✓',domain:'Assurance',capabilities:'Güvenlik · Test kanıtı · Karar tutarlılığı',boundary:'Alanlar arası salt okunur'},{id:'data_analyst',name:'Veri Analisti',desc:'KPI, kaynak mutabakatı ve veri kalitesi',icon:'D',domain:'Analytics',capabilities:'Veri kalitesi · KPI mutabakatı · Kaynak izi · Null/tekrar kontrolü',boundary:'Kaynak kapsamlı salt okunur'}];
const providers=[
 {id:'cloudflare-ai',name:'Cloudflare Workers AI',status:'Standard plan · runtime lease expired',detail:'21 Dec live readback: account usage model standard; runtime lease expired. Not enabled under the no-Cloudflare-Standard constraint.'},
 {id:'groq',name:'Groq',status:'Free tier exists · account unverified',detail:'Secret binding is present, but SCC_GROQ_FREE_CONFIRMED=false. Unauthenticated API GET returned 401; stored key was not tested.'},
 {id:'openrouter-free',name:'OpenRouter Free',status:'Adapter hazır · API anahtarı 401',detail:'Inference key GET /api/v1/key 401 aldı. /credits için ayrı yönetim anahtarı gerekiyor; aktif Worker binding yok. Model çağrısı yapılmadı, dispatch kapalı.'},
 {id:'gemini',name:'Gemini API',status:'No active key · free project unverified',detail:'No Gemini key binding in the live gateway; prior account metadata check failed free-tier verification.'},
 {id:'freellmapi',name:'FreeLLMAPI',status:'No key or endpoint',detail:'No current key or endpoint binding in the live gateway.'},
 {id:'qwen',name:'QwenCloud',status:'Not eligible for strict $0',detail:'Free quota is Singapore-only and requires payment information to activate.'},
 {id:'cerebras',name:'Cerebras',status:'Trial only · card required',detail:'One-time $5 credit expires after 30 days and requires a verified payment method.'},
 {id:'huggingface',name:'Hugging Face',status:'No free inference credits',detail:'Free accounts have no included Inference Provider credits.'},
 {id:'deepseek',name:'DeepSeek API',status:'Pay-as-you-go',detail:'API is token-priced; no persistent free quota confirmed.'},
 {id:'mistral',name:'Mistral API',status:'Free mode excludes API',detail:'Current Free mode includes Vibe/Studio only; API inference requires an API-including plan or prepaid credits.'},
 {id:'evren',name:'EVREN',status:'Free API not verified',detail:'No verified endpoint or free-account receipt in the existing gateway.'}
];
const route=prompt=>SCCAtomRouting.routeTask(prompt);
const $=id=>document.getElementById(id),state={tasks:[],selectedAgent:'ana_yonetici',expanded:false,ledger:null,ledgerError:null};
const domainFor=id=>SCCAtomTaskContracts.agents[id]||SCCAtomTaskContracts.agents.independent_auditor;
async function openLedger(){if(!window.SCCAtomTaskLedger)throw new Error('task_ledger_script_missing');return window.SCCAtomTaskLedger.create();}
function taskLabel(t){return t.routeStatus==='manager_review'?'Ana Yönetici incelemesi gerekli · beklemede':'Sınıflandırıldı · güvenlik beklemesinde';}
function renderTaskList(records,artifacts){
 const list=$('task-list');list.replaceChildren();$('task-count').textContent=String(records.length);
 if(!records.length){const e=document.createElement('div');e.className='empty';e.textContent='Henüz kayıtlı görev yok.';list.append(e);return;}
 records.forEach(t=>{const c=document.createElement('article');c.className='task-card';const b=document.createElement('strong');b.textContent=t.id+' · '+taskLabel(t);const p=document.createElement('p');p.textContent=t.prompt;const s=document.createElement('div');s.className='task-status';s.textContent='Atanan: '+(t.agents.length?t.agents.map(id=>agents.find(a=>a.id===id)?.name||id).join(' · '):'Ana Yönetici')+' · Model çağrısı: 0 · Yürütme: kapalı';const meta=document.createElement('small');meta.textContent=artifacts.filter(x=>x.taskId===t.id).map(x=>x.type==='lore_handoff'?'Lore kaydı':'Denetçi raporu').join(' · ')||'Lore/denetim kaydı bekleniyor';c.append(b,p,s,meta);list.append(c);});
}
async function refreshLedger(){if(!state.ledger)throw state.ledgerError||new Error('ledger_not_ready');const [tasks,records]=await Promise.all([state.ledger.list(),state.ledger.listRecords()]);state.tasks=tasks;renderTaskList(tasks,records);return tasks;}
function renderAgent(el,a){const d=document.createElement('div');d.className='agent-row';const i=document.createElement('span');i.className='agent-icon';i.textContent=a.icon;const m=document.createElement('span');m.className='agent-meta';const b=document.createElement('strong');b.textContent=a.name;const s=document.createElement('small');s.textContent=a.desc;m.append(b,s);const q=document.createElement('span');q.className='agent-state';q.textContent='Profil hazır';d.append(i,m,q);el.append(d)}
function init(){const preview=$('agent-preview'),grid=$('agent-grid');agents.slice(0,4).forEach(a=>renderAgent(preview,a));agents.forEach(a=>{const c=document.createElement('article');c.className='agent-card';const h=document.createElement('div');h.className='agent-card-head';const i=document.createElement('span');i.className='agent-icon';i.textContent=a.icon;const m=document.createElement('span'),b=document.createElement('strong'),s=document.createElement('small');b.textContent=a.name;s.textContent=a.domain;m.append(b,s);h.append(i,m);const p=document.createElement('p');p.textContent=a.desc;const cap=document.createElement('small');cap.className='agent-capabilities';cap.textContent='Yetkinlikler: '+a.capabilities+' · Veri sınırı: '+a.boundary;const t=document.createElement('span');t.className='status-tag';t.textContent=['cement_sales','chemical_expert','researcher'].includes(a.id)?'Profil eklendi · worker bağlı değil':'Mevcut profil · canlı görev doğrulanmadı';c.append(h,p,cap,t);grid.append(c)});const pg=$('provider-grid');providers.forEach(v=>{const c=document.createElement('article');c.className='provider-card';const h=document.createElement('h3');h.textContent=v.name;const s=document.createElement('div');s.className='provider-state';s.textContent='● '+v.status;const p=document.createElement('p');p.textContent=v.detail;c.append(h,s,p);pg.append(c)})}
function nav(view){document.querySelectorAll('.view').forEach(x=>x.classList.toggle('current',x.id===view));document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===view));$('view-title').textContent=({overview:'Ana Yönetici',agents:'Uzman Ajanlar',providers:'Model Sağlayıcıları',tasks:'Görev Merkezi',development:'Development Workspace',audit:'Test ve Denetim'})[view]||'Ana Yönetici'}
async function addTask(prompt,ids,routeStatus='classified_not_dispatched'){
 const id='ATOM-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,7).toUpperCase();
 const agentId=ids[0]||'independent_auditor',scope=domainFor(agentId);
 const envelope=SCCAtomTaskContracts.createEnvelope({taskId:id,agentId,domain:scope.domain,dataBoundary:scope.dataBoundary,prompt,sourceRefs:['local-task:'+id]});
 let t=SCCAtomTaskLifecycle.create({id,prompt,agents:ids,routeStatus});
 t=SCCAtomTaskLifecycle.hold(SCCAtomTaskLifecycle.classify(t,routeStatus));
 t={...t,routeStatus,domain:scope.domain,dataBoundary:scope.dataBoundary,envelope,createdAt:Date.now()};
 await state.ledger.append(t);
 const lore={schemaVersion:1,taskId:id,recordedAt:new Date().toISOString(),domain:scope.domain,eventType:'task_held',decision:'Görev yerel görev defterine kaydedildi ve beklemeye alındı.',rationale:'Uzman görevi sınıflandırıldı. Gerçek uzman yürütmesi, sağlayıcı çağrısı ve ücretli fallback kapalıdır.',sourceRefs:['local-task:'+id],evidence:[{ref:'local-task:'+id,kind:'user_input',claim:'Kullanıcı tarafından girilen görev metni ve yerel sınıflandırma kaydı.',verification:'unverified'}],outcome:'Görev kalıcı tarayıcı defterine yazıldı; yürütülmedi.',nextActions:['Gerekli kaynak kanıtlarını ekle','Ücretsiz kota ve yetki kanıtlarını doğrula'],provenance:{actor:'atom-local-ui',tool:'SCCAtomTaskLedger',artifactVersion:'2'},sensitivity:'internal'};
 SCCAtomTaskContracts.validateLoreHandoff(lore);
 await state.ledger.appendRecord({id:'LORE-'+id,type:'lore_handoff',taskId:id,payload:lore});
 const checks=[
  {area:'source_integrity',status:'blocked',evidenceRefs:['local-task:'+id]},
  {area:'authorization',status:'pass',evidenceRefs:['execution:disabled']},
  {area:'cost_and_quota',status:'blocked',evidenceRefs:['provider-quota:unverified']},
  {area:'data_boundary',status:'pass',evidenceRefs:['specialist-envelope:'+id]},
  {area:'test_evidence',status:'blocked',evidenceRefs:['runtime-tests:not-attached']},
  {area:'lore_traceability',status:'pass',evidenceRefs:['LORE-'+id]}
 ];
 const review={schemaVersion:1,reviewId:'AUD-'+id,taskId:id,reviewerAgentId:'independent_auditor',independent:true,checks,findings:['Bu rapor otomatik sözleşme kontrolüdür; canlı bağımsız ajan incelemesi değildir.','Kaynak kanıtı, ücretsiz kota ve çalışma zamanı testleri eksik olduğundan kabul kararı verilemez.'],verdict:'blocked',executionAllowed:false,reviewedAt:new Date().toISOString()};
 SCCAtomTaskContracts.validateAuditReview(review);
 await state.ledger.appendRecord({id:review.reviewId,type:'audit_review',taskId:id,payload:review});
 await refreshLedger();
 return {id,lore,audit:review};
}
function bubble(kind,text){const el=document.createElement('div');el.className=kind==='user'?'user-msg':'assistant-msg';el.textContent=text;$('chat-feed').append(el);$('chat-feed').scrollTop=$('chat-feed').scrollHeight;return el}
async function send(){
 const value=$('prompt').value.trim();if(!value)return;
 $('prompt').value='';bubble('user',value);
 let ids=[],label='',routeStatus='classified_not_dispatched';
 if(state.selectedAgent!=='ana_yonetici'){ids=[state.selectedAgent];label='Seçilen uzman profili yerel sınıflandırmaya alındı; çalıştırılmadı.'}
 else{const r=route(value);routeStatus=r.status;ids=r.agents.filter(id=>id!=='ana_yonetici_review');label=r.status==='manager_review'?'Komut Ana Yönetici incelemesine bırakıldı.':'Ana Yönetici görev alanını sınıflandırdı.'}
 const result=document.createElement('div');result.className='route-result';const b=document.createElement('strong');b.textContent=label;const p=document.createElement('div');p.textContent=ids.length?'Atanan ajanlar: '+ids.map(id=>agents.find(a=>a.id===id)?.name||id).join(' · '):'Atanan: Ana Yönetici';const s=document.createElement('small');s.textContent='Deftere kaydediliyor · Model çağrısı: 0 · İşçi yürütmesi: kapalı · Ücretli fallback: kapalı.';result.append(b,p,s);$('chat-feed').append(result);
 try{if(!state.ledger)throw state.ledgerError||new Error('ledger_not_ready');const saved=await addTask(value,ids,routeStatus);s.textContent='Görev, Lore aktarım kaydı ve engelli denetçi raporu aynı taskId ile kaydedildi: '+saved.id+' · Model çağrısı: 0 · Yürütme: kapalı.';}
 catch(error){s.textContent='Kayıt başarısız: '+(error&&error.message?error.message:'bilinmeyen hata')+'. Görev kaydedilmiş kabul edilmedi.';}
 $('chat-feed').scrollTop=$('chat-feed').scrollHeight;
}
function openChat(){document.body.classList.add('chat-open');$('chat').setAttribute('aria-hidden','false');$('mascot').setAttribute('aria-expanded','true');setTimeout(()=>$('prompt').focus(),150)}
function closeChat(){document.body.classList.remove('chat-open');$('chat').setAttribute('aria-hidden','true');$('mascot').setAttribute('aria-expanded','false');$('chat').classList.remove('expanded');state.expanded=false}
$('mascot').addEventListener('click',openChat);$('open-chat-main').addEventListener('click',openChat);$('close-chat').addEventListener('click',closeChat);$('backdrop').addEventListener('click',closeChat);$('expand-chat').addEventListener('click',()=>{state.expanded=!state.expanded;$('chat').classList.toggle('expanded',state.expanded)});$('send').addEventListener('click',send);$('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});$('agent-select').addEventListener('change',e=>state.selectedAgent=e.target.value);document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.view)));document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.goto)));document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('prompt').value=b.dataset.prompt;$('prompt').focus()}));$('clear-tasks').disabled=true;$('clear-tasks').textContent='Kayıtlar korunur';document.addEventListener('keydown',e=>{if(e.key==='Escape')closeChat()});init();openLedger().then(ledger=>{state.ledger=ledger;return refreshLedger();}).catch(error=>{state.ledgerError=error;const l=$('task-list');l.replaceChildren();const e=document.createElement('div');e.className='empty';e.textContent='Kalıcı görev defteri açılamadı: '+error.message+'. Bu oturumda görev kaydı devre dışı.';l.append(e);$('task-count').textContent='—';$('send').disabled=true;});
})();