"""Content manifests: no automatic re-baselining or repair of existing installations."""
import hashlib
import json
import os
from pathlib import Path


def tree_manifest(directory, exclude=()):
    result = {}
    for parent, dirs, files in os.walk(directory, followlinks=False):
        for name in list(dirs):
            p = Path(parent) / name
            if p.is_symlink():
                files.append(name)
                dirs.remove(name)
        for name in sorted(files):
            p = Path(parent) / name
            relative = str(p.relative_to(directory))
            if relative in exclude:
                continue
            result[relative] = 'link:' + str(p.readlink()) if p.is_symlink() else hashlib.sha256(p.read_bytes()).hexdigest()
    return result


def verify_tree(directory, lock, exclude=()):
    expected = json.loads(lock.read_text())['files']
    if not expected or tree_manifest(directory, exclude) != expected:
        raise RuntimeError('Installed content drift; refusing reuse: ' + str(directory))


def verify_packages(directory):
    lock = json.loads((directory / 'package-lock.json').read_text())
    for relative, package in lock['packages'].items():
        if not relative:
            continue
        file = directory / relative / 'package.json'
        if not file.exists() and package.get('optional'):
            continue
        if not file.is_file() or json.loads(file.read_text()).get('version') != package.get('version'):
            raise RuntimeError('Locked dependency drift: ' + relative)


def validate_installations(root):
    """Check every reused installed byte and source pin again at the commit gate."""
    import subprocess
    for relative in ('tools/browser', 'tools/examples/img2threejs'):
        directory = root / relative
        verify_packages(directory)
        verify_tree(directory / 'node_modules', directory / 'installed-content.lock.json')
    verify_tree(root / 'tools/cache/sysroot', root / 'tools/browser/sysroot-content.lock.json', exclude=('.scc-libs-lock-sha256',))
    sources = json.loads((root / 'tools/reports/sources.lock.json').read_text())
    for source in sources:
        directory = root / 'tools/sources' / source['name']
        head = subprocess.check_output(['git', '-C', str(directory), 'rev-parse', 'HEAD'], text=True).strip()
        dirty = subprocess.check_output(['git', '-C', str(directory), 'status', '--porcelain'], text=True)
        if head != source['commit'] or dirty.strip():
            raise RuntimeError('Source drift: ' + source['name'])
    engine = next(x for x in sources if x['name'] == 'impeccable')
    if hashlib.sha256((root / 'tools/profiles/impeccable/runtime/impeccable').read_bytes()).hexdigest() != engine['engine_sha256']:
        raise RuntimeError('Engine drift')
    browser = json.loads((root / 'tools/browser/browser.lock.json').read_text())
    if hashlib.sha256((root / browser['executable_relative']).read_bytes()).hexdigest() != browser['executable_sha256']:
        raise RuntimeError('Browser drift')
