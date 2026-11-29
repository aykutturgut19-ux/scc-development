'use strict';
// Obsolete Vercel worker endpoint is not the central Cloudflare role protocol.
async function runRemote(){throw Error('central_gateway_required')}
module.exports={runRemote};
