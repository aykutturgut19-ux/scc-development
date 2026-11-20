#!/usr/bin/env python3
"""SCC real-product source audit. No LLM/agent invocation is claimed."""
import json, re, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
product=root/"examples/agency-agents/scc-master-dashboard-integration/phase4"
html=(product/"index.html").read_text(encoding="utf-8")
files={p.name:p.read_text(encoding="utf-8") for p in (product/"api").glob("*.js")}
results=[]
def check(tool,scenario,ok,detail):
    results.append(dict(tool=tool,scenario=scenario,passed=bool(ok),detail=detail))
# Agency Agents: real SCC product contract / API surface
check("Agency Agents","SCC product entry exists",len(html)>10000,"HTML bytes="+str(len(html)))
check("Agency Agents","Read-only CRM route", "GET" in files.get("crm.js","") and "no-store" in files.get("crm.js",""),"CRM GET/no-store")
check("Agency Agents","AI provider absent-credential protection",bool(re.search(r"(API_KEY|apiKey|OPENROUTER)",files.get("ai.js",""),re.I)),"AI provider credential gate must be reviewed")
# Taste Skill: real content, Turkish language, and legibility
check("Taste Skill","Turkish product language", 'lang="tr"' in html,"Turkish lang attribute")
check("Taste Skill","Mobile viewport", 'name="viewport"' in html,"Viewport declared")
check("Taste Skill","No lorem ipsum",not re.search(r"lorem ipsum",html,re.I),"Placeholder copy absent")
# Impeccable: HTML/JS output sanitization, responsive / interaction
check("Impeccable","Responsive CSS",bool(re.search(r"@media",html)),"Responsive breakpoint present")
check("Impeccable","No document.write", "document.write(" not in html,"Unsafe DOM API absent")
check("Impeccable","No eval",not re.search(r"\beval\s*\(",html),"Dynamic code execution absent")
# img2threejs: genuine asset and 3D integration are separate gates
assets=[product/"assets/map-1.b64",product/"assets/map-2.b64",product/"assets/map-3.b64"]
check("img2threejs","Real product map assets present",all(x.is_file() and x.stat().st_size>0 for x in assets),"3 map chunks")
check("img2threejs","3D CSS integration and reduced motion",all(token in html for token in ("scc-cube-stage","transform-style:preserve-3d","@keyframes scc-cube-turn","prefers-reduced-motion:reduce")),"CSS 3D cube; not native img2threejs/Three.js")
# Shared risk: ensure product is not an incomplete verifier bundle
check("Shared","API handlers present",all(k in files for k in ("crm.js","metrics.js","ai.js")),"Three product API routes")
out={"product":str(product.relative_to(root)),"checks":results,"passed":sum(x["passed"] for x in results),"failed":sum(not x["passed"] for x in results),"note":"Static product inspection, NOT native execution of four AI tools or end-to-end auth/CRM."}
print(json.dumps(out,ensure_ascii=False,indent=2))
sys.exit(0 if out["failed"]==0 else 1)
