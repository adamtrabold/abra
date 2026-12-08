# Abra Architecture

## Abra's zero-reset philosophy

What you see on an Abra site is the browser's own default rendering plus Andy Bell's Modern CSS Reset (`assets/css/global.css`) — and nothing else, until you add it. No palette, no font choices, no size scale, no spacing or shadow presets, no button look, no quote borders, no editor controls that offer WordPress's choices. Every design decision in an Abra project is one the designer made.

WordPress adds a lot by default. Abra takes it away in three layers, and always tries them in this order:

1. **`theme.json`** — switches. `settings` turns editor controls and presets off (`false`, empty arrays). `styles` blanks WordPress's own default styles: an empty value (`""`) removes WordPress's value instead of replacing it with another one, so no CSS is printed for it.
2. **`functions.php`** — for what theme.json can't reach. Each fix is a numbered, commented section (§1–§8): which stylesheets load, removing block style variations, the body margin, the navigation submenu colours.
3. **`assets/css/blocks.css`** — for block CSS WordPress always loads and theme.json can't switch off. One commented section per block. Each rule copies core's selector and sets the property back to the browser default (`revert`), or to the reset's value where the reset sets it. It loads after core's block CSS but before the styles generated from `theme.json` (and the Site Editor) and before a child theme's CSS, so those still win over it at equal specificity.

### Why this order

- **theme.json first**: it removes things at the source — no control in the editor, no CSS on the page — and the Site Editor understands it.
- **functions.php next**: some defaults aren't settings (whether a stylesheet loads, which style variations a block offers). PHP handles those, still at the source.
- **blocks.css last**: here WordPress's CSS still loads and Abra overrides it. That costs a few bytes and has to follow core's selectors when WordPress changes them, so it is only used for what the first two layers can't do.

### What Abra neutralises and how to undo it

