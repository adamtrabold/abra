#!/usr/bin/env -S python3 -I
"""Static deprecation audit: extract deprecated symbols from a WP core tree and scan the theme.
usage: python3 -I deprecations_static.py <wp-dir> <theme-dir>
Extracts: functions/classes declared in deprecated.php files (wp-includes, wp-admin/includes, bundled
class files), _deprecated_function/_argument/_hook/_file/_constructor call sites with their args, and
deprecated hooks (apply_filters_deprecated/do_action_deprecated). Scans theme PHP/JS/CSS/JSON/HTML."""
import re, sys, os, json
wp, theme = sys.argv[1], sys.argv[2]
funcs, classes, hooks, args, files = {}, {}, {}, {}, {}
dep_files = ['wp-includes/deprecated.php','wp-includes/pluggable-deprecated.php','wp-admin/includes/deprecated.php','wp-admin/includes/ms-deprecated.php','wp-includes/ms-deprecated.php']
for rel in dep_files:
    p=os.path.join(wp,rel)
    if not os.path.exists(p): continue
    t=open(p,errors='replace').read()
    for m in re.finditer(r'^\s*function\s+&?\s*([A-Za-z0-9_]+)\s*\(',t,re.M): funcs[m.group(1)]=rel
    for m in re.finditer(r'^\s*class\s+([A-Za-z0-9_]+)',t,re.M): classes[m.group(1)]=rel
# call sites across core (not vendor)
for root,ds,fs in os.walk(wp):
    ds[:]=[d for d in ds if d not in ('plugins','themes','uploads','js','css','images','fonts','languages','node_modules')] if root.endswith('wp-content') else ds
    if '/wp-content' in root and not root.endswith('wp-content'): continue
    for f in fs:
        if not f.endswith('.php'): continue
        p=os.path.join(root,f); rel=os.path.relpath(p,wp)
        if rel.startswith('wp-content'): continue
        t=open(p,errors='replace').read()
        for m in re.finditer(r"_deprecated_function\(\s*(?:__FUNCTION__|'([^']+)'|__METHOD__)\s*,\s*'([^']+)'(?:\s*,\s*'([^']*)')?",t):
            nm=m.group(1) or '(self: __FUNCTION__/__METHOD__) in '+rel
            funcs.setdefault(nm,rel+' (since '+m.group(2)+(', use '+m.group(3) if m.group(3) else '')+')')
        for m in re.finditer(r"_deprecated_argument\(\s*(?:__FUNCTION__|__METHOD__|'([^']+)')\s*,\s*'([^']+)'",t):
            args.setdefault((m.group(1) or rel),rel+' since '+m.group(2))
        for m in re.finditer(r"(?:apply_filters_deprecated|do_action_deprecated)\(\s*'([^']+)'",t):
            hooks.setdefault(m.group(1),rel)
        for m in re.finditer(r"_deprecated_file\(\s*(?:__FILE__|'([^']+)')",t):
            files.setdefault(m.group(1) or rel,rel)
        for m in re.finditer(r"_deprecated_constructor\(\s*'([^']+)'",t): classes.setdefault(m.group(1),rel+' (ctor)')
# self-declared function names: resolve __FUNCTION__ by function in which call sits
# also wp-includes functions that call _deprecated_function(__FUNCTION__) outside deprecated.php
for root,ds,fs in os.walk(wp):
    if '/wp-content' in root: continue
    for f in fs:
        if not f.endswith('.php'): continue
        p=os.path.join(root,f); rel=os.path.relpath(p,wp)
        t=open(p,errors='replace').read()
        for chunk in re.split(r'\n(?=function\s)',t)[1:]:
            m=re.match(r'function\s+&?\s*([A-Za-z0-9_]+)',chunk)
            body=chunk.split('\n}\n',1)[0]
            if m and re.search(r'_deprecated_function\(\s*__FUNCTION__',body): funcs.setdefault(m.group(1),rel+' (self-reported)')
print(f"extracted: {len(funcs)} functions, {len(classes)} classes, {len(hooks)} hooks, {len(args)} arg-deprecations, {len(files)} files", file=sys.stderr)
# scan theme
hits=[]
exts=('.php','.js','.css','.json','.html')
for root,ds,fs in os.walk(theme):
    ds[:]=[d for d in ds if d not in ('.git','node_modules','tests','audit')]
    for f in fs:
        if not f.endswith(exts): continue
        p=os.path.join(root,f); rel=os.path.relpath(p,theme)
        t=open(p,errors='replace').read()
        # drop pure-keyword noise: only consider identifiers >= 5 chars
        for name,src in funcs.items():
            if name.startswith('(') or len(name)<5: continue
            for m in re.finditer(r'(?<![A-Za-z0-9_>:$\'"-])'+re.escape(name)+r'\s*\(',t):
                ln=t.count('\n',0,m.start())+1
                if re.match(r'\s*function\s+'+re.escape(name),t[max(0,m.start()-9):m.end()]): continue
                hits.append((rel,ln,'function',name,src))
        for name,src in classes.items():
            for m in re.finditer(r'(?<![A-Za-z0-9_])'+re.escape(name)+r'(?![A-Za-z0-9_])',t):
                hits.append((rel,t.count('\n',0,m.start())+1,'class',name,src))
        for name,src in hooks.items():
            for m in re.finditer(r"""['"]"""+re.escape(name)+r"""['"]""",t):
                hits.append((rel,t.count('\n',0,m.start())+1,'hook',name,src))
print("theme files scanned:", sum(1 for r,d,fs in os.walk(theme) for f in fs if f.endswith(exts) and '/.git' not in r and '/tests' not in r))
if hits:
    print("HITS:")
    for h in hits: print("  %s:%d  %s %s  [%s]"%h)
else: print("HITS: none")
# also report which theme-called core functions are themselves self-reporting deprecated (e.g. via _deprecated_argument)
used=set()
for root,ds,fs in os.walk(theme):
    ds[:]=[d for d in ds if d not in ('.git','tests','audit')]
    for f in fs:
        if f.endswith('.php'):
            used|=set(re.findall(r'(?<![A-Za-z0-9_>:$])([a-z_][a-z0-9_]{4,})\s*\(',open(os.path.join(root,f),errors='replace').read()))
print("deprecated-argument functions called by theme:", sorted(u for u in used if u in args) or "none")
print("theme-called core functions (for reference):", len(used))
