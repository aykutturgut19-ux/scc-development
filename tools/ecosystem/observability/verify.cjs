'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = process.env.SCC_OBSERVABILITY_NODE_MODULES;
assert.ok(root, 'isolated SDK installation path required');
const req = createRequire(path.join(root, '..', 'package.json'));
const otel = req('@opentelemetry/api');
const { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } = req('@opentelemetry/sdk-trace-base');
assert.equal(typeof otel.trace.getTracer, 'function');
const exporter = new InMemorySpanExporter();
const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
const tracer = provider.getTracer('scc-isolated-product');
const span = tracer.startSpan('scc.phase4.dashboard.accessibility-check', {
  attributes: { 'scc.environment': 'isolated', 'scc.data_classification': 'synthetic', 'scc.external_export': false }
});
span.setAttribute('scc.test', 'keyboard-and-reduced-motion');
span.end();
const spans = exporter.getFinishedSpans();
assert.equal(spans.length, 1);
assert.equal(spans[0].name, 'scc.phase4.dashboard.accessibility-check');
assert.equal(spans[0].attributes['scc.external_export'], false);
assert.ok(req.resolve('langfuse'), 'Langfuse SDK must be installed');
console.log('SCC_OBSERVABILITY_LOCAL_PASS spans=1 langfuse-sdk=installed external-export=disabled');
provider.shutdown().catch(e => { console.error(e); process.exitCode = 1; });
