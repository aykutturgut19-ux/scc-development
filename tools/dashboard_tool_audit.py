"""Run installed Taste Skill and Impeccable against the real isolated SCC Dashboard HTML."""
from pathlib import Path
import json
import os
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
target = root / "tools/examples/agency-agents/scc-master-dashboard-integration/phase4/index.html"
report = root / "tools/reports/four-tool-ci/dashboard-audit.json"
report.parent.mkdir(parents=True, exist_ok=True)
taste = root / "tools/profiles/taste-skill/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs"
impeccable = root / "tools/profiles/impeccable/runtime/impeccable"
checks = [
    ("taste-skill", ["node", str(taste), str(target), "--json"], (0, 1)),
    ("impeccable", [str(impeccable), "detect", str(target), "--json", "--no-config"], (0, 2)),
]
results = {}
for name, cmd, allowed in checks:
    proc = subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=100,
        env=dict(os.environ, IMPECCABLE_HOME=str(root / "tools/profiles/impeccable/state")))
    try:
        findings = json.loads(proc.stdout)
        if not isinstance(findings, (list, dict)):
            raise ValueError("invalid findings structure")
        count = len(findings) if isinstance(findings, list) else len(findings.get("findings", []))
        parsed = True
    except (ValueError, TypeError):
        count = None
        parsed = False
    ok = proc.returncode in allowed and parsed
    results[name] = {"operational": ok, "exit": proc.returncode, "finding_count": count,
                     "output_excerpt": proc.stdout[:800] if parsed else "",
                     "error_excerpt": proc.stderr[:350]}
    print(f"{name}: operational={ok}, findings={count}, exit={proc.returncode}")
html = target.read_text()
workspace = (target.parent / "workspace.html").read_text()
data = (target.parent / "scc-data.js").read_text()
results["reference-layout"] = {"operational": all(k in html for k in (
    'class="sidebar"', 'class="metrics"', 'class="primary"',
    'class="bottom"', 'class="mapframe"', 'id="activities"',
    'id="calendar"', 'id="mapControls"'))}
results["legacy-workspace"] = {"operational": all(k in workspace for k in (
    'id="map"', 'id="crmWorkspace"', 'id="calendarWorkspace"',
    'id="sccRegionChips"', 'const plants='))}
results["real-factory-data"] = {"operational": 'window.SCC_PLANT_DATA=' in data and
    '"capacity"' in data and '"city"' in data}
results["brand-safety"] = {"operational": 'scc-cube-stage' not in html and
    'img2threejs' not in html}
out = {"target": "isolated SCC dashboard", "checks": results,
       "all_operational": all(x["operational"] for x in results.values()),
       "note": "Findings are not equivalent to a clean audit. Browser rendering and live CRM remain separately unverified."}
report.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({"all_operational": out["all_operational"]}, indent=2))
sys.exit(0 if out["all_operational"] else 1)
