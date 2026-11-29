'use strict';
// MR3-01 candidate: old native provider-key preflight is not an authorized model route.
// Keep the historical implementation in Git; never inspect keys or probe a provider here.
console.error('SCC_NATIVE_PREFLIGHT_HELD: central free-account acceptance required');
process.exitCode=1;
