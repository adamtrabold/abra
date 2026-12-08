# Abra Architecture

## Abra's zero-reset philosophy

What you see on an Abra site is the browser's own default rendering plus Andy Bell's Modern CSS Reset (`assets/css/global.css`) — and nothing else, until you add it. No palette, no font choices, no size scale, no spacing or shadow presets, no button look, no quote borders, no editor controls that offer WordPress's choices. Every design decision in an Abra project is one the designer made.

WordPress adds a lot by default. Abra takes it away in three layers, and always tries them in this order:

1. **`theme.json`** — switches. `settings` turns editor controls and presets off (`false`, empty arrays). `styles` blanks WordPress's own default styles: an empty value (`""`) removes WordPress's value instead of replacing it with another one, so no CSS is printed for it.
2. **`functions.php`** — for what theme.json can't reach. It is split into numbered, commented sections (§1–§7). Two of them neutralise: §1 leaves out `add_theme_support('wp-block-styles')`, and §4 removes block style variations. The others load Abra's CSS (§2), load each block's CSS only when the block is used (§3), add `--admin-bar-height` (§5), register the "Abra" pattern category (§6) and load the admin tools in `lib/` (§7).
3. **`assets/css/blocks.css`** — for block CSS WordPress always loads and theme.json can't switch off. One commented section per block. Each rule copies core's selector and sets the property back to the browser default (`revert`), or to the reset's value where the reset sets it. It loads after core's block CSS but before a child theme's CSS and the styles generated from `theme.json` (and the Site Editor), on the front end and in the editor, so those still win over it at equal specificity (see "Loading order" below).

### Why this order

- **theme.json first**: it removes things at the source — no control in the editor, no CSS on the page — and the Site Editor understands it.
- **functions.php next**: some defaults aren't settings (whether a stylesheet loads, which style variations a block offers). PHP handles those, still at the source.
- **blocks.css last**: here WordPress's CSS still loads and Abra overrides it. That costs a few bytes and has to follow core's selectors when WordPress changes them, so it is only used for what the first two layers can't do.

### What Abra neutralises and how to undo it

The "How to undo" column is written for a child theme, because with a child active nothing in the parent Abra folder should be edited (an Abra update replaces it). It uses four tools, all in the child:

- **the child's `theme.json`**: it is merged over Abra's key by key. Setting a key replaces Abra's value. A child can't delete a key Abra sets: leaving the key out, or writing an empty object (`"button": {}`), keeps Abra's value.
- **the child's `functions.php`**, for `add_theme_support()`.
- **the `abra_removed_block_styles` filter**, in the child's `functions.php` (see "Block style variations" below).
- **the child's `assets/css/blocks.css`**: it loads after Abra's `blocks.css`, so a rule with the same selector wins. To bring back a WordPress rule, copy it from `wp-includes/blocks/{block}/style.css` into a section there. Writing `revert` in the child doesn't work: it gives the browser default, not WordPress's value.

