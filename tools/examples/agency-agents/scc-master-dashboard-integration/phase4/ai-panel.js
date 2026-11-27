'use strict';
(function(){
 const hub=document.getElementById('agentHub'),status=document.getElementById('agentConnection'),note=document.getElementById('agentConnectionNote');
 if(!hub||!status||!note||document.getElementById('sccAiControls'))return;
 const card=hub.querySelector('.card.wide');if(!card)return;
 const panel=document.createElement('div');panel.id='sccAiControls';
 const title=document.createElement('h3');title.textContent='AI Analist ve AI Agent';panel.append(title);
 const info=document.createElement('p');info.className='muted';info.textContent='Salt okunur. Gerçek CRM sayısal özetleri ve Notion arama kanıtı kullanılır. Kayıt bazında KPI doğrulaması henüz kapsam dışıdır.';panel.append(info);
 const label=document.createElement('label');label.textContent='Güvenli AI erişim anahtarı';label.htmlFor='sccAiAccess';panel.append(label);
 const token=document.createElement('input');token.id='sccAiAccess';token.type='password';token.autocomplete='off';token.placeholder='Mevcut AI erişim anahtarı (OpenRouter anahtarı değil)';panel.append(token);
 const qLabel=document.createElement('label');qLabel.textContent='Sorunuz (müşteri adı veya gizli bilgi girmeyin)';qLabel.htmlFor='sccAiQuestion';panel.append(qLabel);
 const question=document.createElement('textarea');question.id='sccAiQuestion';question.maxLength=600;question.rows=3;question.value='Ziyaret, numune, endüstriyel deneme ve ziyaret KPI verilerini değerlendir; eksik verileri belirt.';panel.append(question);
 const buttons=document.createElement('div');buttons.className='sccAiButtons';panel.append(buttons);
 const output=document.createElement('div');output.id='sccAiOutput';output.setAttribute('role','status');output.setAttribute('aria-live','polite');output.className='muted';panel.append(output);
 let csrf=null;const controls=[];
 async function ask(role){
  if(!csrf&&!token.value.trim()){output.textContent='AI erişim anahtarı gerekli.';token.focus();return;}
  if(!question.value.trim()){output.textContent='Sorunuzu yazın.';return;}
  controls.forEach(b=>b.disabled=true);output.textContent='Gerçek veriler okunuyor ve model yanıtı hazırlanıyor…';status.textContent='İşlem sürüyor';
  try{
   if(csrf){const session=await fetch('/api/ai',{cache:'no-store',credentials:'same-origin'}).then(r=>r.json());if(!['vercel_preview','vercel_production'].includes(session.session)||typeof session.csrf!=='string')throw Error('Güvenli oturum doğrulanamadı.');csrf=session.csrf;}
   const r=await fetch('/api/ai',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...(csrf?{'X-SCC-CSRF':csrf}:{Authorization:'Bearer '+token.value.trim()})},body:JSON.stringify({role,question:question.value.trim()})});
   const d=await r.json();if(!r.ok||d.ok!==true||typeof d.answer!=='string'||d.role!==role||d.source!=='notion_mcp'){const messages={unauthorized:'Erişim anahtarı geçersiz.',not_configured:'AI erişimi henüz yapılandırılmadı.',model_auth_failed:'Model kimlik doğrulaması başarısız.',model_rate_limited:'Ücretsiz model kullanım sınırına ulaşıldı.',notion_read_failed:'Notion erişimi başarısız.',metrics_unavailable:'CRM özetleri alınamadı.'};throw Error(messages[d.error]||'AI yanıtı doğrulanamadı. HTTP '+r.status);}
   output.textContent=d.answer;status.textContent=(role==='analyst'?'AI Analist':'AI Agent')+' · Yanıt doğrulandı';note.textContent='Merkezi MCP ve model yanıtı doğrulandı; kayıtlar değiştirilmedi.';
  }catch(e){output.textContent=e.message||'Bağlantı hatası';status.textContent='Yanıt doğrulanamadı';}
  finally{controls.forEach(b=>b.disabled=false);}
 }
 for(const [role,name] of [['analyst','AI Analist · Değerlendir'],['agent','AI Agent · Aksiyon öner']]){const b=document.createElement('button');b.type='button';b.dataset.role=role;b.textContent=name;b.addEventListener('click',()=>ask(role));buttons.append(b);controls.push(b);}
 card.replaceChildren(panel);
 fetch('/api/ai',{cache:'no-store',credentials:'same-origin'}).then(r=>r.json()).then(d=>{if(['vercel_preview','vercel_production'].includes(d.session)&&typeof d.csrf==='string'){csrf=d.csrf;token.hidden=true;label.hidden=true;}status.textContent=d.configured?'Sunucu yapılandırıldı':'AI erişimi yapılandırma bekliyor';note.textContent='Gerçek model sonucu, rol seçilip istek gönderildiğinde doğrulanır.'}).catch(()=>{status.textContent='Durum doğrulanamadı';});
})();