'use strict';
const catalog = require('./agent-catalog.json');
const routing = require('./routing-core.js');
function routeTask(input) { return routing.routeTask(input); }
function validateCatalog() {
  if (catalog.version !== 1 || catalog.executionContract.modelDispatchEnabled !== false || catalog.executionContract.paidFallback !== false) throw new Error('unsafe_catalog_policy');
  const ids = new Set(catalog.agents.map(x => x.id));
  for (const rule of routing.rules) if (!ids.has(rule.agent)) throw new Error('unknown_agent:' + rule.agent);
  for (const rule of routing.rules) if (!Array.isArray(rule.keywords) || !rule.keywords.length) throw new Error('empty_keywords');
  return true;
}
if (require.main === module) {
  validateCatalog();
  process.stdout.write(JSON.stringify(routeTask(process.argv.slice(2).join(' '))) + '\\n');
}
module.exports = { routeTask, validateCatalog };
