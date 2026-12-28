#!/bin/bash
# copies an editor's built screen and lets host.js run before it
cd "$(dirname "$0")"; a=$1; mkdir -p www/$a; python3 -c "import shutil,sys;shutil.rmtree('www/$a/assets',True)"; cp -r /home/claude/src/go/apps/$a/out/renderer/. www/$a/
python3 - $a <<'P'
import re,sys
p=f"www/{sys.argv[1]}/index.html";s=open(p).read()
s=re.sub(r'<meta\s+http-equiv="Content-Security-Policy".*?/>','',s,flags=re.S)
s=s.replace('<script type="module"','<link rel="stylesheet" href="../phone.css" /><script src="host.js"></script><script src="../phone.js"></script>\n    <script type="module"',1)
s=re.sub(r'content="width=device-width[^"]*"','content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"',s)
open(p,"w").write(s)
P