| What WordPress does | Where Abra neutralises it | How to undo, from a child theme |
|---|---|---|
| Default presets: colour palette, gradients, duotone, font sizes, spacing sizes, shadows, aspect ratios, text shadows | `theme.json` `settings`: `defaultPalette`, `defaultGradients`, `defaultDuotone`, `defaultFontSizes`, `defaultSpacingSizes`, `shadow.defaultPresets`, `defaultAspectRatios`, `defaultTextShadowPresets` set to `false`; Abra's own lists (`palette`, `fontSizes`, `spacingSizes`…) empty | In the child's `theme.json`, set the flag to `true`, or add your own presets to the list |
| ...but the presets' CSS still prints | Nothing can switch this off. WordPress still prints the default presets' custom properties (`--wp--preset--color--vivid-red` and so on) and utility classes (`.has-vivid-red-color`). They are hidden from the editor and do nothing unless something on the page uses them. | — |
| Design controls in the editor: custom colours, gradients and duotone, borders and radius, font style/weight, letter spacing, line height, text transform/decoration, drop cap, text columns, writing mode, line indent, text shadow, margin and padding, custom font and spacing sizes, width, height, min height/width, aspect ratio, background image/size/gradient/clip, sticky position | `theme.json` `settings` (each set to `false`) | In the child's `theme.json`, set the key to `true`, for example `"settings": { "typography": { "dropCap": true } }` |
| Hide block (block visibility) | `theme.json` `settings.blockVisibility.allowEditing: false` | In the child's `theme.json`, set it to `true` |
| Enlarge on click (lightbox) | `theme.json` `settings.lightbox` and `settings.blocks["core/image"].lightbox` (core switches it on for Image separately) | In the child's `theme.json`, set `enabled` / `allowEditing` to `true` in both places |
| Per-block controls core switches on: Button width and border radius, Icon width, Pullquote border controls | `theme.json` `settings.blocks["core/button"]` (`dimensions.width`, `border.radius`), `["core/icon"]` (`dimensions.width`), `["core/pullquote"]` (`border.*`): `false` | In the child's `theme.json`, set the same key under `settings.blocks["core/{block}"]` to `true` |
| Button look: dark grey background, white text, padding, no underline, no border | `theme.json` `styles.elements.button`: every value `""` | In the child's `theme.json`, give `styles.elements.button` your own values. WordPress's values are in `wp-includes/theme.json` (`styles.elements.button`) if you want them back. An empty `"button": {}` doesn't bring them back |
| Pullquote's 1.5em font size and 1.6 line height | `theme.json` `styles.blocks["core/pullquote"].typography`: values `""` | In the child's `theme.json`, give `styles.blocks["core/pullquote"].typography` your own values |
| Decorative block stylesheets (`wp-block-{name}-theme`): quote and pullquote borders, code border, padding and font, separator width and border, grey centred captions, block bottom margins (image, table, audio, video, embed), search button border and bold label, padding on Group and template parts with a background | `functions.php` §1: Abra does not call `add_theme_support('wp-block-styles')`, which is what loads them. (Table cell borders are not in these sheets: they are block CSS, see the `blocks.css` row.) | Add a section to the child's `functions.php` that calls `add_theme_support('wp-block-styles')` on `after_setup_theme` (code below). Where `blocks.css` sets the same property with an equal or stronger selector (Separator's border, Pullquote's bottom margin), Abra's rule still wins: copy that core rule into the child's `blocks.css` too |
| Block style variations in the Styles panel: Button Fill/Outline, Image Rounded, Quote Plain, Separator Wide/Dots, Table Stripes, Site Logo Rounded, Social Icons Logos only/Pill shape, Tag Cloud Outline | `functions.php` §4 (`abra_removed_block_styles()`), plus `assets/js/unregister-block-styles.js` in the editor, which gets the same list from PHP | Filter the list with `abra_removed_block_styles` in the child's `functions.php` (code below). A variation you bring back has WordPress's full look, including the values in WordPress's `theme.json` (Button Outline's border, Site Logo Rounded's radius) |
| ...in content that already has a variation class (`is-style-…`) | Not neutralised: the class was saved in the content, so core's look for it stays. | Remove the class from the block (Advanced › Additional CSS class) |
| Block CSS that loads with each block: pill-shaped padded buttons, table and calendar borders, search field borders and bevel, social icon brand colours, pill shapes and sizes, Navigation submenus' white background, grey border and black text, bullet-less indent-less query loops, comment lists and term lists, small grey dates in Latest Posts/Comments, File block size, caption spacing, removed link underlines, wrapping code and verse, Pullquote padding and centring, Media & Text padding, the drop cap look on content saved with one | `assets/css/blocks.css`, one section per block | In the child's `blocks.css`, copy WordPress's rule for that property from `wp-includes/blocks/{block}/style.css` (same selector) |
| Cover's layout: the image stretched behind the content, the default black 50% overlay, centred content, white text, 430px minimum height | `assets/css/blocks.css`, core/cover section. The Cover renders as its plain markup: the image in the flow, the content below it in the normal text colour, the (empty) overlay invisible. Settings chosen in the editor (minimum height, overlay colour and opacity, focal point, content position) are still saved and applied, but the overlay only shows once it is positioned again | Add the "Restore Cover's overlay" snippet below to the child's `blocks.css` |
| Space between blocks (block gap) | `theme.json` `settings.spacing.blockGap: null`: Abra has no block-gap support. Blocks keep their browser margins; flex and grid layouts (Row, Stack, Buttons, Navigation…) use core's built-in fallback gap of 0.5em (2em for Columns) | In the child's `theme.json`, set `settings.spacing.blockGap` to `true` and give `styles.spacing.blockGap` a value |

