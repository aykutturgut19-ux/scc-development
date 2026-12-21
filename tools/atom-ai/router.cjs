'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const policy = JSON.parse(fs.readFileSync(path.join(root, 'routing-policy.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'agent-catalog.json'), 'utf8'));
const normalize = value => String(value || '').toLocaleLowerCase('tr-TR').normalize('NFKC');
function routeTask(input) {
  const text = normalize(typeof input === 'string' ? input : input?.text);
  if (!text.trim()) return { status: 'needs_input', agents: ['ana_yonetici'], modelCalls: 0, dispatched: false };
  const matched = policy.rules.filter(rule => rule.keywords.some(word => text.includes(normalize(word)))).map(rule => rule.agent);
  const unique = [...new Set(matched)];
  if (!unique.length) return { status: 'manager_review', agents: [policy.ambiguous], modelCalls: 0, dispatched: false };
  return {
    status: 'classified_not_dispatched',
    agents: unique.length > 1 ? [...new Set([...unique, 'independent_auditor'])] : unique,
    modelCalls: 0,
    dispatched: false,
    paidFallback: false,
    productionWrites: false,
    reason: 'Deterministic routing only. Worker execution remains hard-stopped pending verified free-account and identity evidence.'
  };
}
function validateCatalog() {
  if (catalog.version !== 1 || catalog.executionContract.modelDispatchEnabled !== false || catalog.executionContract.paidFallback !== false) throw new Error('unsafe_catalog_policy');
  const ids = new Set(catalog.agents.map(x => x.id));
  for (const rule of policy.rules) if (!ids.has(rule.agent)) throw new Error('unknown_agent:' + rule.agent);
  for (const rule of policy.rules) if (!Array.isArray(rule.keywords) || !rule.keywords.length) throw new Error('empty_keywords');
  return true;
}
if (require.main === module) {
  validateCatalog();
  const result = routeTask(process.argv.slice(2).join(' '));
  process.stdout.write(JSON.stringify(result) + '\n');
}
module.exports = { routeTask, validateCatalog };
