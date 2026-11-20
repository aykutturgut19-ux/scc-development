'use strict';
// Safe, credential-free liveness probe. Does not access CRM or paid AI providers.
module.exports = function health(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  const result = { ok: true, service: 'scc-phase4-preview', scope: 'liveness-only' };
  if (req.method === 'HEAD') return res.status(200).end();
  return res.status(200).json(result);
};
