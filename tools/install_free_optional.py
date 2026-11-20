#!/usr/bin/env python3
"""Install/verify optional free SCC developer tools in isolated temp directory.
No credentials, CRM access, production deployment or paid API calls.
"""
import importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
TOOLS = [
    ("playwright", "python", "playwright==1.56.0"),
    ("openlit", "python", "openlit==1.35.0"),
    ("langfuse", "python", "langfuse==3.9.1"),
    ("mcp", "python", "mcp==1.22.0"),
]
def main():
    results=[]
    with tempfile.TemporaryDirectory(prefix="scc-free-tools-") as tmp:
        py=Path(tmp)/"venv"
        v=subprocess.run([sys.executable,"-m","venv",str(py)],capture_output=True,text=True,timeout=90)
        if v.returncode:
            print(json.dumps({"environment":"blocked","reason":v.stderr[-500:]}));return 1
        exe=str(py/("Scripts/python.exe" if os.name=="nt" else "bin/python"))
        for name,kind,pkg in TOOLS:
            p=subprocess.run([exe,"-m","pip","install","--disable-pip-version-check","--no-input",pkg],capture_output=True,text=True,timeout=210)
            if p.returncode:
                results.append({"tool":name,"status":"BLOCKED","error":p.stderr[-700:]})
                continue
            v=subprocess.run([exe,"-c",f"import {name}; print('import-ok')"],capture_output=True,text=True,timeout=30)
            results.append({"tool":name,"status":"INSTALLED_AND_IMPORT_TESTED" if v.returncode==0 else "IMPORT_FAILED","detail":(v.stdout+v.stderr)[-350:]})
    print(json.dumps({"isolation":"temporary venv (removed after CI)","results":results},indent=2))
    return 0 if all(x["status"]=="INSTALLED_AND_IMPORT_TESTED" for x in results) else 1
if __name__=="__main__":
    raise SystemExit(main())
