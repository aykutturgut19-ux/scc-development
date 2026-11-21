"""Verify the six real Agency Agents source-derived SCC role profiles without pretending to invoke a hosted model."""
from pathlib import Path
import hashlib
import json
import tomllib

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "tools/roles/manifest.json").read_text())
assert len(manifest) == 6, "Six SCC roles required"
results = []
for role in manifest:
    upstream = root / role["upstream_file"]
    adapted = root / role["role_file"]
    assert upstream.is_file(), f"Missing generated Agency Agents role: {upstream}"
    assert adapted.is_file(), f"Missing SCC role: {adapted}"
    raw = adapted.read_bytes()
    spec = tomllib.loads(raw.decode("utf-8"))
    assert spec.get("name") == role["role"]
    assert spec.get("sandbox_mode") == "read-only"
    assert len(spec.get("developer_instructions", "")) > 400
    assert len(upstream.read_bytes()) > 100
    results.append({"role": role["role"], "source": role["upstream_file"],
                    "role_sha256": hashlib.sha256(raw).hexdigest(),
                    "verified": True})
out = {"passed": len(results) == 6, "roles": results,
       "hosted_agent_invoked": False,
       "scope": "Pinned upstream Agency Agents role generation and SCC role integration; no model execution."}
dest = root / "tools/reports/four-tool-ci/agency-roles.json"
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(out, ensure_ascii=False, indent=2))
