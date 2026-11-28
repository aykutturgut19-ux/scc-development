// Cloudflare's Request does not implement redirect:"error" (unlike Node).
// Manual mode preserves the security invariant: never follow a redirect or forward credentials.
export function createSafeFetch(fetchImpl=(url,opts)=>globalThis.fetch(url,opts)){
 return async(url,opts={})=>{
  if(opts.redirect!=='error')throw new TypeError('unsafe_redirect_policy');
  const target=new URL(url);
  if(target.protocol!=='https:'||target.username||target.password||target.hash||target.search||!['https://api.groq.com/openai/v1/chat/completions','https://api.groq.com/openai/v1/responses','https://openrouter.ai/api/v1/chat/completions','https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions','https://token.actions.githubusercontent.com/.well-known/jwks','https://oidc.vercel.com/.well-known/jwks','https://oidc.vercel.com/aykutturgut19-5511/.well-known/jwks'].includes(target.href))throw new TypeError('unsafe_endpoint');
  if(target.hostname==='oai.endpoints.kepler.ai.cloud.ovh.net'&&new Headers(opts.headers).has('authorization'))throw new TypeError('ovh_test_credentials_denied');
  const response=await fetchImpl(target.href,{...opts,redirect:'manual'});
  if(response.status>=300&&response.status<400){try{await response.body?.cancel()}catch{}throw new TypeError('provider_redirect_denied')}
  return response;
 };
}
export const cloudflareFetch=createSafeFetch();
