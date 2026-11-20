const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
const checks={
  mobileViewport:/name="viewport"[^>]*width=device-width/.test(html),
  mobileBreakpoint:/@media\s*\(max-width:480px\)/.test(html),
  touchTargets:/\.map-toggle\{min-height:44px;min-width:44px\}/.test(html),
  keyboardFocus:/\.map-toggle:focus-visible/.test(html),
  reducedMotion:/prefers-reduced-motion:reduce/.test(html),
  mapNavigation:/aria-controls="sccSideNav"/.test(html)
};
for(const [name,pass] of Object.entries(checks)){assert.ok(pass,name+' failed');}
console.log(JSON.stringify({passed:true,scope:'static product HTML accessibility contract',checks}));
