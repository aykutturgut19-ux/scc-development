'use strict';
const assert=require('node:assert/strict');
function handler(snapshot,env=process.env){return(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 const host=req.headers.host,canonical=env.VERCEL_URL;
 if(env.VERCEL_ENV!=='preview'||host!==canonical||!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(canonical||''))return res.status(403).json({ok:false,error:'preview_denied'});
 if(req.method!=='POST'||req.headers.origin!=='https://'+host||req.headers['sec-fetch-site']!=='same-origin'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return res.status(403).json({ok:false,error:'request_denied'});
 return res.status(200).json(snapshot);
}}
function selftest(){
 const host='scc-master-dashboard-integration-test-aykutturgut19-5511.vercel.app',env={VERCEL_URL:host,VERCEL_ENV:'preview'},snapshot={mode:'verified_snapshot',factories:[{id:'synthetic',name:'Synthetic'}],research:{'Kaynak':1}},request={method:'POST',headers:{host,origin:'https://'+host,'sec-fetch-site':'same-origin','content-type':'application/json'}};
 const check=(r,e,code)=>{const res={headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(data){this.data=data;return this}};handler(snapshot,e)(r,res);assert.equal(res.code,code);assert.equal(res.headers['Cache-Control'],'private, no-store');if(code!==200)assert(!res.data.factories);else assert.deepEqual(res.data,snapshot);};
 check(request,env,200);check(request,{...env,VERCEL_ENV:'production'},403);check(request,{...env,VERCEL_ENV:'development'},403);check({...request,method:'GET'},env,403);check({...request,headers:{...request.headers,host:'wrong.example'}},env,403);check({...request,headers:{...request.headers,origin:'https://wrong.example'}},env,403);check({...request,headers:{...request.headers,'sec-fetch-site':'cross-site'}},env,403);check({...request,headers:{...request.headers,'sec-fetch-site':undefined}},env,403);check({...request,headers:{...request.headers,'content-type':'text/plain'}},env,403);console.log('SCC_SNAPSHOT_CONTRACT_OK');
}
if(require.main===module)selftest();
module.exports={handler};
// MR3-01: candidate-only release boundary. No bundle is approved for publication.
function assertReleaseBundle(name,bundle){
 if(name!=='main-roadmap06-bundle.json')throw Error('release_bundle_not_allowlisted');
 if(!bundle||typeof bundle!=='object'||!Array.isArray(bundle.files)||bundle.mr3ReleasePolicy?.status!=='candidate_only'||bundle.mr3ReleasePolicy?.requiresVercelProtection!==true)throw Error('release_contract_invalid');
 // A bundle's own metadata cannot grant release permission. Approval remains outside this candidate.
 throw Error('release_approval_required');
}
module.exports.assertReleaseBundle=assertReleaseBundle;
