# Abra

Minimal WordPress block theme starter — a zero-design-opinion blank canvas for designers who want to build a custom site without needing a developer. Requires WordPress 6.7+, tested up to 7.2.

## File map

| File | Read when |
|---|---|
| DESIGN.md | Understanding how the architecture works, what to build where, what Abra neutralises and how to undo it from a child theme |
| theme.json | Doing any visual work — read before touching tokens or block settings |
| assets/css/blocks.css | Styling a core block: Abra's neutral baseline, one section per block |
| theme-json-reference.json | Adding settings in a child theme; a copy of the settings Abra sets, with Abra's values (lives in the child theme; WordPress doesn't read it) |
| tests/wp-compat/README.md | Running the test suites |

## What Abra is

Abra is a blank canvas. Every WordPress design default — color palette, font choices, size scale, spacing, shadows, border radius — has been explicitly zeroed out. Andy Bell's Modern CSS Reset (`assets/css/global.css`) sets box-sizing, removes bottom margins, sets line heights and makes media responsive. WordPress's own design defaults are neutralised in theme.json, functions.php and assets/css/blocks.css (see DESIGN.md for what is kept and how to undo each). The few values Abra does set (650px content width, 1000px wide width and others) are listed in DESIGN.md › "Values Abra does set". Nothing else visual exists in an Abra project until the developer puts it there intentionally.

## Where to write changes

- If a child theme is active: all changes go in the child theme — never modify the parent while a child is active. CSS goes in the child's `assets/css/global.css` and `assets/css/blocks.css` (they load after Abra's, so the same selector wins); tokens and settings in the child's `theme.json`.
- If no child theme is active: work directly in the parent.
- A child theme is optional; it exists to keep project work separate from future Abra updates.

## How the token system works

WP-native design tokens live in the named arrays inside `settings`: colors → `settings.color.palette`; fonts → `settings.typography.fontFamilies`; sizes → `settings.typography.fontSizes`; spacing → `settings.spacing.spacingSizes`; shadows → `settings.shadow.presets`. These surface in block editor controls. Custom arbitrary tokens — anything the editor doesn't need to expose as a control — go in `settings.custom.{group}.{key}` and become `--wp--custom--{group}--{key}` CSS custom properties automatically. Abra ships none of either: read `theme.json` before any visual work; nothing exists until the project defines it.

How to reference them:

| Where | Color | Font size | Custom token |
|---|---|---|---|
| Block markup (templates, parts, patterns) | `var:preset\|color\|{slug}` | `var:preset\|font-size\|{slug}` | `var:custom\|{group}\|{key}` |
| CSS | `var(--wp--preset--color--{slug})` | `var(--wp--preset--font-size--{slug})` | `var(--wp--custom--{group}--{key})` |

## Key failure modes

1. **Blocks hardcoded in a template instead of wp:post-content** → page editor stops working. Fix: slim the template to a shell (header + `wp:post-content` + footer), put content in post content.

2. **Classic PHP template files (single.php, page.php, get_header() calls)** → silently override FSE templates; Site Editor has no effect. Fix: delete the classic files.

3. **CSS values hardcoded instead of referencing CSS custom properties** → drift when tokens change. Fix: use the token's custom property (table above).

4. **Raw hex colors or px font sizes in block HTML** → Site Editor can't update them. Fix: use the preset syntax (table above).

5. **Core WP block used in design but not configured** → renders at Abra's neutral baseline (browser defaults + global.css, with WordPress's decorative block CSS reverted in Abra's `assets/css/blocks.css`), not the design. Fix: configure it in the child theme's `theme.json` and `assets/css/blocks.css` (see DESIGN.md › "Adding or configuring a core WP block").
