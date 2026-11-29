(()=>{'use strict';
const $=id=>document.getElementById(id),status=$('cs03Status'),summary=$('cs03Summary'),list=$('cs03Actions'),refresh=$('cs03Refresh');
if(!status||!summary||!list||!refresh)return;
let actions=[],asOf='',ready=false;
const filters=document.createElement('div');filters.id='cs03Filters';filters.hidden=true;
const label=document.createElement('label');label.htmlFor='cs03ActionFilter';label.textContent='Takip listesi: ';
const select=document.createElement('select');select.id='cs03ActionFilter';
for(const [value,text] of [['all','Tümü'],['overdue','Gecikmiş'],['undated','Termin yok'],['dated','Terminli']]){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o)}
const count=document.createElement('p');count.id='cs03ActionCount';count.setAttribute('role','status');
filters.append(label,select,count);list.before(filters);
const source=document.createElement('p');source.id='cs03SourceAccess';
const sourceLink=document.createElement('a');sourceLink.href='https://app.notion.com/p/23c563a34451475da1fdcd9436b49f6a';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.textContent='Tüm aksiyonları Notion’da aç';
source.append(sourceLink,document.createTextNode(' · Doğrudan kaynak; öneri listesi dışında kalan kayıtlar da burada.'));list.after(source);
const freshness=document.createElement('p');freshness.id='cs03Freshness';freshness.hidden=true;status.after(freshness);

const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const category=t=>!date(t.due)?'undated':t.due<asOf?'overdue':'dated';
function render(){list.replaceChildren();if(!ready)return;
 const shown=actions.filter(t=>select.value==='all'||category(t)===select.value);
 count.textContent=shown.length+' / '+actions.length+' önerilen takip gösteriliyor. Bu liste tüm açık aksiyonların tamamı olmayabilir.';
 for(const t of shown){const li=document.createElement('li'),link=document.createElement('a');link.textContent=t.name+' · '+(t.kind??'Takip')+' · '+(date(t.due)?t.due:'Termin yok');if(/^[a-f0-9]{32}$/.test(t.id)){link.href='https://app.notion.com/p/'+t.id;link.rel='noopener noreferrer';link.target='_blank'}li.append(link);if(category(t)==='overdue')li.append(document.createTextNode(' · Gecikmiş'));list.append(li)}
 if(!shown.length){const li=document.createElement('li');li.textContent='Bu filtrede önerilen takip yok.';list.append(li)}
}
select.addEventListener('change',render);
async function load(){refresh.disabled=true;status.textContent='Canlı veri okunuyor…';summary.textContent='';list.replaceChildren();actions=[];ready=false;filters.hidden=true;freshness.hidden=true;freshness.textContent='';
try{const x=await window.SCCLive.load();const a=x.commercial?.analyst,g=x.commercial?.agent;
if(x.mode!=='live_notion'||a?.domain!=='cement_sales'||g?.domain!=='cement_sales'||a.writes!==0||g.writes!==0||!date(a.asOf)||!Array.isArray(g.actions))throw Error('unavailable');
status.textContent='Canlı Notion · '+a.asOf+' · Yerel analiz';
const observed=typeof x.asOf==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(x.asOf)?Date.parse(x.asOf):NaN;
freshness.textContent=(Number.isFinite(observed)?'Son kaynak okuması: '+new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Istanbul'}).format(observed)+' TSİ':'Son kaynak okuma saati doğrulanamadı')+' · Yenileme 2 dakikaya kadar önbellekteki doğrulanmış veriyi kullanabilir.';
freshness.hidden=false;
summary.textContent='Doğrulanmış tesis: '+a.verified+' · Aktif müşteri: '+(a.activeCustomers??'Bilinmiyor')+' · Tedarikçi kaydı: '+a.ownSupplierEvidence+' · Açık takip: '+a.openActions+' · Tarihsiz: '+a.undatedActions+' · Gecikmiş: '+a.overdueActions+' · İnceleme: '+a.rejected;
const e=x.commercial.engagement;if(e?.definition==='highest_documented_engagement_not_current_customer_status')summary.textContent+=' · Belgelenmiş en ileri temas (müşteri statüsü değil): Deneme '+e.counts.Deneme+', Numune '+e.counts.Numune+', Ziyaret '+e.counts.Ziyaret+', Temas kanıtı yok '+e.counts['Belgelenmiş temas yok']+' · Teklif/satış kayıtları: '+(e.salesRows??'Doğrulanamadı');
actions=g.actions.filter(t=>t&&typeof t.name==='string');asOf=a.asOf;select.value='all';ready=true;filters.hidden=false;render();
}catch{status.textContent='Ticari takip doğrulanamadı; müşteri statüsü ve aksiyonlar tahmin edilmedi.';summary.textContent='';list.replaceChildren();actions=[];ready=false;filters.hidden=true;freshness.hidden=true;freshness.textContent='';}finally{refresh.disabled=false}}
refresh.addEventListener('click',load);
})();
