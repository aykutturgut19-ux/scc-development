'use strict';
// Legacy arbitrary-prompt router cannot be forwarded to the bounded central role protocol.
function config(){throw Error('central_gateway_required')}
async function complete(){throw Error('central_gateway_required')}
module.exports={config,complete};
