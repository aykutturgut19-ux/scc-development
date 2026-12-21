'use strict';
(() => {
  if (window.parent !== window || new URLSearchParams(window.location.search).get('embed') === 'map') return;
  if (document.getElementById('scc-atom-root')) return;
  const agents=[{id:'ana_yonetici',label:'Ana Yönetici — otomatik yönlendir'},{id:'cement_sales',label:'Cement Sales Uzmanı'},{id:'chemical_expert',label:'Chemical Intelligence Uzmanı'},{id:'software_developer',label:'Yazılım Geliştirici'},{id:'researcher',label:'Araştırmacı'},{id:'independent_auditor',label:'Bağımsız Denetçi'},{id:'data_analyst',label:'Veri Analisti'}];
  const rules=[
    ['chemical_expert',['formülasyon','amin','tea','tipa','deipa','öğütme yardımcısı','dayanım artırıcı','dozaj','g/ton','blaine','c3s','c2s','c3a','c4af','hidrasyon','xrd','tg-dtg']],
    ['cement_sales',['müşteri','fabrika','çimento tesisi','ziyaret','numune','satış','teklif','fırsat','rakip','deneme']],
    ['software_developer',['kod','bug','arayüz','dashboard','api','gateway','bridge','github','vercel','kurulum','atom ai','ajan kur']],
    ['researcher',['literatür','makale','patent','yayın','kaynak taraması','araştırma','bilimsel kanıt']],
    ['independent_auditor',['denetle','audit','güvenlik incelemesi','kanıt doğrula','test sonucu','bağımsız inceleme','güvenlik','mutabakat']],
    ['data_analyst',['kpi','raporla','veri analizi','mutabakat','kayıt sayısı','istatistik','grafik','tutarsızlık']]
  ];
  const normalize=v=>String(v||'').toLocaleLowerCase('tr-TR').normalize('NFKC');
  const route=text=>{const value=normalize(text),ids=rules.filter(([,words])=>words.some(w=>value.includes(normalize(w)))).map(([id])=>id),unique=[...new Set(ids)];if(unique.length>1&&!unique.includes('independent_auditor'))unique.push('independent_auditor');return unique;};
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const root=el('div');root.id='scc-atom-root';
  const launcher=el('button','scc-atom-launcher');launcher.type='button';launcher.setAttribute('aria-label','Atom AI sohbetini aç');launcher.setAttribute('aria-expanded','false');
  const mascot=el('img');mascot.src='./atom/mascot.webp';mascot.alt='Atom AI';launcher.append(mascot,el('span','scc-atom-launcher-label','ATOM AI'));
  const panel=el('section','scc-atom-panel');panel.setAttribute('aria-label','Atom AI sohbeti');panel.setAttribute('aria-hidden','true');
  const head=el('div','scc-atom-head'),identity=el('div','scc-atom-identity'),mark=el('img','scc-atom-mark');mark.src='./atom/mascot.webp';mark.alt='';
  const identityText=el('div');identityText.append(el('strong','','Atom AI'),el('small','','Ana Yönetici · SCC'));identity.append(mark,identityText);
  const actions=el('div','scc-atom-actions'),expand=el('button','','⤢'),close=el('button','','×');expand.type=close.type='button';expand.setAttribute('aria-label','Atom çalışma alanını genişlet');close.setAttribute('aria-label','Sohbeti kapat');actions.append(expand,close);head.append(identity,actions);
  const status=el('div','scc-atom-status');status.append(el('i',''),el('span','','Görev sınıflandırma hazır'),el('b','','Model yürütme kapalı'));
  const feed=el('div','scc-atom-feed');feed.setAttribute('aria-live','polite');const welcome=el('div','scc-atom-message scc-atom-assistant');welcome.append(el('strong','','Merhaba, ben Atom.'),el('p','','Komutunu ilgili SCC uzmanına yönlendirebilirim. Bu arayüz şu anda sınıflandırma yapar; arka planda gerçek ajan veya sağlayıcı çağrısı başlatmaz.'));feed.append(welcome);
  const composer=el('div','scc-atom-composer'),top=el('div','scc-atom-composer-top'),agentLabel=el('label','scc-atom-agent-label','UZMAN'),select=el('select');select.setAttribute('aria-label','Görevlendirilecek uzman');
  agents.forEach(a=>{const o=el('option','',a.label);o.value=a.id;select.append(o);});agentLabel.append(select);top.append(agentLabel,el('span','scc-atom-lock','Ücretsiz yürütme doğrulaması bekleniyor'));
  const row=el('div','scc-atom-input-row'),input=el('textarea');input.rows=2;input.maxLength=1200;input.placeholder='Atom’a görevini yaz…';input.setAttribute('aria-label','Atom’a görevini yaz');const send=el('button','','↑');send.type='button';send.setAttribute('aria-label','Gönder');row.append(input,send);
  const foot=el('div','scc-atom-foot');foot.append(el('span','','Geçici görev görünümü'),el('span','','Ücretli model yok'));composer.append(top,row,foot);panel.append(head,status,feed,composer);root.append(launcher,panel);document.body.append(root);
  const tasks=[];
  function open(){panel.classList.add('is-open');panel.setAttribute('aria-hidden','false');launcher.setAttribute('aria-expanded','true');input.focus();}
  function shut(){panel.classList.remove('is-open');panel.setAttribute('aria-hidden','true');launcher.setAttribute('aria-expanded','false');}
  function submit(){const value=input.value.trim();if(!value)return;input.value='';const user=el('div','scc-atom-message scc-atom-user');user.textContent=value;feed.append(user);const ids=select.value==='ana_yonetici'?route(value):[select.value];tasks.unshift({text:value,agents:ids});const labels=ids.map(id=>agents.find(a=>a.id===id)?.label||id);const result=el('div','scc-atom-result');result.append(el('strong','',ids.length?'Ana Yönetici görevi sınıflandırdı.':'Ana Yönetici incelemesi gerekli.'),el('p','',ids.length?'Atanan: '+labels.join(' · '):'Uzman eşleşmesi bulunamadı.'),el('small','','Sadece yerel sınıflandırma · model çağrısı: 0 · işçi yürütmesi: kapalı · ücretli fallback: kapalı.'));feed.append(result);feed.scrollTop=feed.scrollHeight;}
  launcher.addEventListener('click',open);close.addEventListener('click',shut);send.addEventListener('click',submit);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit();}});expand.addEventListener('click',()=>{window.location.href='./atom/index.html';});document.addEventListener('keydown',e=>{if(e.key==='Escape')shut();});
  window.SCCAtomWidget=Object.freeze({route,taskCount:()=>tasks.length,close:shut,open});
})();