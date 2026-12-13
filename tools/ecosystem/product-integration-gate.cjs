'use strict';
// SCC product integration gate: runs locally and in a free GitHub runner.
// Evidence is required before a tool can be called integrated.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json'),'utf8'));
const four=['Agency Agents','Taste Skill','Impeccable','img2threejs'];
const all=manifest.tools;
require('./evidence-gate.cjs').validate(manifest);
for(const name of four)assert(all.some(x=>x.name===name),'missing '+name);
const result={schema_version:1,scope:'SCC isolated integration',tools:[],integrated:0,blocked:0};
for(const t of all){
  const entry={name:t.name,status:t.status,priority:four.includes(t.name)};
  if(t.status==='integrated'){
    assert(t.source_change&&t.regression_evidence,'missing integration proof: '+t.name);
    for(const field of ['source_change','regression_evidence']){
      const evidence=t[field];
      assert(typeof evidence==='string'&&evidence.trim(),'empty '+field+' for '+t.name);
      assert(!path.isAbsolute(evidence)&&!evidence.includes('..'),'unsafe evidence path');
      assert(fs.existsSync(path.join(root,evidence)),'missing evidence: '+evidence);
    }
    result.integrated++;
  }
  if(t.status==='blocked')result.blocked++;
  result.tools.push(entry);
}
console.log(JSON.stringify(result,null,2));
console.error('SCC_ECOSYSTEM_GATE_PASS '+all.length+' inventoried; '+result.integrated+' source-verified integrations');
