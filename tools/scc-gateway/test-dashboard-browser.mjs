import {chromium} from '../browser/node_modules/playwright/index.mjs';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const report={scope:'exact recovered dashboard source, synthetic API fixtures; no external calls',viewports:[],roleClicks:0};
const metrics={ok:true,counts:{visits:3,samples:2,trials:1},completed:2,periodVisits:3,monthly:[1,1,1,0,0,0,0],audit:{duplicateCount:0,sourceRecords:{visits:3,samples:2,trials:1},uniqueRecords:{visits:3,samples:2,trials:1}},asOf:'2026-11-27T00:00:00Z'};
const csrf='a'.repeat(64);let posts=[],session='vercel_preview';
const server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://127.0.0.1');const json=v=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(v));
if(u.pathname==='/api/ai'){if(req.method==='GET')return json({ok:true,configured:true,session,csrf});let body='';for await(const chunk of req)body+=chunk;const d=JSON.parse(body);if(req.headers['x-scc-csrf']!==csrf||req.headers.authorization){res.writeHead(403).end();return;}posts.push(d.role);return json({ok:true,role:d.role,source:'notion_mcp',answer:'Sentetik '+d.role+' yanıtı <img src=x onerror=alert(1)>'});}
if(u.pathname==='/api/metrics')return json(metrics);
if(u.pathname==='/api/crm')return json({ok:true,type:u.searchParams.get('type'),items:[]});
if(u.pathname.startsWith('/api/'))return json({ok:false});
if(u.pathname==='/favicon.ico')return res.writeHead(204).end();
const p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();
const ext=path.extname(p);res.writeHead(200,{'Content-Type':ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'application/javascript; charset=utf-8':'text/plain'}).end(fs.readFileSync(p));
});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
try{browser=await chromium.launch({executablePath:path.resolve(import.meta.dirname,'../browser/chrome-safe'),headless:true,chromiumSandbox:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings']});const ctx=await browser.newContext();await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
for(const target of ['preview','production']){session='vercel_'+target;for(const width of [1440,768,390,320]){
const page=await ctx.newPage();await page.setViewportSize({width,height:900});await page.goto(origin);await page.waitForSelector('#nav a[href="./workspace.html#agentHub"]',{state:'attached'});assert.equal(await page.locator('#mapPanel iframe').count(),1);
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'main overflow '+width);
if(width<=768){const menu=page.locator('#menu');if(await menu.isVisible())await menu.click();}
const link=page.locator('#nav a[href="./workspace.html#agentHub"]');if(await link.isVisible())await link.click();else await page.goto(origin+'/workspace.html#agentHub');
await page.waitForSelector('#sccAiControls');await page.waitForFunction(()=>document.getElementById('sccAiAccess')?.hidden===true);
assert.equal(await page.locator('#sccAiAccess').isVisible(),false);
for(const role of ['analyst','agent']){await page.locator('#sccAiControls button[data-role="'+role+'"]').click();await page.waitForFunction(role=>document.getElementById('sccAiOutput')?.textContent.includes('Sentetik '+role+' yanıtı'),role);assert.equal(await page.locator('#sccAiOutput img').count(),0);report.roleClicks++;}
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'workspace overflow '+width);
report.viewports.push({target,width});await page.close();}}
assert.deepEqual(posts,Array.from({length:8},()=>['analyst','agent']).flat());report.passed=true;console.log('SCC_DASHBOARD_BROWSER='+JSON.stringify(report));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
