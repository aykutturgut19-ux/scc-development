'use strict';
// Pure product rule for SCC animated map markers. Unknown customer status must never create a sales claim.
function normalizeId(value){return typeof value==='string'?value.trim().toLowerCase():'';}
function markerForFactory(factory,customerIds){
  if(!factory||typeof factory!=='object')return {kind:'factory',animate:false};
  const id=normalizeId(factory.id);
  const customers=customerIds instanceof Set?customerIds:new Set(Array.isArray(customerIds)?customerIds:[]);
  const matched=id!==''&&[...customers].some(v=>normalizeId(v)===id);
  const reducedMotion=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return matched?{kind:'scc-cube',animate:!reducedMotion}:{kind:'factory',animate:false};
}
const api=Object.freeze({normalizeId,markerForFactory});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof globalThis!=='undefined'&&typeof window!=='undefined')globalThis.SCCCustomerMarker=api;
