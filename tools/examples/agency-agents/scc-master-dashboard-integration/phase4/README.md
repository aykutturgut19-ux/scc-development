# Phase 4 current-preview integration candidate

Based on the complete hash-verified current preview, not the malformed older AI/metrics backup. Older files remain unchanged in the ignored archive.

Changes: original SVG is byte-identical after gzip/base64 reconstruction; map label selection uses normalized exact factory names only (no city/fuzzy fallback); calendar reads the same-origin CRM proxy and its `{ok,type,items}` response; dynamic chart labels are escaped. Current preview CRM/metrics/AI handlers are retained. Existing Vercel deployment protection must remain enabled.

CRM exposes only `name`, `extra`, and optional Notion URL; there is no stable factory/event ID. CRM and map records are deliberately not joined by name or city. KPI aggregates come from `/api/metrics`.

Tests use synthetic API responses and `fixtures/map.svg`; API fetch is stubbed and no external service is called. AI POST is tested with provider credentials absent.

The AI handler calls OpenRouter only for explicit POST requests. Vercel deployment cost is not verified zero; do not deploy until that gate is proven.
