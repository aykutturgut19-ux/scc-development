"""Run six read-only SCC Agency Agents reviews through the configured free OpenRouter route.

No CRM data, repository source, credentials or customer information is sent.
Suggestions are evidence for human review, not verified findings or code changes.
"""
from pathlib import Path
import json
import os
import time
import tomllib
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools/reports/four-tool-ci/agency-live-review.json"
OUT.parent.mkdir(parents=True, exist_ok=True)
key = os.environ.get("SCC_OPENROUTER_API_KEY", "").strip()
if not key:
    OUT.write_text(json.dumps({"status": "blocked", "reason": "SCC_OPENROUTER_API_KEY missing", "invocations": 0}, indent=2) + "\n")
    raise SystemExit("Agency Agents model invocation blocked: free-model API credential not configured")
roles = json.loads((ROOT / "tools/roles/manifest.json").read_text())
summary = ("Synthetic SCC sales dashboard UI review only. Map-first dashboard with 74 planned "
           "cement factory coverage points across 7 Turkish regions, mobile layout, "
           "read-only CRM count API, executive presentation mode and animated CSS cube. "
           "No real customer data or live KPI values are supplied. "
           "Suggest one concrete low-risk visual or quality improvement; do not claim tests ran.")
results = []
for role in roles:
    spec = tomllib.loads((ROOT / role["role_file"]).read_text())
    prompt = ("You are the " + spec["name"] + " read-only specialist. "
              "Do not request credentials or production access. "
              "Return a short Turkish JSON object with keys suggestion, reason, validation. "
              "No markdown.")
    payload = {"model": "openrouter/free",
               "messages": [{"role": "system", "content": prompt},
                            {"role": "user", "content": summary}],
               "temperature": 0.2, "max_tokens": 850}
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions",
          data=json.dumps(payload).encode("utf-8"),
          headers={"Authorization": "Bearer " + key, "Content-Type": "application/json",
                   "HTTP-Referer": "https://github.com/aykutturgut19-ux/scc-development",
                   "X-Title": "SCC safe role review"}, method="POST")
    last_error = "unknown"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as resp:
                data = json.load(resp)
            raw = data["choices"][0]["message"].get("content")
            if not isinstance(raw, str) or not raw.strip() or raw.strip().lower() in ("none", "null"):
                raise ValueError("empty model content")
            answer = raw.strip()[:1500]
            results.append({"role": role["role"], "status": "responded", "review": answer,
                            "attempts": attempt + 1})
            print(role["role"] + ": substantive response received")
            break
        except (urllib.error.URLError, KeyError, ValueError, TimeoutError) as exc:
            last_error = type(exc).__name__
            print(role["role"] + ": attempt " + str(attempt + 1) + " blocked (" + last_error + ")")
            time.sleep(2)
    else:
        results.append({"role": role["role"], "status": "blocked", "reason": last_error, "attempts": 3})
    time.sleep(1)
passed = len(results) == 6 and all(x["status"] == "responded" for x in results)
OUT.write_text(json.dumps({"status": "completed" if passed else "partial",
   "model": "openrouter/free", "data_scope": "synthetic UI description only",
   "no_crm_data_sent": True, "invocations": len(results), "results": results},
   ensure_ascii=False, indent=2) + "\n")
if not passed:
    raise SystemExit("One or more free-model Agency Agent reviews did not return")
