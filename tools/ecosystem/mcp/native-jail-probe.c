#define _GNU_SOURCE
#include <sys/socket.h>
#include <sys/prctl.h>
#include <sys/stat.h>
#include <sys/mount.h>
#include <sched.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <errno.h>
#include <string.h>
static int n=0;
#define T(x) do {if(!(x)){fprintf(stderr,"FAIL %d %s errno=%d\n",n+1,#x,errno);return 1;}n++;printf("PASS %d %s\n",n,#x);}while(0)
int main(){int fd;T(getpid()==1);T(getenv("HOST_CANARY")==NULL);T(prctl(PR_GET_NO_NEW_PRIVS,0,0,0,0)==1);T(prctl(PR_CAPBSET_READ,21,0,0,0)==0);T(access("/proc/self/status",F_OK)<0);T(access("/etc/passwd",F_OK)<0);T(access("/tmp/cbm59/host-canary",F_OK)<0);T((fd=open("/project/example.js",O_RDONLY))>=0);close(fd);T(open("/project/example.js",O_WRONLY)<0&&errno==EROFS);T(chmod("/project/example.js",0600)<0);T(open("/engine",O_WRONLY)<0);T(open("/new",O_CREAT|O_WRONLY,0600)<0);T((fd=open("/state/proof",O_CREAT|O_WRONLY,0600))>=0);close(fd);T(socket(AF_INET,SOCK_STREAM,0)<0&&errno==EPERM);T(socket(AF_INET6,SOCK_STREAM,0)<0&&errno==EPERM);T((fd=socket(AF_UNIX,SOCK_STREAM,0))>=0);close(fd);T(unshare(CLONE_NEWNET)<0&&errno==EPERM);T(mount("none","/state","tmpfs",0,NULL)<0&&errno==EPERM);T(chroot("/state")<0&&errno==EPERM);printf("PASS %d isolation assertions\n",n);return 0;}
