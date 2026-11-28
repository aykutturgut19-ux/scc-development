#!/usr/bin/env python3
"""Model-free Linux host preflight. Never starts CBM or mounts host procfs into a jail."""
import json, os, pathlib, subprocess, sys, tempfile


def child(target):
    if os.getpid() != 1:
        raise RuntimeError('fresh PID namespace required')
    subprocess.run(['mount', '--make-rprivate', '/'], check=True, capture_output=True)
    subprocess.run(['mount', '-t', 'proc', '-o', 'ro,nosuid,nodev,noexec,hidepid=2', 'proc', target], check=True, capture_output=True)
    p = pathlib.Path(target)
    checks = {
        'pid1': os.getpid() == 1,
        'self_is_pid1': os.readlink(p / 'self') == '1',
        'self_executable': (p / 'self/exe').stat().st_ino == pathlib.Path(sys.executable).stat().st_ino,
        'pid1_stat': (p / '1/stat').read_text().startswith('1 '),
        'only_pid1_after_mount': sorted(int(x.name) for x in p.iterdir() if x.name.isdecimal()) == [1],
        'read_only': bool(os.statvfs(p).f_flag & os.ST_RDONLY),
    }
    print(json.dumps({'checks': checks, 'ok': all(checks.values())}), flush=True)
    return 0 if all(checks.values()) else 1


def main():
    if sys.platform != 'linux':
        print(json.dumps({'ok': False, 'reason': 'linux_required'})); return 1
    with tempfile.TemporaryDirectory(prefix='cbm-proc-preflight-') as tmp:
        r = subprocess.run(['unshare', '-Urnmpf', '--kill-child', sys.executable, str(pathlib.Path(__file__).resolve()), '--child', tmp], capture_output=True, text=True, timeout=15, env={'PATH': '/usr/bin:/bin', 'LANG': 'C'})
        if r.returncode:
            # No fallback to host /proc, privilege escalation, or relaxed security.
            print(json.dumps({'ok': False, 'reason': 'fresh_namespace_proc_unavailable', 'exit': r.returncode, 'diagnostic': r.stderr[-1500:]})); return 1
        print(r.stdout.strip()); return 0


if __name__ == '__main__':
    try:
        if len(sys.argv) == 3 and sys.argv[1] == '--child':
            sys.exit(child(sys.argv[2]))
        sys.exit(main())
    except subprocess.CalledProcessError as e:
        print((e.stderr or b'').decode(errors='replace') if isinstance(e.stderr, bytes) else (e.stderr or ''), file=sys.stderr)
        sys.exit(1)
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as e:
        print(json.dumps({'ok': False, 'reason': type(e).__name__}), file=sys.stderr); sys.exit(1)
