import {chromium} from 'playwright';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'../..'),base=path.join(root,'tools/examples/img2threejs');
const requests=[];
const server=http.createServer((req,res)=>{let file=path.resolve(base,'.'+decodeURIComponent(req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.png')?'image/png':'text/html; charset=utf-8');res.end(fs.readFileSync(file));requests.push({url:req.url,status:200});}catch{res.writeHead(404).end();requests.push({url:req.url,status:404});}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const errors=[],networkErrors=[];const result={passed:false};
try{
 browser=await chromium.launch({executablePath:path.join(root,'tools/browser/chrome-safe'),chromiumSandbox:true,headless:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings'],args:['--use-angle=swiftshader']});
 const context=await browser.newContext({viewport:{width:900,height:800}});
 await context.route('**/*',r=>r.request().url().startsWith(`http://127.0.0.1:${server.address().port}/`)?r.continue():r.abort());
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('requestfailed',r=>networkErrors.push(r.url()));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.sccTest,{timeout:15000});
 const a=await page.evaluate(()=>window.sccTest.metrics());await page.waitForTimeout(750);const b=await page.evaluate(()=>window.sccTest.metrics());
 Object.assign(result,{before:a,after:b});assert(b.frames>a.frames && b.angle>a.angle,'animation must advance');assert(b.meshCount>0 && b.triangles>0 && b.calls>0,'real geometry must render');assert(b.bounds.every(n=>Number.isFinite(n)&&n>0),'finite model bounds');assert(b.pixels.foreground>2000,'nonempty rendered silhouette');
 await page.click('#toggle');await page.waitForTimeout(100);const paused=await page.evaluate(()=>window.sccTest.metrics());await page.waitForTimeout(400);const pausedLater=await page.evaluate(()=>window.sccTest.metrics());assert.equal(pausedLater.angle,paused.angle,'pause must hold rotation');assert.equal(pausedLater.running,false);
 fs.mkdirSync(path.join(root,'tools/artifacts/img2threejs'),{recursive:true});await page.screenshot({path:path.join(root,'tools/artifacts/img2threejs/model.png')});
 await page.click('#toggle');await page.waitForFunction(angle=>window.sccTest.metrics().angle>angle,pausedLater.angle,{timeout:10000});const resumed=await page.evaluate(()=>window.sccTest.metrics());assert(resumed.angle>pausedLater.angle,'resume must advance');
 assert.equal(errors.length,0);assert.equal(networkErrors.length,0);Object.assign(result,{passed:true,before:a,after:b,paused:pausedLater,resumed,externalRequestsBlocked:true});
}catch(e){result.error=e.message;process.exitCode=1;}finally{Object.assign(result,{errors,networkErrors,requests});fs.writeFileSync(path.join(root,'tools/reports/phase2/img-render-animation.json'),JSON.stringify(result,null,2)+'\n');if(browser)await browser.close();await new Promise(r=>server.close(r));console.log(JSON.stringify(result,null,2));}
