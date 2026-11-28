import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from '../browser/node_modules/playwright/index.mjs';
const root=path.resolve(import.meta.dirname,'../..');
const bundle=JSON.parse(fs.readFileSync(path.join(root,'tools/scc-roadmap-preview/main-roadmap06-bundle.json'),'utf8'));
const source=bundle.files.find(x=>x.file==='ai-panel.js').data,csrf='a'.repeat(64);
const html='<!doctype html><html lang="tr"><meta name="viewport" content="width=device-width,initial-scale=1"><body><div id="agentConnection"></div><div id="agentConnectionNote"></div><section id="agentHub"><div class="card wide"></div></section><script src="/ai-panel.js"></script></body></html>';
let mode='model_assisted_local_analysis',posts=[],external=0;
const server=http.createServer(async(req,res)=>{
 const json=(x,status=200)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(x));
 if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
 if(req.url==='/ai-panel.js')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(source);
 if(req.url==='/api/context'){
  if(req.method==='GET')return json({aiConfigured:true,csrf});
  let b='';for await(const c of req)b+=c;
  const x=JSON.parse(b);
  if(req.headers['x-scc-csrf']!==csrf||req.headers.authorization||Object.keys(x).join(',')!=='role'||!['analyst','agent'].includes(x.role))return json({error:'scope_denied'},403);
  posts.push({role:x.role,mode});
  if(mode==='error')return json({error:'model_http_401'},502);
  return json({ok:true,role:x.role,mode,provider:mode==='local_quota_fallback'?null:'cloudflare/ai',answer:'Fixture '+x.role+' <img src=x onerror=alert(1)>'});
 }
 return res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;try{
 browser=await chromium.launch({executablePath:path.join(root,'tools/browser/chrome-safe'),headless:true,chromiumSandbox:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings']});
 const ctx=await browser.newContext();
 await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external++;return r.abort()});
 for(const width of [1440,768,390,320]){
  mode='model_assisted_local_analysis';
  const p=await ctx.newPage();await p.setViewportSize({width,height:900});await p.goto(origin);
  for(const role of ['analyst','agent']){
   await p.locator('button[data-role="'+role+'"]').click();
   await p.waitForFunction(role=>document.getElementById('sccAiOutput')?.textContent.includes('Fixture '+role),role);
   assert((await p.locator('#agentConnection').textContent()).includes('cloudflare/ai'));
   assert.equal(await p.locator('#sccAiOutput img').count(),0);
  }
  mode='local_quota_fallback';await p.locator('button[data-role="agent"]').click();await p.waitForFunction(()=>document.getElementById('agentConnection')?.textContent.includes('AI kotası dolu'));assert((await p.locator('#agentConnectionNote').textContent()).includes('Harici AI yanıtı değil'));
  mode='error';await p.locator('button[data-role="analyst"]').click();await p.waitForFunction(()=>document.getElementById('sccAiOutput')?.textContent.includes('Model yetkilendirmesi başarısız'));
  assert.equal(await p.locator('button[data-role="agent"]').isEnabled(),true);await p.close();
 }
 assert.equal(posts.length,16);assert.equal(external,0);
 console.log('SCC_EXACT_PANEL_BROWSER_PASS viewports=4 roleClicks=16 mockAPI=true externalRequests=0');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
