import {chromium} from '../../../browser/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {factories,regions} from './demo-data.mjs';
import {capacitySummary} from './domain.mjs';
const toolsRoot=path.resolve(import.meta.dirname,'../../..'),root=import.meta.dirname;
const artifacts=path.join(toolsRoot,'artifacts/agency-agents/phase3');fs.mkdirSync(artifacts,{recursive:true});
const result={passed:false,scope:'local-synthetic; not original 74 factories or original SVG',viewports:[],factorySelections:0,regionSelections:0,errors:[],externalRequests:[]};
const server=http.createServer((req,res)=>{if(req.url==='/favicon.ico'){res.writeHead(204).end();return;}const file=req.url==='/'?'index.html':req.url.slice(1);if(!['index.html','styles.css','app.mjs','domain.mjs','demo-data.mjs'].includes(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,file)));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;let browser;
try{
 browser=await chromium.launch({executablePath:path.join(toolsRoot,'browser/chrome-safe'),headless:true,chromiumSandbox:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings']});
 const context=await browser.newContext();await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();result.externalRequests.push(r.request().url());return r.abort();});
 for(const width of [1440,1024,768,390,320]){
  const page=await context.newPage();await page.setViewportSize({width,height:900});page.on('pageerror',e=>result.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
  await page.goto(origin);await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');
  assert.equal(await page.locator('#list').getAttribute('open'),null);
  assert.equal(await page.locator('#schematic button').count(),74);
  await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').textContent(),'İçeriğe geç');
  for(const region of regions){await page.getByRole('button',{name:region,exact:true}).click();const scoped=factories.filter(f=>f.region===region);assert.equal(await page.locator('#schematic button').count(),scoped.length);const expected=capacitySummary(scoped);assert.ok((await page.locator('#capacity').textContent()).includes(new Intl.NumberFormat('tr-TR').format(expected.knownTonsPerYear)));result.regionSelections++;}
  await page.getByRole('button',{name:'Tüm bölgeler',exact:true}).click();
  for(const factory of factories){const selector=page.locator('#schematic button').filter({hasText:factory.id.slice(-2)});await selector.click();await page.waitForFunction(id=>document.querySelector('#factory-card').dataset.factoryId===id,factory.id);assert.equal(await page.locator('#factory-name').textContent(),factory.name);await page.getByRole('button',{name:'Kapat',exact:true}).click();assert.equal(await page.locator('#factory-card').evaluate(d=>d.open),false);result.factorySelections++;}
  await page.locator('summary').click();await page.getByLabel('Tesis adına göre ara').fill('Sentetik tesis 01');await page.locator('#factory-list button').click();assert.equal(await page.locator('#factory-name').textContent(),'Sentetik tesis 01');assert.ok((await page.locator('#factory-meta').textContent()).includes('Bilinmiyor'));await page.keyboard.press('Escape');assert.equal(await page.locator(':focus').textContent(),'Sentetik tesis 01');
  assert.equal(new URL(page.url()).origin,origin);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const image=path.join(artifacts,`dashboard-${width}.png`);await page.screenshot({path:image,fullPage:true});result.viewports.push({width,overflow:false,screenshot:path.relative(toolsRoot,image)});await page.close();
 }
 assert.equal(result.externalRequests.length,0);assert.equal(result.errors.length,0);result.passed=true;
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(artifacts,'browser.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));}
