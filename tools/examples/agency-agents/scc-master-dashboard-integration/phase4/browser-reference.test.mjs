import {chromium} from '../../../../browser/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=import.meta.dirname, toolsRoot=path.resolve(root,'../../../../');
const out=path.join(toolsRoot,'artifacts/agency-agents/reference');
fs.mkdirSync(out,{recursive:true});
const mime=(p)=>p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'text/javascript; charset=utf-8':p.endsWith('.b64')?'text/plain; charset=utf-8':'application/octet-stream';
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');let pathname=decodeURIComponent(u.pathname);if(pathname==='/')pathname='/index.html';if(pathname==='/api/crm'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,items:[{name:'Synthetic visit',date:'2026-11-21'}]}));return;}if(pathname==='/api/metrics'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,counts:{visits:1,trials:0,samples:0}}));return;}const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime(file)}).end(fs.readFileSync(file))});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const report={scope:'reference target; synthetic CRM API, real local factory data; sandboxed browser',viewports:[],passed:false};
let browser;
try{
 browser=await chromium.launch({executablePath:path.join(toolsRoot,'browser/chrome-safe'),headless:true,chromiumSandbox:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings']});
 for(const width of [1440,768,390,320]){
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#metrics .metric').first().waitFor();
  assert.equal(await page.locator('#metrics .metric').count(),4);
  assert.equal(await page.locator('.bottom .card').count(),4);
  assert.equal(await page.locator('#capacityBars .bar-row').count(),7);
  assert.equal(await page.locator('#regionLegend button').count(),7);
  assert.equal(await page.locator('#donutTotal').innerText().then(s=>s.includes('74')),true);
  if(width<=720){await page.locator('#menu').click();assert.equal(await page.locator('#sidebar').evaluate(el=>el.classList.contains('open')),true);await page.locator('#menu').click();}
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  await page.screenshot({path:path.join(out,'dashboard-'+width+'.png'),fullPage:true});
  report.viewports.push({width,overflowPx:overflow,metrics:4,bottomCards:4,regionRows:7});
  assert.ok(overflow<=2,'horizontal overflow at '+width+': '+overflow);
  await page.close();
 }
 report.passed=true;
}finally{if(browser)await browser.close();server.close();fs.writeFileSync(path.join(out,'reference-browser-report.json'),JSON.stringify(report,null,2))}
console.log(JSON.stringify(report,null,2));
