#!/usr/bin/env python3
"""Read-only inventory of a pinned Git snapshot; never modifies tracked files."""
import hashlib, json, subprocess, sys
ref=sys.argv[1] if len(sys.argv)>1 else "HEAD"
def git(*args):
    return subprocess.check_output(["git", *args])
commit=git("rev-parse",ref).decode().strip()
entries=[]
for record in git("ls-tree","-r","-z",commit).split(b"\0"):
    if not record: continue
    meta,path=record.split(b"\t",1)
    mode,kind,oid=meta.decode().split()
    item={"path":path.decode("utf-8"),"mode":mode,"type":kind,"git_oid":oid}
    if kind=="blob":
        data=git("cat-file","blob",oid)
        item.update(size=len(data),sha256=hashlib.sha256(data).hexdigest())
    entries.append(item)
print(json.dumps({"commit":commit,"file_count":len(entries),"files":entries},indent=2))
