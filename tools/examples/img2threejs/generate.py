"""Generate the pinned upstream conformance fixture without bypassing quality gates."""
import hashlib
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[3]
lock = json.loads((root / 'tools/examples/img2threejs/model.lock.json').read_text())
spec = root / lock['spec']
assert hashlib.sha256(spec.read_bytes()).hexdigest() == lock['spec_sha256']
out = root / 'tools/examples/img2threejs/src/model.ts'
out.parent.mkdir(parents=True, exist_ok=True)
subprocess.run(['python3', str(root / 'tools/sources/img2threejs/forge/stage3_build/generate_threejs_factory.py'),
                str(spec), '--out', str(out)], check=True)
assert hashlib.sha256(out.read_bytes()).hexdigest() == lock['generated_sha256']
