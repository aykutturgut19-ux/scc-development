const c=require('node:crypto');
const base='https://mcp.notion.com',resource=base+'/mcp',path='/api/scc/oauth/notion/';
const rnd=()=>c.randomBytes(32).toString('base64url');
async function json(url,opts={}){const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('upstream_'+r.status);return r.json();}
function endpoint(v){if(new URL(v).origin!==base)throw Error('endpoint');return v;}
function key(){const s=process.env.SCC_OAUTH_VAULT_KEY;if(!s||s.length<32)throw Error('key');return c.createHash('sha256').update(s).digest();}
function seal(id,v){const iv=c.randomBytes(12),a=c.createCipheriv('aes-256-gcm',key(),iv);a.setAAD(Buffer.from(id));const b=Buffer.concat([a.update(JSON.stringify(v)),a.final()]);return Buffer.concat([iv,a.getAuthTag(),b]).toString('base64url');}
function open(id,v){const b=Buffer.from(v,'base64url'),d=c.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));}
async function db(p,body){const k=process.env.CCI_SUPABASE_SECRET_KEY;if(!k)throw Error('db_key');const h={apikey:k,'Content-Type':'application/json',Prefer:'return=minimal'};if(k.split('.').length===3)h.Authorization='Bearer '+k;const r=await fetch('https://ejprvnsbptlrjyitlazl.supabase.co/rest/v1/'+p,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('db_'+r.status);return r.status===201||r.status===204?null:r.json();}
const form=(url,p)=>json(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(p)});
module.exports=async(req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');let stage='init';try{
if(req.method!=='GET')return res.status(405).end();
const host=process.env.VERCEL_URL;if(!/^scc-master-dashboard-integration-[a-z0-9-]+-aykutturgut19-5511\.vercel\.app$/.test(host||'')||req.headers.host!==host)throw Error('host');
const redirect='https://'+host+path+'callback',u=new URL(req.url,'https://'+host);
if(u.pathname===path+'start'){
stage='registration';const m=await json(base+'/.well-known/oauth-authorization-server');if(m.issuer!==base||!m.code_challenge_methods_supported?.includes('S256'))throw Error('metadata');
const reg=await json(endpoint(m.registration_endpoint),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'SCC Central Gateway',redirect_uris:[redirect],grant_types:['authorization_code','refresh_token'],response_types:['code'],token_endpoint_auth_method:'none'})});if(!reg.client_id||reg.client_secret||reg.token_endpoint_auth_method!=='none')throw Error('registration');
const state=rnd(),verifier=rnd(),browser=rnd(),id='scc:oauth:session:'+state;
stage='session';await db('scc_gateway_vault',{id,ciphertext:seal(id,{browser,verifier,client:reg.client_id,token:endpoint(m.token_endpoint),redirect}),expires_at:new Date(Date.now()+600000).toISOString()});
const a=new URL(endpoint(m.authorization_endpoint));a.search=new URLSearchParams({response_type:'code',client_id:reg.client_id,redirect_uri:redirect,state,resource,code_challenge_method:'S256',code_challenge:c.createHash('sha256').update(verifier).digest('base64url')});
res.setHeader('Set-Cookie','__Host-sccoauth='+browser+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=600');return res.redirect(302,a.toString());
}
if(u.pathname!==path+'callback')return res.status(404).end();
stage='callback';const state=u.searchParams.get('state'),code=u.searchParams.get('code'),browser=(req.headers.cookie||'').match(/(?:^|; )__Host-sccoauth=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];if(!browser||!code||!state||!/^[A-Za-z0-9_-]{43}$/.test(state))throw Error('callback');
const id='scc:oauth:session:'+state,v=await db('rpc/scc_gateway_take',{p_id:id});if(!v)throw Error('session');const s=open(id,v);if(s.browser!==browser||s.redirect!==redirect)throw Error('binding');
stage='exchange';const t=await form(endpoint(s.token),{grant_type:'authorization_code',client_id:s.client,code,redirect_uri:redirect,code_verifier:s.verifier,resource});if(!t.access_token||String(t.token_type).toLowerCase()!=='bearer')throw Error('token');
stage='save';const tid='scc:oauth:notion:pilot:'+state;await db('scc_gateway_vault',{id:tid,ciphertext:seal(tid,{...t,client_id:s.client,token_endpoint:s.token,created_at:Date.now()}),expires_at:null});res.setHeader('Set-Cookie','__Host-sccoauth=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');return res.status(200).json({ok:true,notion_authorized:true});
}catch(e){return res.status(503).json({ok:false,stage});}};