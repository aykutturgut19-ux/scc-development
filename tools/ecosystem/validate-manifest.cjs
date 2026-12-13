'use strict';
const g=require('./evidence-gate.cjs');const m=g.load(process.argv[2]||'tools/ecosystem/manifest.json');g.validate(m);console.log('ECOSYSTEM_MANIFEST_PASS 20/20 original entries preserved; '+m.tools.length+' total; no unverified integrations claimed');
