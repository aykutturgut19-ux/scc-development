'use strict';
const assert = require('node:assert/strict');
const handler = require('./api/health.js');
function request(method) {
  const headers = {};
  let status, body, ended = false;
  const res = {
    setHeader(k,v){headers[k.toLowerCase()]=v;return this;},
    status(n){status=n;return this;},
    json(v){body=v;return this;},
    end(){ended=true;return this;}
  };
  handler({method},res);
  return {headers,status,body,ended};
}
const get=request('GET');
assert.equal(get.status,200);
assert.deepEqual(get.body,{ok:true,service:'scc-phase4-preview',scope:'liveness-only'});
assert.equal(get.headers['cache-control'],'no-store');
assert.equal(get.headers['x-content-type-options'],'nosniff');
assert.equal(JSON.stringify(get).includes('token'),false);
const head=request('HEAD');
assert.equal(head.status,200);
assert.equal(head.ended,true);
assert.equal(head.body,undefined);
const post=request('POST');
assert.equal(post.status,405);
assert.equal(post.headers.allow,'GET, HEAD');
assert.equal(post.body.ok,false);
console.log('health endpoint regression: 10 assertions passed');