| What WordPress does | Where Abra neutralises it | How to undo |
|---|---|---|
| Default presets: colour palette, gradients, duotone, font sizes, spacing sizes, shadows, aspect ratios, text shadows | `theme.json` `settings`: `defaultPalette`, `defaultGradients`, `defaultDuotone`, `defaultFontSizes`, `defaultSpacingSizes`, `defaultPresets`, `defaultAspectRatios`, `defaultTextShadowPresets` set to `false`; Abra's own lists empty | Set the flag to `true`, or add your own presets to the empty list |
| ...but the presets' CSS still prints | Nothing can switch this off. WordPress still prints the default presets' custom properties (`--wp--preset--color--vivid-red` and so on) and utility classes (`.has-vivid-red-color`). They are hidden from the editor and do nothing unless something on the page uses them. | — |
| Design controls in the editor: custom colours, borders and radius, font style/weight, letter spacing, line height, text transform/decoration, drop cap, text columns, writing mode, line indent, text shadow, margin and padding, width, height, min height/width, aspect ratio, background image/size/gradient/clip, sticky position | `theme.json` `settings` (each set to `false`) | Set the key to `true` |
| Hide block (7.2 block visibility) | `theme.json` `settings.blockVisibility.allowEditing: false` | Set it to `true` |
| Enlarge on click (lightbox) | `theme.json` `settings.lightbox` and `settings.blocks["core/image"].lightbox` (core switches it on for Image separately) | Set `enabled` / `allowEditing` to `true` in both places |
| Width control on Button and Icon, border controls on Pullquote (core switches these on per block) | `theme.json` `settings.blocks["core/button"]`, `["core/icon"]`, `["core/pullquote"]` | Set the key to `true` |
| Button look: dark grey background, white text, padding, no underline | `theme.json` `styles.elements.button`: every value `""` | Delete the entry (WordPress's look returns) or put your values in |
| Button "Outline" and Site Logo "Rounded" looks, Pullquote's 1.5em font size and 1.6 line height | `theme.json` `styles.blocks["core/button"].variations.outline`, `["core/site-logo"].variations.rounded`, `["core/pullquote"].typography`: values `""` | Delete the entry |
| Decorative block stylesheets: quote and pullquote borders, table and code borders, separator width, grey centred captions, search button border | `functions.php` §1: Abra does not call `add_theme_support('wp-block-styles')`, which is what loads them | Add that line to §1 |
| Block style variations in the Styles panel: Button Fill/Outline, Image Rounded, Quote Plain, Separator Wide/Dots, Table Stripes, Site Logo Rounded, Social Icons Logos only/Pill shape, Tag Cloud Outline | `functions.php` §4, plus `assets/js/unregister-block-styles.js` in the editor (same list) | Delete the block or style name from the list in §4 |
| ...in content that already has a variation class (`is-style-…`) | Not neutralised: the class was saved in the content, so core's look for it stays. | Remove the class from the block (Advanced › Additional CSS class) |
| Navigation submenus: white background, grey border, black text | `functions.php` §6 (core's selectors, so it wins) | Delete the two submenu lines in §6 |
| Browser's 8px body margin | `functions.php` §7 | Delete the line |
| Block CSS that loads with each block: pill-shaped padded buttons, table and calendar borders, search field borders, social icon brand colours and pill shapes, bullet-less indent-less query loops and comment lists, small grey dates in Latest Posts/Comments, File block size, caption spacing, removed link underlines, wrapping code and verse, Cover padding, Media & Text padding | `assets/css/blocks.css`, one section per block | Delete that block's section |
| Space between blocks (block gap) | `theme.json` `settings.spacing.blockGap: null`: Abra has no block-gap support. Blocks keep their browser margins; flex and grid layouts (Row, Stack, Buttons, Navigation…) use core's built-in fallback gap of 0.5em (2em for Columns) | Set `blockGap` to `true` and give `styles.spacing.blockGap` a value |

### What Abra keeps on purpose

These WordPress rules stay because blocks need them to work or to lay out. Each one is listed, with the reason, in `tests/wp-compat/visual/neutrality-allowlist.json`, and the neutrality test fails if anything else from WordPress styles the page.

- **The layout system**: flex, grid and constrained layouts (content width, centring, gaps), the margin reset on flex children, Columns, Gallery and Media & Text grids, alignment of left/right images, per-block layout choices.
- **Navigation**: the menu's list reset, submenus hidden until opened, the submenu toggle button, dropdown positioning.
- **Accordion and Details**: the toggle button and its cursor.
- **Cover**: background image positioning, the overlay, and the white text that stays readable on it.
- **Search and comment forms**: the input-and-button row, labels above fields, the cookie-consent row.
- **Breadcrumbs**: the trail as one row.
- **Screen-reader text and the skip link**: hidden on screen, read aloud.
- **Align text** classes (`has-text-align-*`), because Abra keeps that control.
- **Wide tables and formulas** scroll sideways instead of overflowing the page.

To neutralise one of these too, add a section for it to `blocks.css` and remove its entry from the allowlist.

### Not switch-off-able in WordPress

These editor features have no theme.json or PHP switch, so they stay:

- **Fit text** (Paragraph and Heading › Typography)
- **Add note**, **Copy styles / Paste styles** (block options menu)
- **Additional CSS** (Advanced panel, and Site Editor › Styles)
- Image's own **Aspect ratio, Width, Height** (they are part of the Image block, not design-tool settings)
- Cover's own **Minimum height**
- Navigation's **Color** panel (it shows as an empty "Color" heading while the palette is empty)
- The States menu in Global Styles, where WordPress shows it
- The CSS custom properties and `has-*` classes of WordPress's default presets (see the table)

### Navigation dropdowns near the right edge

Abra leaves submenu position alone and ships no header padding. On a right-aligned menu, a submenu inside a submenu opens to the right and can run off the screen. If your design has nested menus, give the header some padding or position those submenus yourself in `blocks.css`.

## Where tokens live and how to add them

There are two types of tokens:

**WP-native design tokens** appear in block editor controls and are declared in named arrays:
- Colors → `settings.color.palette` as named slugs; reference in block HTML as `var:preset|color|{slug}`
- Font families → `settings.typography.fontFamilies`
- Font sizes → `settings.typography.fontSizes`; reference in block HTML as `var:preset|font-size|{slug}`
- Spacing → `settings.spacing.spacingSizes`
- Shadows → `settings.shadow.presets`

**Custom tokens** are CSS custom properties only — they don't appear in editor controls. Declare them in `settings.custom.{group}.{key}`; WordPress generates `--wp--custom--{group}--{key}`. Reference in CSS with `var(--wp--custom--{group}--{key})` and in `theme.json` style values with `var:custom|{group}|{key}`. Abra's base custom tokens cover viewport breakpoints, layout widths, spacing rhythm, line-height scale, border radius, transitions, shadows, and z-index layers.

The parent's `theme.json` is the base. The child's `theme.json` overrides or extends it. Use `theme-json-reference.json` (in the child theme) as a copy-pasteable menu of every option WordPress supports — it's faster than reading the schema.

## Adding or configuring a core WP block

When a design uses a core block not yet styled for the project, do all of this in the child theme if one is active:

1. `settings.blocks["core/{block}"]` in child `theme.json` — control which editor controls appear for that block
2. `styles.blocks["core/{block}"]` in child `theme.json` — apply default token values to the block
3. In `blocks.css`, edit the block's section (Abra's neutral baseline for it) or add one. Core's own CSS is in `wp-includes/blocks/{block}/style.css`; copy its selector so your rule has the same specificity
4. Optionally call `register_block_style()` in `functions.php` to add named style variations

`blocks.css` is only loaded when it exists. On the front end it prints after WordPress's block CSS and before `theme.json`/Site Editor styles and child-theme stylesheets (`functions.php` §2 enqueues it at priority 9). So a block style set in `theme.json` beats Abra's neutral rule for the same property, and so does a rule with the same selector in the child's `blocks.css`. In a child theme, the child's own `blocks.css` holds your styles; Abra's stays in the parent.

Editor caveat: in the editor canvas WordPress loads `blocks.css` through `add_editor_style()`, which prefixes every selector with `.editor-styles-wrapper`. That makes Abra's rules more specific than `theme.json` block styles there, so if a `theme.json` block style and an Abra `blocks.css` rule set the same property, the editor can show Abra's value while the front end shows yours. Fix it by editing or deleting that property in the block's `blocks.css` section.

## Figma-to-WP translation

When working from a Figma design, use Figma Console MCP to read it: `figma_get_file_data` for the full file, `figma_get_component_details` for individual components, `figma_get_selection` for whatever is currently selected. Do not assume component or group names map directly to WP constructs — ask the user what each piece is meant to be.

Once intent is clear, use this decision table:

| Design element | Build as |
|---|---|
| Appears on every page in the same structural position | Template part |
| Defines full page layout for a content type | Template |
| Reusable editorial unit, placed by content editors | Block pattern |
| Custom behavior or ACF field data | Custom ACF block (needs ACF PRO; free ACF adds fields only) |
| Core WP block needing styling | Configure in child theme.json + blocks.css |
| Visual override only | styles.blocks in child theme.json or blocks.css |

The [Abra Figma Kit](https://www.figma.com/community/file/1669854326293587407) provides official component representations for all core blocks — use it alongside this table.

Content editors should be able to change per-page content → that content goes inside `wp:post-content` in the template. Structural and site-wide elements → template parts.
