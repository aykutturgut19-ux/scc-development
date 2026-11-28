'use strict';const a=require('node:assert/strict'),m=require('./decision-engine.js'),fs=require('node:fs'),path=require('node:path');
const week=(partial)=>({start:'2026-11-16',end:'2026-11-22',partial,stages:['visits','samples','trials','offers','sales'].map(key=>({key,records:0,facilities:0}))});
const base={id:'a'.repeat(32),name:'Fixture',score:30,latest:{trial:'2026-11-18'},production2025:100,productionMethod:'Bölgesel KKO tahmini',technical:{cement:'CEM II/A-LL 42.5 R',dose:500}};
const radar={mode:'live_notion_radar',modelCalls:0,writes:0,rows:[base],weekly:[week(false),week(true)],asOf:'2026-11-28'};
const x=m.report(radar);a.equal(x.rows[0].production.kind,'method_not_company_disclosed');a.equal(x.coverage.trialFollowups,1);a.equal(x.rows[0].technical,undefined);a.equal(x.scienceAsOf,undefined);a.equal(x.coverage.relatedLiterature,undefined);a(x.rows[0].actions[0].includes('müşteri'));
a.throws(()=>m.report({...radar,rows:[base,base]}));a.throws(()=>m.report({...radar,weekly:[]}));a.equal(m.report({...radar,rows:[{...base,production2025:null,score:null}] }).rows[0].production.kind,'unknown');
for(const f of ['decision.js','decision-engine.js','decision.html'])a(!/science-snapshot|\/science\.html|\/optimize\.html/.test(fs.readFileSync(path.join(__dirname,f),'utf8')));
for(const f of ['science.js','science.html','optimize.js','optimize.html'])a(!/\/api\/radar|\/radar\.html|\/decision\.html/.test(fs.readFileSync(path.join(__dirname,f),'utf8')));
console.log('CCI_TWO_DOMAIN_SEPARATION_CONTRACT_PASS');