Without a child theme, make the same changes in Abra's own files instead: set the key in Abra's `theme.json` (or delete a blanked `styles` entry, and WordPress's value returns), add the line to §1 of `functions.php`, delete the block or style name from the list in §4, or delete the rule from `blocks.css`.

**Decorative block stylesheets, from the child's `functions.php`:**

```php
add_action('after_setup_theme', function (): void {
	add_theme_support('wp-block-styles');
});
```

**Block style variations, from the child's `functions.php`.** `abra_removed_block_styles` receives an array of block name => list of style names (the list in §4) and returns the ones Abra should remove. Return it without what you want back. The same filtered list is used on the server and in the editor.

```php
add_filter('abra_removed_block_styles', function (array $styles): array {
	unset($styles['core/separator']); // all Separator styles back
	$styles['core/button'] = array_values(array_diff($styles['core/button'] ?? [], ['outline'])); // only Outline back
	return $styles;
});
```

### What Abra keeps on purpose

These WordPress rules stay because blocks need them to work or to lay out. Each one except the Icon width is an entry, with its reason, in `tests/wp-compat/visual/neutrality-allowlist.json`, and the neutrality test fails if anything else from WordPress styles the page.

- **The layout system**: flex, grid and constrained layouts (display, wrapping, alignment, content width, centring, gaps), the per-block layout choices made in the editor (`.wp-container-*`), and the margin reset on flex children (so the gap is the only space between them).
- **Gaps**: Columns' 2em default gap and Gallery's gap (Abra has no block-gap support, so core uses each block's own default).
- **Group**: constrained groups are a positioning context (`position`).
- **Gallery**: the image grid (sizing and columns), and images in it with no margin (the column widths assume none).
- **Media & Text**: the grid (media beside text), and the media's 0 side margin (the browser's 40px figure margin would push it into the text column; in the editor it would overlap the text by 40px).
- **Post Content**: `display: flow-root`, which keeps left/right-aligned (floated) images inside it.
- **Featured image**: a positioning context (`position`) for its overlay option.
- **Query loop**: the post list's `max-width`.
- **Icon**: the 24px width. It comes from WordPress's `theme.json` (`styles.blocks["core/icon"]`); without it core's `width: 100%` makes the icon as wide as its container.
- **Navigation**: its layout (menu row, item alignment, dropdown positioning), the menu's list reset (no bullets, no indent), submenus hidden until opened, the submenu arrow button and its spacing, the pointer cursor on the submenu toggle, and menu links inheriting the Navigation block's text colour (core's `color: inherit`, so a colour from the block, Global Styles or theme.json reaches them).
- **Social Icons**: the list reset: no indent on the list, and each icon `inline-block`, so no bullet overlaps the icons. Icon size, colours, pill shape and link padding are still neutralised.
- **Accordion and Details**: the accordion's toggle button (button look removed, title and +/- icon laid out), the pointer cursor on the Details toggle.
- **Breadcrumbs**: the trail as one row.
- **Categories**: the label above the dropdown (`display`).
- **Search**: the input-and-button row and its `max-width` (it never overflows its container). The input's `min-width` is listed too, but it is not WordPress's value: `blocks.css` reverts it, and the test sees the browser's value.
- **Comment form**: fields on their own line at full width, labels above their fields, the cookie-consent checkbox beside its label.
- **Screen-reader text and the skip link**: hidden on screen, read aloud.
- **Align text** classes (`has-text-align-*`), because Abra keeps that control (`settings.typography.textAlign: true`).
- **Wide tables and formulas** (Table, Math) scroll sideways instead of overflowing the page.
- **Saved in content**: Cover's content position (`is-position-*`) and overlay opacity (`has-background-dim-*`) chosen in the editor, which only show once the Cover's overlay is restored (see below), and core's CSS for a block style variation class (`is-style-*`) already saved in content.

To neutralise one of these too, add a rule for it to `blocks.css` (the child's, if there is one) and remove its entry from the allowlist.

### Not switch-off-able in WordPress

These editor features have no theme.json or PHP switch, so they stay:

- **Fit text** (Paragraph and Heading › Typography)
- **Add note**, **Copy styles / Paste styles** (block options menu)
- **Additional CSS** (Advanced panel, and Site Editor › Styles)
- Image's own **Aspect ratio, Width, Height** (they are part of the Image block, not design-tool settings)
- Cover's own **Minimum height**
- Navigation's **Color** panel (it shows as an empty "Color" heading while the palette is empty)
- The **States** menu (hover, focus…) on block panels in Site Editor › Styles
- The CSS custom properties and `has-*` classes of WordPress's default presets (see the table)

One related feature does have a switch, which Abra leaves on: the Font Library's **Add fonts** button (Site Editor › Styles › Typography). Switch it off with `settings.typography.fontLibrary: false`.

### Values Abra does set

Abra zeroes WordPress's design defaults, but it does set these. Change them in the child's `theme.json` (or Abra's, without a child).

- **Content and wide widths**: `settings.layout.contentSize: "650px"`, `wideSize: "1000px"`. Constrained layouts (the `main` group in every template) centre their content at 650px; wide-aligned blocks get 1000px. Editable in Site Editor › Styles › Layout (`allowEditing`, `allowCustomContentAndWideSize: true`).
- **`settings.useRootPaddingAwareAlignments: true`**: once the root has a padding (`styles.spacing.padding`), full-width blocks still reach the edges of the screen. Abra sets no root padding, so it has no effect until you add one.
- **`settings.viewport`**: `mobile: "480px"`, `tablet: "782px"`, the breakpoints WordPress uses for its responsive style states and block visibility. These are WordPress's own default values, written out.
- **Colour pickers left on**: `settings.color` `background`, `text`, `heading`, `button`, `caption` and `link` are `true` (WordPress's default for `link` is `false`). They show nothing until there is a palette, because the palette is empty and `color.custom` is `false`.
- **Align text** stays on (`settings.typography.textAlign: true`).
- **Spacing units**: `settings.spacing.units` lists px, em, rem, vh, vw and %.
- **Templates**: `customTemplates` declares only `design-system`, with `postTypes: []`, so it isn't offered in the template picker; the setup page assigns it to its private Design System page. `templateParts` declares `header` and `footer`.
- **`functions.php`**: wide and full alignment and responsive embeds (§1), each block's CSS loaded only when the block is used (§3), and `--admin-bar-height` (§5): `0px`, or the admin bar's height (32px, 46px at 782px and below) when it shows, so fixed or sticky elements can offset themselves.
- **`global.css`**: the reset's own values: `box-sizing: border-box`, no bottom margin on `body`, `h1`–`h4`, `p`, `figure`, `blockquote`, `dl` and `dd`, no bullets on lists with `role="list"`, line height 1.5 on `body` and 1.1 on `h1`–`h4`, buttons, inputs and labels, balanced wrapping on `h1`–`h4`, links without a class in the text colour (`currentColor`), block-level responsive images and videos, form fields in the page font, 10em-tall textareas without rows, and a scroll margin on anchor targets.

### Loading order

Each stylesheet loads only if its file exists. A child theme's `style.css` and Abra's `style.css` hold only the theme header and are not loaded as stylesheets. Abra's files are always the parent's, versioned with Abra's version (`abra_version()`); the child's are versioned with the file's modification time.

**Front end** (`functions.php` §2, Abra's and the child's CSS both at `wp_enqueue_scripts` priority 9):

1. WordPress's block CSS (`wp-block-library`, or `wp-block-{name}` per block, §3)
2. `abra-style`: no file, only the `--admin-bar-height` CSS (§5)
3. `abra-global`: Abra's `assets/css/global.css`
4. `abra-blocks`: Abra's `assets/css/blocks.css`
5. `abra-child-global`, then `abra-child-blocks`: the child's `assets/css/global.css` and `assets/css/blocks.css`
6. Global Styles (`theme.json` merged with Site Editor choices), printed by WordPress at priority 10

**Editor canvas** (post editor and Site Editor):

1. WordPress's block CSS, then Abra's `blocks.css`, both loaded as block assets (`enqueue_block_assets`)
2. Abra's `global.css`, then Abra's `assets/css/editor.css`, put at the front of the editor's styles (`block_editor_settings_all`)
3. The child's `global.css`, then the child's `blocks.css` (the child's `functions.php` §3)
4. Global Styles

So in both places a child's rule beats Abra's at the same selector, and Global Styles beat both. The one difference: in the editor Abra's `blocks.css` comes before its `global.css`, not after. The two files don't conflict (where both set a property on the same element, the `blocks.css` selector is the more specific one), so this doesn't change what you see. `editor.css` holds only editor-only differences: elements that are links or buttons on the front end but not in the editor (Button, File, Navigation, Social Icons, the Search button) are given their front-end look there.

`add_editor_style()` isn't used: it would put these files after Global Styles (so a Global Styles edit could show on the front end but not in the editor), WordPress 6.x would prefix them with `.editor-styles-wrapper`, and with a child theme active it would load the child's file of the same name instead of Abra's. `global.css` isn't a block asset because WordPress also prints block assets on the admin screen around the canvas, where its element rules would restyle WordPress's interface; `blocks.css` only matches block classes, so it is safe there.

`tests/wp-compat/visual/edits.mjs` checks this: it gives a scratch copy of Abra a few tokens, makes Global Styles, block, template and template-part edits, adds rules to a generated child's `global.css` and `blocks.css`, and checks each one shows on the front end and in the editor. CI runs it; `tests/wp-compat/README.md` lists every test suite and how to run it.

### Restore Cover's overlay

Abra shows the Cover block as plain markup (see the table). To get WordPress's overlay behaviour back without restoring the rest of WordPress's Cover look, paste this into the child theme's `blocks.css` (it loads after Abra's, so the same selectors win; without a child theme, paste it at the end of Abra's `blocks.css`). Swap the colours for your tokens. The overlay colour, opacity, minimum height and content position chosen in the editor still win over these defaults.

```css
/* Cover: image behind the content, overlay over the image. */
.wp-block-cover {
	position: relative;
	display: flex;
	justify-content: center;
	align-items: center;
	overflow: clip;
}

.wp-block-cover .wp-block-cover__background,
.wp-block-cover .wp-block-cover__gradient-background {
	position: absolute;
	inset: 0;
	opacity: 0.5; /* the editor's 50% setting; other values come from has-background-dim-* classes */
}

.wp-block-cover .has-background-dim:not([class*=-background-color]) {
	background-color: #000; /* used when no overlay colour is chosen */
}

.wp-block-cover .wp-block-cover__image-background,
.wp-block-cover video.wp-block-cover__video-background {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	max-width: none;
	margin: 0;
	object-fit: cover;
}

.wp-block-cover .wp-block-cover__inner-container {
	position: relative;
	width: 100%;
	color: inherit;
}

:where(.wp-block-cover:not(.has-text-color)) {
	color: #fff; /* readable on the dark overlay; a text colour chosen in the editor wins */
}
```

### Navigation dropdowns near the right edge

Abra leaves submenu position alone and ships no header padding. On a right-aligned menu, a submenu inside a submenu opens to the right and can run off the screen. If your design has nested menus, give the header some padding or position those submenus yourself in `blocks.css` (the child's, if there is one).

## Where tokens live and how to add them

There are two types of tokens:

**WP-native design tokens** appear in block editor controls and are declared in named arrays:
- Colors → `settings.color.palette`
- Font families → `settings.typography.fontFamilies`
- Font sizes → `settings.typography.fontSizes`
- Spacing → `settings.spacing.spacingSizes`
- Shadows → `settings.shadow.presets`

**Custom tokens** are CSS custom properties only — they don't appear in editor controls. Declare them in `settings.custom.{group}.{key}`; WordPress generates `--wp--custom--{group}--{key}` (camelCase keys become kebab-case). Abra ships no `settings.custom`, so there are none until the project adds them.

How to reference them:

| Where | Color | Font size | Custom token |
|---|---|---|---|
| Block markup (templates, parts, patterns) | `var:preset\|color\|{slug}` | `var:preset\|font-size\|{slug}` | `var:custom\|{group}\|{key}` |
| CSS | `var(--wp--preset--color--{slug})` | `var(--wp--preset--font-size--{slug})` | `var(--wp--custom--{group}--{key})` |

(The editor itself saves a chosen preset as a block attribute, `"textColor":"{slug}"` or `"fontSize":"{slug}"`; that is the same preset and also fine.) Never write raw hex colours or px font sizes into block markup: the Site Editor can't update them.

The parent's `theme.json` is the base. The child's `theme.json` is merged over it key by key: it starts as `"settings": {}`, so everything comes from Abra until the child sets it. The child's `theme-json-reference.json` is a copy of the `settings` in Abra's `theme.json`, with Abra's values, made when the child was created. Copy a section into the child's `theme.json` and change only what you need; delete the keys you don't change, so Abra's values keep coming through. It covers the settings Abra sets, not every option: the full list is the theme.json schema (`https://schemas.wp.org/wp/7.2/theme.json`). WordPress does not read the reference file.

## Adding or configuring a core WP block

When a design uses a core block not yet styled for the project, do all of this in the child theme if one is active:

1. `settings.blocks["core/{block}"]` in the child's `theme.json` — control which editor controls appear for that block
2. `styles.blocks["core/{block}"]` in the child's `theme.json` — apply default token values to the block
3. A section for the block in the child's `assets/css/blocks.css`. To change a property Abra reverts, copy the selector from Abra's `blocks.css` (or core's, in `wp-includes/blocks/{block}/style.css`) so your rule has the same specificity: the child's file loads after Abra's, so it wins. Don't edit Abra's `blocks.css` while a child is active; without a child theme, edit the block's section in Abra's `blocks.css` (or add one)
4. Optionally call `register_block_style()` in the child's `functions.php` to add named style variations

A block style set in `theme.json` (or in the Site Editor) beats both Abra's neutral rule and the child's CSS for the same property at equal specificity, because Global Styles load last (see "Loading order").

## What you can edit in the admin on day one, and how to unlock more

A fresh Abra has no palette, no font sizes, no fonts and no spacing sizes, and custom values are switched off (`color.custom`, `typography.customFontSize`, `spacing.customSpacingSize` are `false`). The colour, size and spacing controls that read those lists therefore don't appear yet. Checked on WordPress 7.2:

**Site Editor › Styles** shows Typography (Fonts: "No fonts installed" with an Add fonts button; Font Sizes: no presets), Shadows (no presets), Layout (content width and wide width) and Blocks & Elements. There is no Colors panel. Under Blocks & Elements, the elements (Link, Caption, Citation, Headings, Form controls) are listed, but the only blocks listed are ones with a control Abra leaves on, mostly Text alignment (Paragraph, Heading, Button, Pullquote, Table, Poetry, Site Title, Title and other text blocks). Quote, Cover, Navigation, Search, Code, List, Group and Image aren't listed. Every block panel has the States menu and Advanced › Additional CSS.

**In a post or page**, selecting a block shows:

| Block | Controls on day one |
|---|---|
| Paragraph, Heading | Text alignment (toolbar), Typography › Fit text |
| Button | Link settings only: no colour, size, padding, border, width or styles |
| Quote, Pullquote, Code | Advanced only (anchor, CSS class) |
| List | List settings only, no design controls |
| Table | Fixed-width cells, header and footer sections |
| Cover | Media, Minimum height, content width. No overlay colour picker (the palette is empty) |
| Navigation | Menu, justification, orientation, wrapping, and an empty Color heading |
| Search | Label, button position, button icon, width |
| Group | Content width |
| Image | Aspect ratio, width, height, alt text |

**To unlock more**, add tokens to `theme.json` (the child's, if there is one):

- A `settings.color.palette` brings up the text, background, link, heading, button and caption colour pickers (Abra leaves them switched on, see "Values Abra does set"; until there is a palette they have nothing to offer), the Cover overlay colour and the Colors panel in Styles.
- `settings.typography.fontSizes` turns on the font size picker; `fontFamilies` (or fonts added through the Font Library) the font picker.
- `settings.spacing.spacingSizes` plus `settings.spacing.padding: true` (and `margin: true`) turns on padding/margin controls.
- `settings.border.color/style/width: true` turns on border controls.
- Anything else in the "What Abra neutralises" table: set the key back to `true`.

With tokens in place, edits made in Global Styles, in the block settings of a post, and in templates and template parts all show on the front end and in the editor, including Styles › Blocks & Elements › Link colour on plain links and a Navigation text colour on menu links (checked by `edits.mjs`).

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

Custom ACF blocks go in the child's `blocks/{name}/block.json` (create the folder): the child's `functions.php` §2 registers every `blocks/*/block.json` when ACF PRO is active. Abra itself has no `blocks/` folder and registers none; without a child theme, register the block yourself with `register_block_type()` in a new section of Abra's `functions.php`.

The [Abra Figma Kit](https://www.figma.com/community/file/1669854326293587407) provides official component representations for all core blocks — use it alongside this table.

Content editors should be able to change per-page content → that content goes inside `wp:post-content` in the template. Structural and site-wide elements → template parts.
