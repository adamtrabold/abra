#!/usr/bin/env -S python3 -I
"""Summarise abra-audit.log files: usage: summarize.py label=path/to/abra-audit.log ..."""
import sys, json, collections
for arg in sys.argv[1:]:
    label, _, path = arg.partition('=')
    print('=====', label)
    try: lines = open(path).read().splitlines()
    except FileNotFoundError: print('  (no log file => zero diagnostics recorded)'); continue
    agg = collections.OrderedDict()
    for l in lines:
        r = json.loads(l); k = (r['kind'], r['who'], r['msg'][:200], r['file'] if r['kind'].startswith('php_') else r['where'])
        agg.setdefault(k, [0, set()]); agg[k][0] += 1; agg[k][1].add(r['req'][:60])
    if not agg: print('  (empty)')
    for k, (n, rq) in agg.items(): print('  x%d %s [%s] %s @ %s  reqs=%s' % (n, k[0], k[1], k[2], k[3], sorted(rq)[:3]))
