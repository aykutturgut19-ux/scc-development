const a=require('node:assert/strict'),m=require('./formulator-engine.js'),d=require('./formulation-candidates.json'),s=require('./science-snapshot.json'),fs=require('node:fs'),path=require('node:path');
a.equal(d.length,5);a(d.every(x=>Math.abs(x.components.reduce((s,c)=>s+c.weight,0)-100)<1e-6));
const c=m.select(d,s,'strength28').find(x=>x.basis==='dry_active');a(c);const input=c.components.map(()=>({active:50,price:2}));
const r=m.batch(c,{total:1000,activePct:20,inputs:input,waterPrice:0});a(r.ok);a(Math.abs(r.lines.reduce((s,x)=>s+x.kg,0)-400)<1e-6);a(Math.abs(r.water-600)<1e-6);a(Math.abs(r.costPerKg-.8)<1e-6);
a(!m.batch(c,{total:1000,activePct:80,inputs:input,waterPrice:0}).ok);a(!m.batch(c,{total:1000,activePct:20,inputs:input.map(x=>({...x,active:null})),waterPrice:0}).ok);
a(!m.batch(d.find(x=>x.basis==='basis_unconfirmed'),{total:1000,inputs:[{price:1},{price:1}]}).ok);
const as=d.find(x=>x.basis==='as_supplied');a(m.batch(as,{total:1000,inputs:as.components.map(()=>({price:1}))}).ok);
a(m.select(d,s,'energy').length>=1);for(const f of ['formulator.html','formulator.js','formulator-engine.js','science.html'])a(!/\/api\/radar|\/radar\.html|\/decision\.html/.test(fs.readFileSync(path.join(__dirname,f),'utf8')));
console.log('CCI_FORMULATOR_SOURCE_BASIS_MASS_BALANCE_COST_PASS');