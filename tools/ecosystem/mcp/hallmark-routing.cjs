'use strict';
// Select exactly one design authority; browser QA remains separate. No tool dispatch.
const PIN='04977e15f3dfd6ee4b74c887dac3eb52665d6c92';
const SKILL='d27771723e827baa5e2b34d01492783a42df9174';
function route(r){
 if(!r||!['new-page','existing-change','audit','redesign','3d'].includes(r.scope)||typeof r.explicitHallmark!=='boolean'||typeof r.lockedDesign!=='boolean'||typeof r.approvedRedesign!=='boolean'||r.production!==false||r.paidFallback!==false||r.modelDispatch!==false)throw Error('DESIGN_POLICY_DENIED');
 if(r.scope==='redesign'&&(!r.explicitHallmark||!r.approvedRedesign||r.lockedDesign))throw Error('REDESIGN_DENIED');
 if(r.scope==='3d'&&r.explicitHallmark)throw Error('DESIGN_CONFLICT');
 let primary;
 if(r.scope==='3d')primary='img2threejs';
 else if(r.scope==='audit')primary=r.explicitHallmark?'Hallmark':'Impeccable';
 else if(r.scope==='new-page')primary=r.lockedDesign?'Awesome DESIGN.md':'Hallmark';
 else if(r.scope==='redesign')primary='Hallmark';
 else primary=r.lockedDesign?'Awesome DESIGN.md':'Taste Skill';
 const readOnly=r.scope==='audit';
 return {primary,readOnly,preserveDesign:r.lockedDesign||r.scope==='existing-change'||readOnly,qa:'Playwright',otherAuthoringProfilesDisabled:true,upstream:primary==='Hallmark'?{commit:PIN,skillBlob:SKILL,version:'2.0.0'}:null,externalComp:false,externalAssets:false,dispatch:false,modelCalls:0,production:false};
}
if(require.main===module){try{const fs=require('node:fs');console.log(JSON.stringify(route(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))))}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={route};
