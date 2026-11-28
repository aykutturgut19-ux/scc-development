#!/usr/bin/env python3
"""Offline Linux isolation proof/launcher; accepts a reviewed static executable and sanitized snapshot only."""
import ctypes as C, errno, hashlib, os, pathlib, resource, shutil, stat, subprocess, sys, tempfile

DENIED = ('mount','umount2','pivot_root','chroot','unshare','setns','bpf','ptrace','keyctl','add_key','request_key','open_by_handle_at','io_uring_setup','userfaultfd')

def run(*args):
    subprocess.run(args, check=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

def sha(p):
    with open(p,'rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def inner(jail, snapshot, state, args, fresh_proc=False):
    if os.getpid()!=1: raise RuntimeError("namespace init required")
    # No host /proc, /sys, credentials, or device tree is mounted.
    run('mount','--make-rprivate','/')
    run('mount','--bind',jail,jail)
    run('mount','--bind',snapshot,jail+'/project')
    run('mount','-o','remount,bind,ro,nosuid,nodev,noexec',jail+'/project')
    run('mount','--bind',state,jail+'/state')
    run('mount','-o','remount,bind,nosuid,nodev,noexec',jail+'/state')
    if fresh_proc:
        # Fresh procfs for this PID namespace only; never bind host /proc.
        run('mount','-t','proc','-o','ro,nosuid,nodev,noexec,hidepid=2','proc',jail+'/proc')
        p=pathlib.Path(jail+'/proc')
        if os.readlink(p/'self')!='1' or sorted(x.name for x in p.iterdir() if x.name.isdecimal())!=['1'] or not os.statvfs(p).f_flag & os.ST_RDONLY:
            raise RuntimeError('proc namespace or read-only validation failed')
        # Only the inert null device, not the host device tree.
        run('mount','--bind','/dev/null',jail+'/dev/null')
        run('mount','-o','remount,bind,rw,nosuid,noexec,dev',jail+'/dev/null')
        # Upstream secure_random.c requires genuine OS entropy; never emulate it.
        rng_path=str(pathlib.Path(state).parent/'rng-device')
        rng=os.lstat(rng_path)
        if not stat.S_ISCHR(rng.st_mode) or (os.major(rng.st_rdev),os.minor(rng.st_rdev))!=(1,9) or stat.S_IMODE(rng.st_mode)!=0o400:
            raise RuntimeError('unexpected private RNG device or mode')
        run('mount','--bind',rng_path,jail+'/dev/urandom')
        run('mount','-o','remount,bind,ro,nosuid,noexec,dev',jail+'/dev/urandom')
    run('mount','-o','remount,bind,ro,nosuid,nodev',jail)
    libc=C.CDLL(None,use_errno=True); sec=C.CDLL('libseccomp.so.2',use_errno=True)
    libc.prctl.argtypes=[C.c_int,C.c_ulong,C.c_ulong,C.c_ulong,C.c_ulong]
    def pr(op,a=0):
        if libc.prctl(op,a,0,0,0)!=0: raise OSError(C.get_errno(),f'prctl {op}')
    # Load libraries and filter before chroot, then drop capabilities before exec.
    sec.seccomp_init.argtypes=[C.c_uint32]; sec.seccomp_init.restype=C.c_void_p
    sec.seccomp_syscall_resolve_name.argtypes=[C.c_char_p]; sec.seccomp_syscall_resolve_name.restype=C.c_int
    sec.seccomp_rule_add.argtypes=[C.c_void_p,C.c_uint32,C.c_int,C.c_uint]
    sec.seccomp_load.argtypes=[C.c_void_p]; sec.seccomp_release.argtypes=[C.c_void_p]
    class ArgCmp(C.Structure):
        _fields_=[('arg',C.c_uint),('op',C.c_int),('a',C.c_uint64),('b',C.c_uint64)]
    sec.seccomp_rule_add_array.argtypes=[C.c_void_p,C.c_uint32,C.c_int,C.c_uint,C.POINTER(ArgCmp)]
    ctx=sec.seccomp_init(0x7fff0000); deny=0x00050000|errno.EPERM
    if not ctx: raise RuntimeError('seccomp init')
    for name in DENIED:
        nr=sec.seccomp_syscall_resolve_name(name.encode())
        if nr<0 or sec.seccomp_rule_add(ctx,deny,nr,0)!=0: raise RuntimeError('seccomp rule '+name)
    nr=sec.seccomp_syscall_resolve_name(b'socket'); cmp=ArgCmp(0,1,1,0) # SCMP_CMP_NE, AF_UNIX
    if nr<0 or sec.seccomp_rule_add_array(ctx,deny,nr,1,C.byref(cmp))!=0: raise RuntimeError('socket filter')
    os.chroot(jail); os.chdir('/project')
    for cap in range(64):
        if libc.prctl(24,cap,0,0,0)!=0 and C.get_errno()!=errno.EINVAL: raise OSError(C.get_errno(),'cap bounding drop')
    class Head(C.Structure): _fields_=[('version',C.c_uint32),('pid',C.c_int)]
    class Data(C.Structure): _fields_=[('effective',C.c_uint32),('permitted',C.c_uint32),('inheritable',C.c_uint32)]
    if libc.capset(C.byref(Head(0x20080522,0)),C.byref((Data*2)()))!=0: raise OSError(C.get_errno(),'capset')
    pr(38,1) # no_new_privs
    resource.setrlimit(resource.RLIMIT_CORE,(0,0)); resource.setrlimit(resource.RLIMIT_NOFILE,(128,128))
    resource.setrlimit(resource.RLIMIT_FSIZE,(256*1024*1024,)*2); resource.setrlimit(resource.RLIMIT_CPU,(90,90)); resource.setrlimit(resource.RLIMIT_AS,(3*1024**3,)*2)
    if sec.seccomp_load(ctx)!=0: raise RuntimeError('seccomp load')
    sec.seccomp_release(ctx)
    os.execve('/engine',['/engine',*args],{'HOME':'/state','TMPDIR':'/state','CBM_CACHE_DIR':'/state/cache','CBM_RUNTIME_DIR':'/state','CBM_ALLOWED_ROOT':'/project','PATH':'/nonexistent','LANG':'C','CBM_LOG_LEVEL':'info' if fresh_proc else 'warn'})

def main():
    if sys.platform!='linux' or len(sys.argv)<4: raise SystemExit('usage: native-jail.py reviewed-static-binary SHA256 reviewed-snapshot [args...]')
    if pathlib.Path(sys.argv[1]).is_symlink() or pathlib.Path(sys.argv[3]).is_symlink(): raise SystemExit('symlink root denied')
    binary=pathlib.Path(sys.argv[1]).resolve(strict=True); expected=sys.argv[2]; snapshot=pathlib.Path(sys.argv[3]).resolve(strict=True)
    if not binary.is_file() or sha(binary)!=expected or not snapshot.is_dir(): raise SystemExit('invalid binary hash or snapshot')
    # Reject nested symlinks, nonregular files and oversized snapshots before copying.
    size=0; count=0
    for p in snapshot.rglob('*'):
        s=p.lstat()
        if not (stat.S_ISDIR(s.st_mode) or stat.S_ISREG(s.st_mode)) or (stat.S_ISREG(s.st_mode) and s.st_nlink!=1): raise SystemExit('unsafe snapshot entry')
        if p.name.startswith('.') or any(x.lower() in {'data','records','secrets','credentials','customers','scientific','node_modules','notion','private'} for x in p.relative_to(snapshot).parts): raise SystemExit('unsafe snapshot path')
        if stat.S_ISREG(s.st_mode):
            size+=s.st_size; count+=1
            if size>16*1024*1024 or count>200: raise SystemExit('snapshot limit')
    with tempfile.TemporaryDirectory(prefix='cbm59-') as t:
        root=pathlib.Path(t); jail=root/'jail'; jail.mkdir(); (jail/'project').mkdir(); (jail/'state').mkdir(); state=root/'state'; state.mkdir(mode=0o700)
        shutil.copytree(snapshot,root/'snapshot',symlinks=True); shutil.copyfile(binary,jail/'engine'); os.chmod(jail/'engine',0o500)
        if any(p.is_symlink() or not (p.is_file() or p.is_dir()) for p in (root/'snapshot').rglob('*')): raise SystemExit('unsafe copied snapshot')
        if sha(jail/'engine')!=expected: raise SystemExit('copy hash mismatch')
        # Timeout terminates namespace init via --kill-child, including descendants.
        cmd=['unshare','-Urnmpf','--kill-child',sys.executable,str(pathlib.Path(__file__).resolve()),'--inner',str(jail),str(root/'snapshot'),str(state),*sys.argv[4:]]
        subprocess.run(cmd,check=True,timeout=120,close_fds=True,env={'PATH':'/usr/bin:/bin','LANG':'C'})

if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1] in ('--inner','--inner-proc'): inner(*sys.argv[2:5],sys.argv[5:],fresh_proc=sys.argv[1]=='--inner-proc')
    else: main()
