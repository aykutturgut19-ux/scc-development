'use strict';
(() => {
const agents = [
  {id:'cement_sales',name:'Cement Sales Uzmanı',desc:'Fabrika, ziyaret, numune, deneme ve fırsat takibi',icon:'S',domain:'Cement Sales'},
  {id:'chemical_expert',name:'Chemical Intelligence Uzmanı',desc:'Formülasyon, teknik kanıt ve deney tasarımı',icon:'C',domain:'Chemical Intelligence'},
  {id:'software_developer',name:'Yazılım Geliştirici',desc:'Mimari, arayüz, gateway ve geliştirme görevleri',icon:'⌘',domain:'Development'},
  {id:'researcher',name:'Araştırmacı',desc:'Yayın, patent ve bilimsel kanıt incelemesi',icon:'R',domain:'Research'},
  {id:'independent_auditor',name:'Bağımsız Denetçi',desc:'Güvenlik, test kanıtı ve karar tutarlılığı',icon:'✓',domain:'Assurance'},
  {id:'data_analyst',name:'Veri Analisti',desc:'KPI, kaynak mutabakatı ve veri kalitesi',icon:'D',domain:'Analytics'}
];
const providers = [
 ['Groq','Ücretsiz hesap/kota kanıtı doğrulanmadı'],['OpenRouter Free','Ücretsiz hesap/kota kanıtı doğrulanmadı'],['Cloudflare Workers AI','Hesap planı ve kota doğrulanmadı'],['FreeLLMAPI','Anahtar ve hesap kotası doğrulanmadı'],['Gemini','Hesap planı ve kota doğrulanmadı'],['Qwen','Ücretsiz yürütme ucu doğrulanmadı'],['EVREN','API erişimi ve ücretsiz kota doğrulanmadı']
];
const rules = [
 ['chemical_expert',['formülasyon','amin','tea','tipa','deipa','öğütme yardımcısı','dayanım artırıcı','dozaj','g/ton','blaine','c3s','c2s','c3a','c4af','hidrasyon','xrd','tg-dtg']],
 ['cement_sales',['müşteri','fabrika','çimento tesisi','ziyaret','numune','satış','teklif','fırsat','rakip','deneme']],
 ['software_developer',['kod','bug','arayüz','dashboard','api','gateway','bridge','github','vercel','kurulum','atom ai','ajan kur']],
 ['researcher',['literatür','makale','patent','yayın','kaynak taraması','araştırma','bilimsel kanıt']],
 ['independent_auditor',['denetle','audit','güvenlik incelemesi','kanıt doğrula','test sonucu','bağımsız inceleme','güvenlik','mutabakat']],
 ['data_analyst',['kpi','raporla','veri analizi','mutabakat','kayıt sayısı','istatistik','grafik','tutarsızlık']]
];
const norm=s=>String(s||'').toLocaleLowerCase('tr-TR').normalize('NFKC');
const route = prompt => {
 const text=norm(prompt);
 const ids=rules.filter(([id,words])=>words.some(w=>text.includes(norm(w)))).map(([id])=>id);
 if(!ids.length)return {ids:[],label:'Ana Yönetici incelemesi gerekli'};
 if(ids.length>1&&!ids.includes('independent_auditor'))ids.push('independent_auditor');
 return {ids:[...new Set(ids)]};
};
const $=id=>document.getElementById(id);
const state={tasks:[],selectedAgent:'ana_yonetici',expanded:false};
function renderAgent(el,agent){
 const div=document.createElement('div');div.className='agent-row';
 const icon=document.createElement('span');icon.className='agent-icon';icon.textContent=agent.icon;
 const meta=document.createElement('span');meta.className='agent-meta';
 const strong=document.createElement('strong');strong.textContent=agent.name;
 const small=document.createElement('small');small.textContent=agent.desc;
 meta.append(strong,small);
 const badge=document.createElement('span');badge.className='agent-state';badge.textContent='Profil hazır';
 div.append(icon,meta,badge);el.append(div);
}
function initAgents(){
 const preview=$('agent-preview'),grid=$('agent-grid');
 agents.slice(0,4).forEach(a=>renderAgent(preview,a));
 agents.forEach(a=>{
  const card=document.createElement('article');card.className='agent-card';
  const head=document.createElement('div');head.className='agent-card-head';
  const icon=document.createElement('span');icon.className='agent-icon';icon.textContent=a.icon;
  const meta=document.createElement('span');const b=document.createElement('strong');b.textContent=a.name;const sm=document.createElement('small');sm.textContent=a.domain;meta.append(b,sm);head.append(icon,meta);
  const p=document.createElement('p');p.textContent=a.desc;
  const tag=document.createElement('span');tag.className='status-tag';tag.textContent=['cement_sales','chemical_expert','researcher'].includes(a.id)?'Profil eklendi · worker bağlı değil':'Mevcut profil · canlı görev doğrulanmadı';
  card.append(head,p,tag);grid.append(card);
 });
}
function initProviders(){
 const grid=$('provider-grid');
 providers.forEach(([name,desc])=>{const c=document.createElement('article');c.className='provider-card';const h=document.createElement('h3');h.textContent=name;const s=document.createElement('div');s.className='provider-state';s.textContent='● Doğrulanmadı';const p=document.createElement('p');p.textContent=desc;c.append(h,s,p);grid.append(c)});
}
function nav(view){
 document.querySelectorAll('.view').forEach(x=>x.classList.toggle('current',x.id===view));
 document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===view));
 const titles={overview:'Ana Yönetici',agents:'Uzman Ajanlar',providers:'Model Sağlayıcıları',tasks:'Görev Merkezi',development:'Development Workspace',audit:'Test ve Denetim'};
 $('view-title').textContent=titles[view]||'Ana Yönetici';
}
function addTask(prompt,ids){
 const task={id:'ATOM-'+String(Date.now()).slice(-8),prompt,agents:ids,status:'Sınıflandırıldı · yürütme kapalı'};
 state.tasks.unshift(task);$('task-count').textContent=state.tasks.length;
 const list=$('task-list');list.replaceChildren();
 state.tasks.forEach(t=>{const c=document.createElement('article');c.className='task-card';const b=document.createElement('strong');b.textContent=t.id+' · '+t.status;const p=document.createElement('p');p.textContent=t.prompt;const s=document.createElement('div');s.className='task-status';s.textContent='Atanan: '+(t.agents.length?t.agents.map(id=>agents.find(a=>a.id===id)?.name||id).join(' · '):'Ana Yönetici');c.append(b,p,s);list.append(c)});
}
function bubble(kind,text){
 const el=document.createElement('div');el.className=kind==='user'?'user-msg':'assistant-msg';el.textContent=text;$('chat-feed').append(el);$('chat-feed').scrollTop=$('chat-feed').scrollHeight;return el;
}
function send(){
 const prompt=$('prompt').value.trim();if(!prompt)return;
 $('prompt').value='';bubble('user',prompt);
 let ids=[],statusText='';
 if(state.selectedAgent!=='ana_yonetici'){ids=[state.selectedAgent];statusText='Seçtiğin uzman ajana atandı.'}
 else {const r=route(prompt);ids=r.ids;statusText=ids.length?'Ana Yönetici görev alanını sınıflandırdı.':'Komut açık bir uzman alanına eşleşmedi; Ana Yönetici incelemesine bırakıldı.'}
 addTask(prompt,ids);
 const result=document.createElement('div');result.className='route-result';
 const strong=document.createElement('strong');strong.textContent=statusText;
 const p=document.createElement('div');p.textContent=ids.length?'Atanan ajanlar: '+ids.map(id=>agents.find(a=>a.id===id)?.name||id).join(' · '):'Atanan: Ana Yönetici';
 const small=document.createElement('small');small.textContent='Bu yalnızca yerel görev sınıflandırmasıdır. Model çağrısı: 0 · İşçi yürütmesi: kapalı · Ücretli fallback: kapalı.';
 result.append(strong,p,small);$('chat-feed').append(result);$('chat-feed').scrollTop=$('chat-feed').scrollHeight;
}
function openChat(){document.body.classList.add('chat-open');$('chat').setAttribute('aria-hidden','false');$('mascot').setAttribute('aria-expanded','true');setTimeout(()=>$('prompt').focus(),150)}
function closeChat(){document.body.classList.remove('chat-open');$('chat').setAttribute('aria-hidden','true');$('mascot').setAttribute('aria-expanded','false');$('chat').classList.remove('expanded');state.expanded=false}
$('mascot').addEventListener('click',openChat);$('open-chat-main').addEventListener('click',openChat);$('close-chat').addEventListener('click',closeChat);$('backdrop').addEventListener('click',closeChat);
$('expand-chat').addEventListener('click',()=>{state.expanded=!state.expanded;$('chat').classList.toggle('expanded',state.expanded)});
$('send').addEventListener('click',send);$('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});
$('agent-select').addEventListener('change',e=>state.selectedAgent=e.target.value);
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.view)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.goto)));
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('prompt').value=b.dataset.prompt;$('prompt').focus()}));
$('clear-tasks').addEventListener('click',()=>{state.tasks=[];$('task-count').textContent='0';$('task-list').innerHTML='<div class="empty">Henüz görev yok.</div>'});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeChat()});
initAgents();initProviders();
})();