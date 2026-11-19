'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildAnalysisContext}=require('./analysis-context');
const m={counts:{visits:48,samples:51,trials:6},completed:48,periodVisits:45,monthly:[9,9,8,7,7,5,0]};
test('KPI concepts stay distinct',()=>{const x=buildAnalysisContext(m,new Date('2026-11-19T12:00:00Z'));assert.equal(x.totalVisits,48);assert.equal(x.completedVisits,48);assert.equal(x.periodVisits,45);assert.equal(x.samples,51);assert.equal(x.industrialTrials,6);});
test('future December is not zero decline',()=>{const x=buildAnalysisContext(m,new Date('2026-11-19T12:00:00Z'));assert.equal(x.monthly[6].visits,null);assert.equal(x.monthly[6].status,'henüz başlamadı');assert.equal(x.monthly[5].visits,5);});
test('December becomes reportable in December',()=>{const x=buildAnalysisContext(m,new Date('2026-12-10T12:00:00Z'));assert.equal(x.monthly[6].visits,0);});
test('invalid metrics are not invented',()=>{const x=buildAnalysisContext({counts:{visits:'48'},monthly:[-2]},new Date('2026-11-19T12:00:00Z'));assert.equal(x.totalVisits,null);assert.equal(x.monthly[0].visits,null);});
