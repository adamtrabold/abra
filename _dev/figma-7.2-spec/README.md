# Abra Figma Kit: WordPress 7.2 change spec

Measured on a live WordPress 7.2 fixture (`tests/wp-compat/site.sh start 7.2`) with Abra at `cde63de`, Chromium at 1280x900.
"Before" values come from the same pages with Abra as it was at `21c216d`, before the neutralisation commits.

- `figma-spec.md`: what changes in the kit (start with sections 0 and 1), then one table per block: property, value now, value before, screenshot.
- `figma-spec.json`: the same data, machine-readable.
- `shots/<block>.png`: how each block renders now (2x, cropped to the element).
- `shots-before/<block>.png`: the same block before the changes.

Fonts were measured on Linux. Chromium reports "Times New Roman" and `monospace`, but this machine draws them as Liberation Serif and DejaVu Sans Mono.
