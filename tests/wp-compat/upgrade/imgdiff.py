#!/usr/bin/env python3
"""python3 imgdiff.py <dirA> <dirB>: per-PNG pixel-diff percentage (PIL)."""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1:3]
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not os.path.exists(f'{b}/{f}'): continue
    x, y = Image.open(f'{a}/{f}').convert('RGB'), Image.open(f'{b}/{f}').convert('RGB')
    if x.size != y.size: print(f'{f}: SIZE {x.size} -> {y.size}'); continue
    d = ImageChops.difference(x, y).convert('L').point(lambda v: 255 if v > 8 else 0)
    n = sum(1 for v in d.getdata() if v); print(f'{f}: {100*n/(x.size[0]*x.size[1]):.3f}% pixels differ', d.getbbox())
