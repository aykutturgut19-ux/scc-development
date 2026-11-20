#!/usr/bin/env node
'use strict';
// Read-only preflight for UTF-8 source integrity before isolated Vercel previews.
// Usage: node tools/check-source-encoding.cjs [directory ...]
const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');
const decoder = new TextDecoder('utf-8', { fatal: true });
const extensions = new Set(['.js','.cjs','.mjs','.json','.ts','.tsx','.jsx','.html','.css']);
const ignored = new Set(['node_modules','.git','.next','dist','build','coverage']);
function inspect(file) {
  const data = fs.readFileSync(file);
  try { decoder.decode(data); }
  catch { return 'invalid UTF-8'; }
  const text = data.toString('utf8');
  if (text.includes('\uFFFD')) return 'Unicode replacement character U+FFFD';
  if (data.includes(0)) return 'NUL byte';
  return null;
}
function walk(root, failures) {
  const st = fs.lstatSync(root);
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    for (const entry of fs.readdirSync(root).sort()) {
      if (!ignored.has(entry)) walk(path.join(root,entry),failures);
    }
  } else if (st.isFile() && extensions.has(path.extname(root))) {
    const problem=inspect(root);
    if (problem) failures.push({file:root,problem});
  }
}
if (require.main === module) {
  const failures=[];
  for (const root of process.argv.slice(2).length?process.argv.slice(2):['.']) walk(root,failures);
  for (const {file,problem} of failures) console.error(file+': '+problem);
  console.log(failures.length?'SOURCE_ENCODING_FAIL '+failures.length:'SOURCE_ENCODING_PASS');
  process.exitCode=failures.length?1:0;
}
module.exports={inspect,walk};
