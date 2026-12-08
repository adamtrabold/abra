# Abra Build Skill

Guides building or configuring any WordPress construct following FSE standards — core block configuration, custom ACF blocks, and block patterns. This skill is NOT ACF-specific; the FSE-first approach applies to all constructs.

---

## Read first (preamble — do these before anything else)

1. `DESIGN.md` — architecture overview and decision framework (Abra's, and the child theme's if one is active)
2. Active `theme.json` — current color slugs, font-size slugs, spacing scale, and custom tokens. Read this before referencing ANY color, font, or spacing value anywhere. Abra itself ships none: with no child theme, or a child that hasn't added any, there are no slugs to reference yet.
3. Abra's `patterns/example-hero.php` — canonical pattern reference
4. An existing block in the child's `blocks/` folder, if there is one. Abra ships no example ACF block.

---

## Decide first

Use the DESIGN.md decision framework before writing any code.

**Always prefer core blocks.** Only build a custom block when a core block (or combination of core blocks) genuinely cannot do it. When in doubt, try composing with core blocks first.

---

## If working from a Figma design

If the design uses WordPress core blocks or components, the [Abra Figma Kit](https://www.figma.com/community/file/1669854326293587407) is the canonical reference for core block shapes, states, and component anatomy.

Use the Figma Console MCP to read the source of truth:

- `figma_get_file_data` — overall file structure and frame layout
- `figma_get_component_details` — individual component anatomy and properties

For any element whose intent is ambiguous — a styled group, an unnamed layer, a component with multiple possible mappings — **ask the user to clarify before proceeding.** Do not assume.

---

## Core block configuration

Use this when you need editor control over a core block's settings or want to apply default tokens.

1. Add `settings.blocks["core/{block}"]` to the active theme.json to control which editor controls are visible (color palette, font size picker, spacing controls, etc.)
2. Add `styles.blocks["core/{block}"]` to the active theme.json to apply default token values (backgroundColor, color, fontSize, spacing)
3. Add a section for the block to the active theme's `assets/css/blocks.css` (the child's, if a child is active; it loads after Abra's). To change a property Abra reverts, copy the selector from Abra's `assets/css/blocks.css` (or from core's `wp-includes/blocks/{block}/style.css`) so your rule has the same specificity, and set your value there. Never modify core files, and never edit Abra's `blocks.css` while a child is active
4. Optionally call `register_block_style()` in the active theme's `functions.php` to register named style variations (e.g., "outlined", "ghost"). Core's own variations that Abra removes come back through the `abra_removed_block_styles` filter (see DESIGN.md)

**If a child theme is active, all changes go in the child theme — never the parent.**

---

## Custom ACF block

Use this only when core blocks cannot achieve the design. Custom ACF blocks need ACF PRO (the free ACF plugin only adds fields).

1. Create `blocks/{name}/` inside the theme's `blocks/` folder (create the folder if it doesn't exist)
2. Write `block.json`:
   - `"apiVersion": 3`
   - `"name": "abra/{name}"`
   - `"category"`: one of core's block categories (`text`, `media`, `design`, `widgets`, `theme`, `embed`). `abra` is a pattern category, not a block category
   - `"acf": { "mode": "preview", "renderTemplate": "render.php" }`
   - Include `"supports"` (at minimum: `"anchor": true`)
3. Write `render.php`:
   - Use `get_field()` to retrieve ACF field values
   - Output semantic HTML with BEM CSS classes
   - Apply token-based classes — do not write inline styles
4. Registration:
   - **Child theme active:** the block goes in the child's `blocks/` folder. The child's `functions.php` §2 already registers every `blocks/*/block.json` when ACF PRO is active. Do NOT call `register_block_type()` for it again: a second call causes a duplicate registration notice.
   - **No child theme:** Abra has no `blocks/` folder and registers no blocks. Add one numbered section to Abra's `functions.php` that registers the block (`register_block_type()` with the block's folder), once.

---

## Block pattern

1. Create `patterns/{name}.php` inside the theme's `patterns/` folder
2. Write the PHP comment header, as in Abra's `patterns/example-hero.php`. `Title` and `Slug` are required; the rest are optional. Leave `Inserter` out (patterns show in the inserter by default, as `example-hero.php` does); add `Inserter: false` only to hide a pattern. Use `abra/{name}` as the slug in Abra, and the child theme's folder name (`{child-folder}/{name}`) in a child. The `abra` pattern category is registered by Abra, so it also works in a child:
   ```php
   <?php
   /**
    * Title: Human-readable title
    * Slug: abra/{name}
    * Description: One-sentence description
    * Categories: abra
    * Keywords: keyword, keyword
    */
   ?>
   ```
3. Compose the pattern body from core blocks and registered custom blocks only — no raw HTML outside block markup
4. Reference colors using the preset syntax: `"style":{"color":{"background":"var:preset|color|{slug}"}}` — read the active theme.json first to confirm the slug exists
5. Reference font sizes using the preset syntax: `"style":{"typography":{"fontSize":"var:preset|font-size|{slug}"}}` (the editor's own `"fontSize":"{slug}"` attribute is the same preset and also fine) — confirm the slug exists in theme.json

**If a child theme is active, the pattern goes in the child theme's `patterns/` directory (create it; Abra's own patterns are inherited, not copied).**

---

## Key failure modes

| Mistake | Why it's wrong |
|---|---|
| Calling `register_block_type()` again for a block in a child's `blocks/` | The child's `functions.php` §2 already registers all `blocks/*/block.json` (with ACF PRO active) — a second call produces a duplicate registration notice |
| Inline styles in `render.php` | Bypasses the CSS cascade; use BEM classes and the active theme's `assets/css/blocks.css` |
| Hardcoded hex colors in block HTML or patterns | Breaks Site Editor color control; use `var:preset|color|{slug}` |
| Hardcoded `px` font sizes in block HTML or patterns | Breaks Site Editor typography control; use `var:preset\|font-size\|{slug}` with a slug from theme.json |
| Raw pixel values in theme.json or CSS instead of preset references | Duplicates what WordPress generates as CSS custom properties |
| Classic PHP template logic in FSE context | FSE uses block templates only — no `get_template_part()` classic patterns |
| Editing the parent theme when a child is active | Changes will be lost on parent update |

---

## Output checklist

Before calling the work done, verify:

- [ ] The construct appears in the block inserter or Site Editor as expected
- [ ] It renders correctly in the editor (edit view) and on the frontend
- [ ] No PHP notices or warnings in the debug log
- [ ] Every color reference uses a slug that exists in the active theme.json
- [ ] Every font-size reference uses a slug that exists in the active theme.json
- [ ] No hardcoded hex, px, or magic numbers in block HTML, pattern markup, or CSS
- [ ] Each ACF block is registered exactly once (by the child's `functions.php` §2, or by one section in Abra's `functions.php` when there is no child)
