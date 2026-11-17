import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..'), base=path.join(root,'tools/examples/taste');
const server=http.createServer((req,res)=>{const name=req.url==='/'?'index.html':req.url.slice(1);if(!['index.html','bad.html'].includes(name)){res.writeHead(404).end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(base,name)));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;const results=[];const errors=[];
try{
 browser=await chromium.launch({executablePath:path.join(root,'tools/browser/chrome-safe'),headless:true,chromiumSandbox:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader','--unsafely-disable-devtools-self-xss-warnings']});
 const context=await browser.newContext();await context.route('**/*',r=>r.request().url().startsWith(`http://127.0.0.1:${server.address().port}/`)?r.continue():r.abort());
 for(const width of [1440,1024,768,390]){
  const page=await context.newPage({viewport:{width,height:900}});await page.setViewportSize({width,height:900});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,h1Visible:document.querySelector('h1').getBoundingClientRect().width>0,headingColor:getComputedStyle(document.querySelector('h1')).color}));
  const file=path.join(root,`tools/artifacts/taste/viewport-${width}.png`);fs.mkdirSync(path.dirname(file),{recursive:true});await page.screenshot({path:file});results.push({width,...metrics,screenshot:`tools/artifacts/taste/viewport-${width}.png`,bytes:fs.statSync(file).size});await page.close();
 }
 const negative=await context.newPage();await negative.setViewportSize({width:390,height:844});await negative.goto(`http://127.0.0.1:${server.address().port}/bad.html`);const negativeOverflow=await negative.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 const result={baseline:results,negativeOverflow,consoleErrors:errors,passed:results.every(x=>!x.overflow&&x.h1Visible&&x.bytes>1000)&&negativeOverflow&&errors.length===0};fs.writeFileSync(path.join(root,'tools/reports/phase2/taste-visual.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
