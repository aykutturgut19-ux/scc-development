'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const html=fs.readFileSync(path.join(root,'workspace.html'),'utf8'),script=fs.readFileSync(path.join(root,'ai-panel.js'),'utf8');
assert.equal((html.match(/src="\/ai-panel\.js"/g)||[]).length,1);
assert.equal((html.match(/id="agentHub"/g)||[]).length,1);
assert(!script.includes('localStorage'));assert(!script.includes('innerHTML'));
class El{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.value='';this.textContent='';}append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs}setAttribute(){}addEventListener(name,fn){this.events[name]=fn;}focus(){this.focused=true;}querySelector(){return card;}}
const hub=new El('section'),card=new El('div'),status=new El('div'),note=new El('p');
const walk=(el,id)=>el.id===id?el:el.children.map(c=>walk(c,id)).find(Boolean);
const document={getElementById(id){return ({agentHub:hub,agentConnection:status,agentConnectionNote:note})[id]||walk(card,id)},createElement(tag){return new El(tag)}};
let posts=[],fail=false;
const fetch=async(url,o)=>{assert.equal(url,'/api/ai');if(o.method!=='POST')return {json:async()=>({configured:true})};posts.push(JSON.parse(o.body));assert.equal(o.headers.Authorization,'Bearer synthetic');if(fail)return {ok:false,status:502,json:async()=>({error:'model_auth_failed'})};const role=posts.at(-1).role;return {ok:true,status:200,json:async()=>({ok:true,role,source:'notion_mcp',answer:'<img src=x onerror=alert(1)>'})}};
(async()=>{vm.runInNewContext(script,{document,fetch});const token=document.getElementById('sccAiAccess'),question=document.getElementById('sccAiQuestion'),out=document.getElementById('sccAiOutput');const buttons=card.children[0].children.find(c=>c.className==='sccAiButtons').children;await buttons[0].events.click();assert.equal(posts.length,0);assert(token.focused);token.value='synthetic';question.value='test';await buttons[0].events.click();await buttons[1].events.click();assert.deepEqual(posts.map(x=>x.role),['analyst','agent']);assert.equal(out.textContent,'<img src=x onerror=alert(1)>');assert.equal(out.children.length,0);fail=true;await buttons[0].events.click();assert.equal(out.textContent,'Model kimlik doğrulaması başarısız.');assert(buttons.every(x=>!x.disabled));console.log('SCC_AI_PANEL_DOM_CONTRACT_OK');})().catch(e=>{console.error(e);process.exitCode=1});
