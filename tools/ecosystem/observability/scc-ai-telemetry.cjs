'use strict';
// Explicit opt-in, privacy-safe SCC AI analyst telemetry. No CRM notes, contacts, or tokens.
const { createRequire } = require('node:module');
const path = require('node:path');
const VALID = new Set(['analysis.start','analysis.complete','analysis.error','report.generated']);
function createSccTelemetry({ modulesPath, enabled = false } = {}) {
  if (!enabled) return { record() { return { recorded: false, reason: 'disabled' }; }, async close() {} };
  if (!modulesPath) throw Error('SCC_TELEMETRY_MODULES_REQUIRED');
  const req = createRequire(path.join(modulesPath, '..', 'package.json'));
  const { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } = req('@opentelemetry/sdk-trace-base');
  const exporter = new InMemorySpanExporter();
  const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
  const tracer = provider.getTracer('scc-ai-analyst');
  return {
    record(event, { durationMs = 0, outcome = 'unknown' } = {}) {
      if (!VALID.has(event)) throw Error('SCC_TELEMETRY_EVENT_NOT_ALLOWED');
      if (!Number.isFinite(durationMs) || durationMs < 0) throw Error('SCC_TELEMETRY_DURATION_INVALID');
      if (!['ok','error','unknown'].includes(outcome)) throw Error('SCC_TELEMETRY_OUTCOME_INVALID');
      const span = tracer.startSpan('scc.' + event, { attributes: {
        'scc.duration_ms': durationMs, 'scc.outcome': outcome, 'scc.external_export': false
      } });
      span.end();
      return { recorded: true };
    },
    count() { return exporter.getFinishedSpans().length; },
    async close() { await provider.shutdown(); }
  };
}
module.exports = { createSccTelemetry };
