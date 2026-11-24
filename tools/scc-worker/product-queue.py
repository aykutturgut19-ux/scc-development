"""Bounded product queue: one approved task, isolated PR, no deployment."""
import json, os, pathlib, subprocess, sys, urllib.request
ROOT = pathlib.Path("tools/examples/agency-agents/scc-master-dashboard-integration/phase4")
STATE = pathlib.Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "scc-product-task.json"
TASKS = [
    ("crm-malformed-items", "api/crm.js", "Handle null or malformed upstream CRM items without hiding valid records. Preserve read-only semantics."),
    ("crm-regression", "api.test.cjs", "Add synthetic CRM malformed-item and upstream failure regression cases.")
]
def run(*args, **kw):
    return subprocess.check_output(args, text=True, **kw).strip()
def select():
    prs = json.loads(run("gh","pr","list","--state","all","--limit","100","--json","headRefName,state"))
    for task in TASKS:
        name = "scc/product-" + task[0]
        if any(p["headRefName"] == name for p in prs):
            continue
        if run("git","ls-remote","--heads","origin",name,env=dict(os.environ, GIT_CONFIG_COUNT="1",GIT_CONFIG_KEY_0="http.extraheader",GIT_CONFIG_VALUE_0="AUTHORIZATION: bearer "+os.environ["GH_TOKEN"])):
            continue
        STATE.write_text(json.dumps(task))
        with open(os.environ["GITHUB_OUTPUT"],"a") as f: f.write("ready=true\n")
        return
    with open(os.environ["GITHUB_OUTPUT"],"a") as f: f.write("ready=false\n")
def develop():
    task, rel, instruction = json.loads(STATE.read_text())
    path = ROOT / rel
    original = path.read_text()
    subprocess.run(["node",str(ROOT/"api.test.cjs")],check=True)
    key = os.environ["OPENROUTER_API_KEY"]
    payload = {"model":"openrouter/free","max_tokens":3500,"messages":[{"role":"system","content":"Return only complete replacement source code. No markdown. Do not add network destinations, dependencies or credentials."},{"role":"user","content":instruction+"\n"+original}]}
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions",data=json.dumps(payload).encode(),headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=90) as response:
        result=json.load(response)
    replacement=result["choices"][0]["message"]["content"]
    if not replacement.strip() or replacement == original or replacement.startswith("```"):
        raise RuntimeError("No valid replacement")
    path.write_text(replacement)
    # Do not execute model-generated code with credentials or host access.
    subprocess.run(["node","--check",str(path)],check=True,env={"PATH":os.environ["PATH"]})
def publish():
    task, rel, _ = json.loads(STATE.read_text())
    path = str(ROOT / rel)
    if run("git","diff","--name-only") != path:
        raise RuntimeError("Unexpected changed files")
    subprocess.run(["git","diff","--check"],check=True)
    # Fail closed until isolated execution of candidate is available.
    raise RuntimeError("Candidate sandbox regression gate not configured; no push")
if __name__ == "__main__":
    {"select":select,"develop":develop,"publish":publish}[sys.argv[1]]()
