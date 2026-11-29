'use strict';
// MR3 candidate: direct provider pools retired. Original retained in parent Git history.
function routes(){return []}
function createPool(){return async()=>{throw Error('central_gateway_required')}}
module.exports={routes,createPool};
