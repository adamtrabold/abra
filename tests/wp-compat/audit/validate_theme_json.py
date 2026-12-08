#!/usr/bin/env -S python3 -I
"""Validate theme.json against WP theme.json schemas and diff schema `settings` keys across versions.
usage: validate_theme_json.py <theme.json> <schema7.2.json> <schema7.1.json> <trunk.json>   (report, always exit 0)
       validate_theme_json.py --check <schema.json> <file.json>...                         (CI: exit 1 on any error)
Schemas come from raw.githubusercontent.com/WordPress/gutenberg/<wp/7.2|wp/7.1|trunk>/schemas/json/theme.json
(schemas.wp.org itself is blocked from the sandbox)."""
import json, sys
from jsonschema import Draft7Validator
if len(sys.argv) > 1 and sys.argv[1] == '--check':
    if len(sys.argv) < 4: sys.exit(__doc__)
    v = Draft7Validator(json.load(open(sys.argv[2]))); bad = 0
    for f in sys.argv[3:]:
        errs = sorted(v.iter_errors(json.load(open(f))), key=lambda e: list(map(str, e.path)))
        print(f'{"FAIL" if errs else "PASS"}  {f}: {len(errs)} schema error(s)')
        for e in errs: print('     ', '/'.join(map(str, e.path)) or '(root)', '->', e.message[:300])
        bad += bool(errs)
    sys.exit(1 if bad else 0)
if len(sys.argv) < 5: sys.exit(__doc__)
tj = json.load(open(sys.argv[1]))
def flatten(schema, node, prefix=''):
    """leaf property paths below settings (resolving $ref), dotted."""
    out = set()
    def res(n):
        while isinstance(n, dict) and '$ref' in n:
            cur = schema
            for part in n['$ref'].lstrip('#/').split('/'): cur = cur[part]
            n = cur
        return n
    def walk(n, pre):
        n = res(n)
        if isinstance(n, dict) and 'allOf' in n: [walk(x, pre) for x in n['allOf']]
        props = n.get('properties') if isinstance(n, dict) else None
        if not props: 
            if pre: out.add(pre)
            return
        for k, v in props.items():
            if k in ('$schema', 'version', 'title', 'description'): continue
            walk(v, (pre + '.' if pre else '') + k)
    walk(node, prefix); return out
sch = {}
for label, path in zip(['7.2', '7.1', 'trunk'], sys.argv[2:5]):
    sch[label] = json.load(open(path))
for label, s in sch.items():
    v = Draft7Validator(s); errs = sorted(v.iter_errors(tj), key=lambda e: list(e.path))
    print(f'== validate vs schema {label}: {len(errs)} error(s)')
    for e in errs: print('   ', '/'.join(map(str, e.path)) or '(root)', '->', e.message[:200])
def settings_keys(s):
    root = s['definitions']['settingsProperties'] if 'settingsProperties' in s['definitions'] else None
    return flatten(s, root) if root else set()
k = {l: settings_keys(s) for l, s in sch.items()}
print('\n== settings keys per schema:', {l: len(v) for l, v in k.items()})
mine = set()
def leaves(d, pre=''):
    for kk, vv in d.items():
        p = (pre + '.' if pre else '') + kk
        if isinstance(vv, dict) and vv and kk not in ('layout', 'spacingScale', 'custom'): leaves(vv, p)
        else: mine.add(p)
leaves(tj.get('settings', {}))
mine_noblocks = {m for m in mine if not m.startswith('blocks.')}
def covered(key, keys): return any(key == s or key.startswith(s + '.') or s.startswith(key + '.') for s in keys)
for ref in ['7.2']:
    print(f'\n== keys present in theme.json but unknown to schema {ref}:', sorted(m for m in mine_noblocks if not covered(m, k[ref])) or 'none')
new72 = k['7.2'] - k['7.1']; gone72 = k['7.1'] - k['7.2']; newtrunk = k['trunk'] - k['7.2']
print('\n== settings keys NEW in 7.2 schema vs 7.1:'); [print('   ', x, '(Abra sets it)' if covered(x, mine_noblocks) else '(Abra does NOT set it)') for x in sorted(new72)]
print('== settings keys REMOVED in 7.2 schema vs 7.1:', sorted(gone72) or 'none')
print('== settings keys in trunk schema but not 7.2 (future):'); [print('   ', x) for x in sorted(newtrunk)]
print('\n== all 7.2 settings keys Abra does not set (candidates to zero/review):')
print('   ', sorted(x for x in k['7.2'] if not covered(x, mine_noblocks)))
