# Abra Figma Kit: change spec for WordPress 7.2 neutralisation

Generated 2026-12-08 from a live WordPress 7.2 fixture (Abra at commit cde63de, `tests/wp-compat/site.sh start 7.2 8131`). Values are Chromium computed styles at 1280x900, content width 650px. "Before" = the same pages rendered on WP 7.2 with the theme as it was at 21c216d (parent of 7f931b4, i.e. before the neutralisation commits: `wp-block-styles` on, no blocks.css overrides, no theme.json element/variation blanking). Bold = value changed. Screenshots: deviceScaleFactor 2, cropped to the element; now-state in `shots/`, before-state in `shots-before/` (same file names).

## 0. Global baseline (applies to every component)

- Browser: Chromium (Playwright headless) 158.0.8127.88. No theme font is set anywhere, so text uses the browser default **serif**: computed `font-family: "Times New Roman"`, rendered on Linux as **Liberation Serif** (metric-compatible with Times New Roman). On macOS/Windows Chrome this is real Times New Roman. **Figma: use "Times New Roman"** (or "Tinos"/"Liberation Serif" if unavailable; same metrics).
- Monospace (code, pre, preformatted, verse, kbd): computed generic `monospace` at 13px (Chromium shrinks generic monospace from 16px to 13px), rendered as **DejaVu Sans Mono** on this Linux Chromium. The face is the platform's default fixed font (Chrome typically uses Courier/Courier New on macOS and Consolas on Windows). Figma: pick one monospace (e.g. Courier New or DejaVu Sans Mono) at 13px/19.5px and label it "browser monospace".
- Body: 16px, line-height 1.5 (24px), weight 400, colour #000000 (rgb 0,0,0), background transparent/white, margin 0, min-height 100svh.
- Headings (global.css line-height 1.1, UA sizes, bold): h1 32px/35.2px, h2 24px/26.4px, h3 18.72px/20.59px, h4 16px/17.6px (all 1.1), h5 13.28px/19.92px, h6 10.72px/16.08px (h5/h6 keep the body 1.5). Margins: h1-h4 UA top margin only (h1 21.44, h2 19.92, h3 18.72, h4 21.28px; bottom 0 from the reset); h5/h6 are not in the reset, so they keep UA top AND bottom margins (22.18px, 24.98px).
- p/figure/blockquote/dl/dd: UA top margin, bottom margin 0 (reset). Figures and blockquotes keep UA 40px left/right margins.
- Links: plain `<a>` (no class) = currentColor + underline (Global Styles link colour can now override it, commit cde63de). Links WITH a class (buttons, nav items, file button, social icons, logo link, read-more) = **browser link blue #0000EE (rgb 0,0,238) underlined**.
- Form controls: native Chromium controls (light grey #EFEFEF buttons, 1px #767676 field borders), font inherits (16px Times New Roman), input/button/label line-height 1.1.
- Block gap: none (blockGap null). Flex/grid layouts use core fallback gap **0.5em = 8px** (Columns 2em = 32px).
- No palette, font sizes, spacing presets, shadows, gradients exist in theme.json; nothing to map to Figma variables except these browser defaults.

## 1. Summary of what changes in the kit

| Component | Kit change |
|---|---|
| Button | Replace pill button with an underlined blue (#0000EE) inline text link, no padding/bg/radius. Delete Fill and Outline variants. |
| Cover | Re-draw as image (full width, natural aspect) followed by content below in black text; no overlay, no centring, no padding; keep min-height as empty space. |
| Pullquote | 16px/24px left-aligned italic-cite text, double 40px indent (figure + blockquote), no borders, no padding. |
| Quote | 40px side indent, no left border/padding; cite italic inline 16px. Delete "Plain" variant. |
| Site logo | Plain image, square corners. Delete "Rounded" variant. |
| Navigation | Links blue+underlined; submenus transparent, no border, no item padding. |
| Search | Label regular weight; input = 2px inset border, 1px 2px padding; button = native grey button; no gap. Button-inside looks the same as outside. |
| Comment form | Native fields/submit button (see table); title h3. |
| Comment list | Numbered list (decimal), 40px indent, nested 40px. |
| Social icons | Blue 24px glyphs, no brand circles, bullets visible, 40px left padding. Delete Logos only / Pill shape variants. |
| Table | No borders, 1px cell padding, bold centred th, plain 16px caption. Delete Stripes variant. |
| Code / Preformatted / Verse | Browser pre: monospace 13px, no border/padding, no wrap. Verse becomes monospace. |
| Separator | Full-width 1px inset grey hr (2px tall). Delete Wide / Dots variants. |
| File | Two inline links; "Download" is a blue underlined link. |
| Latest posts / comments, Query loop, Terms query | Real lists: bullets (ul) or numbers (ol), 40px indent, metadata inline at body size. |
| Image / Gallery | Figure 40px side indents; caption 16px black left-aligned. Delete Image "Rounded" variant. |
| Media & Text | Media figure has 40px side margins; no content padding. |
| Tag cloud | Inline links, no margin. Delete "Outline" variant. |
| Calendar | Plain browser table. |
| Icon, Breadcrumbs, Accordion, Details, Tabs, Math | Essentially unchanged (Icon line-height now 24px). |

## 2. Removed from the kit

### 2a. Block style variations (verified)
Verified on the live 7.2 site: WordPress 7.2 core `block.json` files declare exactly these styles, and `functions.php` §4 (`abra_removed_block_styles()`) removes **all** of them (server-side via `block_type_metadata`, `unregister_block_style`, and in the editor via `assets/js/unregister-block-styles.js`). After the filter no core block has any registered style, so the Styles panel disappears entirely for these blocks.

| Block | Removed styles (core default marked *) | Kit action |
|---|---|---|
| core/button | Fill*, Outline | delete both variants; one "Button" component |
| core/image | Default*, Rounded | delete Rounded |
| core/quote | Default*, Plain | delete Plain |
| core/separator | Default*, Wide, Dots | delete Wide and Dots |
| core/site-logo | Default*, Rounded | delete Rounded |
| core/social-links | Default*, Logos only, Pill shape | delete Logos only and Pill shape |
| core/table | Default (regular)*, Stripes | delete Stripes |
| core/tag-cloud | Default*, Outline | delete Outline |

Content that already has an `is-style-*` class keeps core's look for it (measured below as `*-legacy-class` entries: Button Outline still 2px border + padding; Site Logo Rounded still 9999px; Table Stripes zebra rows; Separator Dots "···"; Tag Cloud Outline 1px border; Social pill/logos-only lose their look because Abra's social-links reset covers them). These are not kit variants.

### 2b. Theme.json style values blanked
- `styles.elements.button`: text/background colour, padding, font size/family/style/weight, letter spacing, text transform, line height, text decoration, border width all `""` (no WP button look).
- `styles.blocks.core/button.variations.outline`: border, colour, gradient, padding `""`.
- `styles.blocks.core/site-logo.variations.rounded`: border radius `""`.
- `styles.blocks.core/pullquote.typography`: font size (1.5em) and line height (1.6) `""`.
- `add_theme_support('wp-block-styles')` removed (functions.php §1): no quote/pullquote borders, table/code borders, separator width, grey centred captions, search button border.
- functions.php §6: nav submenus no white bg / border / black text; §7 body margin 0.

### 2c. Editor controls switched off (do not show these controls/properties in kit documentation)
- Presets: default palette, gradients, duotone, font sizes, spacing sizes, shadows, aspect ratios, text-shadow presets (all off; Abra lists empty).
- Colour: custom colours, custom gradient, custom duotone, link colour control (`color.link: false`). Text/background/heading/button/caption pickers are enabled but empty (no palette).
- Typography: custom font size, drop cap, fluid type, font style, font weight, letter spacing, line height, text columns, text decoration, text indent (7.2), text shadow (7.2), text transform, writing mode. Kept: text align.
- Border: colour, radius, style, width (globally, plus Button radius and Pullquote border per block).
- Dimensions: aspect ratio, height, min height, min width, width (7.2; also per block on Button and Icon).
- Spacing: margin, padding, custom spacing size, block gap.
- Background: image, size, gradient, background clip (7.2).
- Position: sticky. Lightbox / "Enlarge on click": off and not editable (global and core/image).
- Block visibility ("Hide block", 7.2): `blockVisibility.allowEditing: false`.
- appearanceTools: false.
- Still present (no switch exists): Fit text, Add note, Copy/Paste styles, Additional CSS, Image aspect/width/height, Cover minimum height, Navigation empty Color panel, States menu, Font Library "Add fonts".

## 3. Per-block measurements

Columns: element (root = the block wrapper; others are descendants), property, **WP 7.2 now**, before the 7.2 neutralisation (`same` if unchanged). `box` = rendered size in CSS px; `renderedFont` = actual font face Chromium used (glyph count).

### Baseline text elements (context; unchanged by the 7.2 work)

#### body

Page `/kitchen-sink/`, selector `body`.  
No screenshot (element has zero size).  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<body>` | display | block | same |
| root `<body>` | font-family | "Times New Roman" | same |
| root `<body>` | font-size | 16px | same |
| root `<body>` | line-height | 24px | same |
| root `<body>` | font-weight | 400 | same |
| root `<body>` | color | rgb(0, 0, 0) | same |
| root `<body>` | background | rgba(0, 0, 0, 0) | same |
| root `<body>` | border | none | same |
| root `<body>` | border-radius | 0px | same |
| root `<body>` | padding | 0px | same |
| root `<body>` | margin | 0px | same |
| root `<body>` | width | 1280px | same |
| root `<body>` | height | 4561.84px | **4985.2px** |
| root `<body>` | min-height | 900px | same |
| root `<body>` | text-decoration | none | same |
| root `<body>` | box | 1280x4561.8 | 1280x4985.2 |
| root `<body>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |

#### heading-h1

Page `/kitchen-sink/`, selector `.entry-content h1, main h1.wp-block-heading`.  
Screenshot: `shots/heading-h1.png` (before: `shots-before/heading-h1.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h1>` | display | block | same |
| root `<h1>` | font-family | "Times New Roman" | same |
| root `<h1>` | font-size | 32px | same |
| root `<h1>` | line-height | 35.2px | same |
| root `<h1>` | font-weight | 700 | same |
| root `<h1>` | color | rgb(0, 0, 0) | same |
| root `<h1>` | background | rgba(0, 0, 0, 0) | same |
| root `<h1>` | border | none | same |
| root `<h1>` | border-radius | 0px | same |
| root `<h1>` | padding | 0px | same |
| root `<h1>` | margin | 21.44px 0px 0px 0px | same |
| root `<h1>` | width | 650px | same |
| root `<h1>` | height | 35.1875px | same |
| root `<h1>` | text-decoration | none | same |
| root `<h1>` | box | 650x35.2 |  |
| root `<h1>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### heading-h2

Page `/kitchen-sink/`, selector `h2.wp-block-heading`.  
Screenshot: `shots/heading-h2.png` (before: `shots-before/heading-h2.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h2>` | display | block | same |
| root `<h2>` | font-family | "Times New Roman" | same |
| root `<h2>` | font-size | 24px | same |
| root `<h2>` | line-height | 26.4px | same |
| root `<h2>` | font-weight | 700 | same |
| root `<h2>` | color | rgb(0, 0, 0) | same |
| root `<h2>` | background | rgba(0, 0, 0, 0) | same |
| root `<h2>` | border | none | same |
| root `<h2>` | border-radius | 0px | same |
| root `<h2>` | padding | 0px | same |
| root `<h2>` | margin | 19.92px 0px 0px 0px | same |
| root `<h2>` | width | 650px | same |
| root `<h2>` | height | 26.3906px | same |
| root `<h2>` | text-decoration | none | same |
| root `<h2>` | box | 650x26.4 |  |
| root `<h2>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### heading-h3

Page `/kitchen-sink/`, selector `h3.wp-block-heading`.  
Screenshot: `shots/heading-h3.png` (before: `shots-before/heading-h3.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h3>` | display | block | same |
| root `<h3>` | font-family | "Times New Roman" | same |
| root `<h3>` | font-size | 18.72px | same |
| root `<h3>` | line-height | 20.592px | same |
| root `<h3>` | font-weight | 700 | same |
| root `<h3>` | color | rgb(0, 0, 0) | same |
| root `<h3>` | background | rgba(0, 0, 0, 0) | same |
| root `<h3>` | border | none | same |
| root `<h3>` | border-radius | 0px | same |
| root `<h3>` | padding | 0px | same |
| root `<h3>` | margin | 18.72px 0px 0px 0px | same |
| root `<h3>` | width | 650px | same |
| root `<h3>` | height | 20.5781px | same |
| root `<h3>` | text-decoration | none | same |
| root `<h3>` | box | 650x20.6 |  |
| root `<h3>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### heading-h4

Page `/kitchen-sink/`, selector `h4.wp-block-heading`.  
Screenshot: `shots/heading-h4.png` (before: `shots-before/heading-h4.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h4>` | display | block | same |
| root `<h4>` | font-family | "Times New Roman" | same |
| root `<h4>` | font-size | 16px | same |
| root `<h4>` | line-height | 17.6px | same |
| root `<h4>` | font-weight | 700 | same |
| root `<h4>` | color | rgb(0, 0, 0) | same |
| root `<h4>` | background | rgba(0, 0, 0, 0) | same |
| root `<h4>` | border | none | same |
| root `<h4>` | border-radius | 0px | same |
| root `<h4>` | padding | 0px | same |
| root `<h4>` | margin | 21.28px 0px 0px 0px | same |
| root `<h4>` | width | 650px | same |
| root `<h4>` | height | 17.5938px | same |
| root `<h4>` | text-decoration | none | same |
| root `<h4>` | box | 650x17.6 |  |
| root `<h4>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### heading-h5

Page `/kitchen-sink/`, selector `h5.wp-block-heading`.  
Screenshot: `shots/heading-h5.png` (before: `shots-before/heading-h5.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h5>` | display | block | same |
| root `<h5>` | font-family | "Times New Roman" | same |
| root `<h5>` | font-size | 13.28px | same |
| root `<h5>` | line-height | 19.92px | same |
| root `<h5>` | font-weight | 700 | same |
| root `<h5>` | color | rgb(0, 0, 0) | same |
| root `<h5>` | background | rgba(0, 0, 0, 0) | same |
| root `<h5>` | border | none | same |
| root `<h5>` | border-radius | 0px | same |
| root `<h5>` | padding | 0px | same |
| root `<h5>` | margin | 22.1776px 0px 22.1776px 0px | same |
| root `<h5>` | width | 650px | same |
| root `<h5>` | height | 19.9219px | same |
| root `<h5>` | text-decoration | none | same |
| root `<h5>` | box | 650x19.9 |  |
| root `<h5>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### heading-h6

Page `/kitchen-sink/`, selector `h6.wp-block-heading`.  
Screenshot: `shots/heading-h6.png` (before: `shots-before/heading-h6.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h6>` | display | block | same |
| root `<h6>` | font-family | "Times New Roman" | same |
| root `<h6>` | font-size | 10.72px | same |
| root `<h6>` | line-height | 16.08px | same |
| root `<h6>` | font-weight | 700 | same |
| root `<h6>` | color | rgb(0, 0, 0) | same |
| root `<h6>` | background | rgba(0, 0, 0, 0) | same |
| root `<h6>` | border | none | same |
| root `<h6>` | border-radius | 0px | same |
| root `<h6>` | padding | 0px | same |
| root `<h6>` | margin | 24.9776px 0px 24.9776px 0px | same |
| root `<h6>` | width | 650px | same |
| root `<h6>` | height | 16.0781px | same |
| root `<h6>` | text-decoration | none | same |
| root `<h6>` | box | 650x16.1 |  |
| root `<h6>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x15 |  |

#### paragraph-inline

Page `/kitchen-sink/`, selector `p:has(code)`.  
Screenshot: `shots/paragraph-inline.png` (before: `shots-before/paragraph-inline.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<p>` | display | block | same |
| root `<p>` | font-family | "Times New Roman" | same |
| root `<p>` | font-size | 16px | same |
| root `<p>` | line-height | 24px | same |
| root `<p>` | font-weight | 400 | same |
| root `<p>` | color | rgb(0, 0, 0) | same |
| root `<p>` | background | rgba(0, 0, 0, 0) | same |
| root `<p>` | border | none | same |
| root `<p>` | border-radius | 0px | same |
| root `<p>` | padding | 0px | same |
| root `<p>` | margin | 16px 0px 0px 0px | same |
| root `<p>` | width | 650px | same |
| root `<p>` | height | 54.5px | same |
| root `<p>` | text-decoration | none | same |
| root `<p>` | box | 650x54.5 |  |
| root `<p>` | renderedFont | Liberation Serif (LiberationSerif) x126, Liberation Serif (LiberationSerif-Bold) x4, DejaVu Sans Mono (DejaVuSansMono) x11, Liberation Serif (LiberationSerif-Italic) x6 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 36x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x6 |  |
| code `<code>` | display | inline | same |
| code `<code>` | font-family | monospace | same |
| code `<code>` | font-size | 13px | same |
| code `<code>` | line-height | 19.5px | same |
| code `<code>` | font-weight | 400 | same |
| code `<code>` | color | rgb(0, 0, 0) | same |
| code `<code>` | background | rgba(0, 0, 0, 0) | same |
| code `<code>` | border | none | same |
| code `<code>` | border-radius | 0px | same |
| code `<code>` | padding | 0px | same |
| code `<code>` | margin | 0px | same |
| code `<code>` | text-decoration | none | same |
| code `<code>` | box | 86.1x15 |  |
| code `<code>` | renderedFont | DejaVu Sans Mono (DejaVuSansMono) x11 |  |
| strong `<strong>` | display | inline | same |
| strong `<strong>` | font-family | "Times New Roman" | same |
| strong `<strong>` | font-size | 16px | same |
| strong `<strong>` | line-height | 24px | same |
| strong `<strong>` | font-weight | 700 | same |
| strong `<strong>` | color | rgb(0, 0, 0) | same |
| strong `<strong>` | background | rgba(0, 0, 0, 0) | same |
| strong `<strong>` | border | none | same |
| strong `<strong>` | border-radius | 0px | same |
| strong `<strong>` | padding | 0px | same |
| strong `<strong>` | margin | 0px | same |
| strong `<strong>` | text-decoration | none | same |
| strong `<strong>` | box | 32x17 |  |
| strong `<strong>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x4 |  |
| sub `<sub>` | display | inline | same |
| sub `<sub>` | font-family | "Times New Roman" | same |
| sub `<sub>` | font-size | 13.3333px | same |
| sub `<sub>` | line-height | 20px | same |
| sub `<sub>` | font-weight | 400 | same |
| sub `<sub>` | color | rgb(0, 0, 0) | same |
| sub `<sub>` | background | rgba(0, 0, 0, 0) | same |
| sub `<sub>` | border | none | same |
| sub `<sub>` | border-radius | 0px | same |
| sub `<sub>` | padding | 0px | same |
| sub `<sub>` | margin | 0px | same |
| sub `<sub>` | text-decoration | none | same |
| sub `<sub>` | vertical-align | sub | same |
| sub `<sub>` | box | 6.7x15 |  |
| sub `<sub>` | renderedFont | Liberation Serif (LiberationSerif) x1 |  |

#### list-ul

Page `/kitchen-sink/`, selector `ul.wp-block-list`.  
Screenshot: `shots/list-ul.png` (before: `shots-before/list-ul.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | same |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 120px | same |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | box | 650x120 |  |
| root `<ul>` | renderedFont | Liberation Serif (LiberationSerif) x28 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | same |
| li `<li>` | height | 24px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | same |
| li `<li>` | box | 610x24 |  |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x15 |  |
| nested `<ul>` | display | block | same |
| nested `<ul>` | font-family | "Times New Roman" | same |
| nested `<ul>` | font-size | 16px | same |
| nested `<ul>` | line-height | 24px | same |
| nested `<ul>` | font-weight | 400 | same |
| nested `<ul>` | color | rgb(0, 0, 0) | same |
| nested `<ul>` | background | rgba(0, 0, 0, 0) | same |
| nested `<ul>` | border | none | same |
| nested `<ul>` | border-radius | 0px | same |
| nested `<ul>` | padding | 0px 0px 0px 40px | same |
| nested `<ul>` | margin | 0px | same |
| nested `<ul>` | width | 610px | same |
| nested `<ul>` | height | 48px | same |
| nested `<ul>` | text-decoration | none | same |
| nested `<ul>` | list-style | circle outside | same |
| nested `<ul>` | box | 610x48 |  |
| nested `<ul>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |

#### list-ol

Page `/kitchen-sink/`, selector `ol.wp-block-list`.  
Screenshot: `shots/list-ol.png` (before: `shots-before/list-ol.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ol>` | display | block | same |
| root `<ol>` | font-family | "Times New Roman" | same |
| root `<ol>` | font-size | 16px | same |
| root `<ol>` | line-height | 24px | same |
| root `<ol>` | font-weight | 400 | same |
| root `<ol>` | color | rgb(0, 0, 0) | same |
| root `<ol>` | background | rgba(0, 0, 0, 0) | same |
| root `<ol>` | border | none | same |
| root `<ol>` | border-radius | 0px | same |
| root `<ol>` | padding | 0px 0px 0px 40px | same |
| root `<ol>` | margin | 16px 0px 16px 0px | same |
| root `<ol>` | width | 650px | same |
| root `<ol>` | height | 72px | same |
| root `<ol>` | text-decoration | none | same |
| root `<ol>` | list-style | decimal outside | same |
| root `<ol>` | box | 650x72 |  |
| root `<ol>` | renderedFont | Liberation Serif (LiberationSerif) x35 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | same |
| li `<li>` | height | 24px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | decimal outside | same |
| li `<li>` | box | 610x24 |  |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x14 |  |

### Buttons

#### buttons

Page `/kitchen-sink/`, selector `.wp-block-buttons`.  
Screenshot: `shots/buttons.png` (before: `shots-before/buttons.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | flex | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | gap | 8px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | **49.3438px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | flex-direction | row | same |
| root `<div>` | align-items | center | same |
| root `<div>` | justify-content | normal | same |
| root `<div>` | flex-wrap | wrap | same |
| root `<div>` | box | 650x24 | 650x49.3 |

#### button-fill

Page `/kitchen-sink/`, selector `.wp-block-button:not(.is-style-outline)`.  
Screenshot: `shots/button-fill.png` (before: `shots-before/button-fill.png`)  

> The Button is now a plain link inside a block div: browser link blue (#0000EE), underlined, no padding/background/radius, inline. Before: dark pill (#32373C bg, white text, 9999px radius, 0.667em/1.333em padding). Kit "Button" component = an underlined blue text link; the Fill/Outline variants are removed from the kit.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 67.125px | **113.75px** |
| root `<div>` | height | 24px | **49.3438px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 67.1x24 | 113.8x49.3 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x11 |  |
| link `<a>` | display | inline | **inline-block** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | **rgb(50, 55, 60)** |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | **9999px** |
| link `<a>` | padding | 0px | **12.672px 23.328px 12.672px 23.328px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 100% | **113.75px** |
| link `<a>` | height | 100% | **49.3438px** |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | text-align | — | **center** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 67.1x17 | 113.8x49.3 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x11 |  |

#### button-outline-legacy-class

Page `/kitchen-sink/`, selector `.wp-block-button.is-style-outline`.  
Screenshot: `shots/button-outline-legacy-class.png` (before: `shots-before/button-outline-legacy-class.png`)  
Extra: `shots/button-outline-legacy-class-link.png`, `shots/button-fill-link.png`  

> Only for content that still carries `is-style-outline` (the style was removed from the editor). Core's button/style.css still draws a 2px solid currentColor border and 0.667em/1.333em padding; the global-styles outline values are blanked. Text inherits #000 (not link blue) because core sets color: currentColor. Do NOT ship as a kit variant; at most a "legacy content" note. Extra shot of just the link: shots/button-outline-legacy-class-link.png.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 139.516px | **139.422px** |
| root `<div>` | height | 24px | **49.3438px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 139.5x24 | 139.4x49.3 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x14 |  |
| link `<a>` | display | inline | **inline-block** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border-width | 2px | same |
| link `<a>` | border-style | solid | same |
| link `<a>` | border-color | rgb(0, 0, 0) | same |
| link `<a>` | border-radius | 0px | **9999px** |
| link `<a>` | padding | 10.672px 21.328px 10.672px 21.328px | **10.672px 21.28px 10.672px 21.28px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 100% | **139.422px** |
| link `<a>` | height | 100% | **49.3438px** |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| link `<a>` | text-align | — | **center** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 139.5x42.3 | 139.4x49.3 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x14 |  |

#### button-fill-legacy-class

Page `/figspec-extra/`, selector `.wp-block-button.is-style-fill`.  
Screenshot: `shots/button-fill-legacy-class.png` (before: `shots-before/button-fill-legacy-class.png`)  

> Legacy `is-style-fill` class renders exactly like the plain Button.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 57.3438px | **103.969px** |
| root `<div>` | height | 24px | **49.3438px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 57.3x24 | 104x49.3 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |
| link `<a>` | display | inline | **inline-block** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | **rgb(50, 55, 60)** |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | **9999px** |
| link `<a>` | padding | 0px | **12.672px 23.328px 12.672px 23.328px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 100% | **103.969px** |
| link `<a>` | height | 100% | **49.3438px** |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | text-align | — | **center** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 57.3x17 | 104x49.3 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |

### Cover

#### cover

Page `/kitchen-sink/`, selector `.wp-block-cover`.  
Screenshot: `shots/cover.png` (before: `shots-before/cover.png`)  

> Cover is now plain markup: image in normal flow (full content width, aspect kept), overlay span is an empty inline element (invisible, 0x0), content BELOW the image in normal black text (h3 centred only because the heading has text-align centre). min-height 240px (from block attribute inline style) still applies. Before: flex box, content centred over the image, 50% black overlay, white text, 1em padding.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | **flex** |
| root `<div>` | position | — | **relative** |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | **16px** |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 472.625px | **240px** |
| root `<div>` | min-height | 240px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | flex-direction | — | **row** |
| root `<div>` | align-items | — | **center** |
| root `<div>` | justify-content | — | **center** |
| root `<div>` | flex-wrap | — | **nowrap** |
| root `<div>` | box | 650x472.6 | 650x240 |
| overlay `<span>` | display | inline | **block** |
| overlay `<span>` | position | — | **absolute** |
| overlay `<span>` | font-family | "Times New Roman" | same |
| overlay `<span>` | font-size | 16px | same |
| overlay `<span>` | line-height | 24px | same |
| overlay `<span>` | font-weight | 400 | same |
| overlay `<span>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| overlay `<span>` | background | rgba(0, 0, 0, 0) | **rgb(0, 0, 0)** |
| overlay `<span>` | opacity | — | **0.5** |
| overlay `<span>` | border | none | same |
| overlay `<span>` | border-radius | 0px | same |
| overlay `<span>` | padding | 0px | same |
| overlay `<span>` | margin | 0px | same |
| overlay `<span>` | text-decoration | none | same |
| overlay `<span>` | box | 0x0 | 650x240 |
| image `<img>` | display | block | same |
| image `<img>` | position | — | **absolute** |
| image `<img>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| image `<img>` | background | rgba(0, 0, 0, 0) | same |
| image `<img>` | border | none | same |
| image `<img>` | border-radius | 0px | same |
| image `<img>` | padding | 0px | same |
| image `<img>` | margin | 0px | same |
| image `<img>` | width | 649.984px | **650px** |
| image `<img>` | height | 433.328px | **240px** |
| image `<img>` | max-width | 100% | **—** |
| image `<img>` | object-fit | — | **cover** |
| image `<img>` | box | 650x433.3 | 650x240 |
| inner `<div>` | display | block | same |
| inner `<div>` | position | — | **relative** |
| inner `<div>` | font-family | "Times New Roman" | same |
| inner `<div>` | font-size | 16px | same |
| inner `<div>` | line-height | 24px | same |
| inner `<div>` | font-weight | 400 | same |
| inner `<div>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| inner `<div>` | background | rgba(0, 0, 0, 0) | same |
| inner `<div>` | border | none | same |
| inner `<div>` | border-radius | 0px | same |
| inner `<div>` | padding | 0px | same |
| inner `<div>` | margin | 0px | same |
| inner `<div>` | width | 650px | **618px** |
| inner `<div>` | height | 20.5781px | **39.2969px** |
| inner `<div>` | text-decoration | none | same |
| inner `<div>` | box | 650x20.6 | 618x39.3 |
| inner `<div>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x11 |  |
| heading `<h3>` | display | block | same |
| heading `<h3>` | font-family | "Times New Roman" | same |
| heading `<h3>` | font-size | 18.72px | same |
| heading `<h3>` | line-height | 20.592px | same |
| heading `<h3>` | font-weight | 700 | same |
| heading `<h3>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| heading `<h3>` | background | rgba(0, 0, 0, 0) | same |
| heading `<h3>` | border | none | same |
| heading `<h3>` | border-radius | 0px | same |
| heading `<h3>` | padding | 0px | same |
| heading `<h3>` | margin | 18.72px 0px 0px 0px | same |
| heading `<h3>` | width | 650px | **618px** |
| heading `<h3>` | height | 20.5781px | same |
| heading `<h3>` | text-decoration | none | same |
| heading `<h3>` | text-align | center | same |
| heading `<h3>` | box | 650x20.6 | 618x20.6 |
| heading `<h3>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x11 |  |

#### cover-overlay-colour

Page `/neutrality-scratch/`, selector `.wp-block-cover.is-light`.  
Screenshot: `shots/cover-overlay-colour.png` (before: `shots-before/cover-overlay-colour.png`)  

> Overlay colour (#336699, 80%) is chosen in the editor but the overlay span is inline and empty, so nothing shows: just the paragraph at top, min-height 300px of empty space below.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | **flex** |
| root `<div>` | position | — | **relative** |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | **16px** |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 300px | same |
| root `<div>` | min-height | 300px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | flex-direction | — | **row** |
| root `<div>` | align-items | — | **flow-start** |
| root `<div>` | justify-content | — | **flow-start** |
| root `<div>` | flex-wrap | — | **nowrap** |
| root `<div>` | box | 650x300 |  |
| overlay `<span>` | display | inline | **block** |
| overlay `<span>` | position | — | **absolute** |
| overlay `<span>` | font-family | "Times New Roman" | same |
| overlay `<span>` | font-size | 16px | same |
| overlay `<span>` | line-height | 24px | same |
| overlay `<span>` | font-weight | 400 | same |
| overlay `<span>` | color | rgb(0, 0, 0) | same |
| overlay `<span>` | background | rgb(51, 102, 153) | same |
| overlay `<span>` | opacity | 0.8 | same |
| overlay `<span>` | border | none | same |
| overlay `<span>` | border-radius | 0px | same |
| overlay `<span>` | padding | 0px | same |
| overlay `<span>` | margin | 0px | same |
| overlay `<span>` | text-decoration | none | same |
| overlay `<span>` | box | 0x0 | 650x300 |
| inner `<div>` | display | block | same |
| inner `<div>` | position | — | **relative** |
| inner `<div>` | font-family | "Times New Roman" | same |
| inner `<div>` | font-size | 16px | same |
| inner `<div>` | line-height | 24px | same |
| inner `<div>` | font-weight | 400 | same |
| inner `<div>` | color | rgb(0, 0, 0) | same |
| inner `<div>` | background | rgba(0, 0, 0, 0) | same |
| inner `<div>` | border | none | same |
| inner `<div>` | border-radius | 0px | same |
| inner `<div>` | padding | 0px | same |
| inner `<div>` | margin | 0px | same |
| inner `<div>` | width | 650px | **541.328px** |
| inner `<div>` | height | 24px | **40px** |
| inner `<div>` | text-decoration | none | same |
| inner `<div>` | box | 650x24 | 541.3x40 |
| inner `<div>` | renderedFont | Liberation Serif (LiberationSerif) x82 |  |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | same |
| p `<p>` | line-height | 24px | same |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | same |
| p `<p>` | width | 650px | **541.328px** |
| p `<p>` | height | 24px | same |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 650x24 | 541.3x24 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x82 |  |

### Quote and Pullquote

#### pullquote

Page `/kitchen-sink/`, selector `.wp-block-pullquote`.  
Screenshot: `shots/pullquote.png` (before: `shots-before/pullquote.png`)  

> Pullquote = browser figure + blockquote nesting: both indent 40px each side (figure margin 16px 40px 0; blockquote 16px 40px 0), 16px/24px left-aligned text, cite italic inline. Before: 24px/38.4px centred, 4px top/bottom borders, 6em padding, cite uppercase.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | **24px** |
| root `<figure>` | line-height | 24px | **38.4px** |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | **—** |
| root `<figure>` | border-width | — | **4px 0px 4px 0px** |
| root `<figure>` | border-style | — | **solid none solid none** |
| root `<figure>` | border-color | — | **rgb(0, 0, 0)** |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | **96px 0px 96px 0px** |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 42px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 72px | **307.969px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | text-align | — | **center** |
| root `<figure>` | box | 570x72 | 650x308 |
| blockquote `<blockquote>` | display | block | same |
| blockquote `<blockquote>` | font-family | "Times New Roman" | same |
| blockquote `<blockquote>` | font-size | 16px | **24px** |
| blockquote `<blockquote>` | line-height | 24px | **38.4px** |
| blockquote `<blockquote>` | font-weight | 400 | same |
| blockquote `<blockquote>` | color | rgb(0, 0, 0) | same |
| blockquote `<blockquote>` | background | rgba(0, 0, 0, 0) | same |
| blockquote `<blockquote>` | border | none | same |
| blockquote `<blockquote>` | border-radius | 0px | same |
| blockquote `<blockquote>` | padding | 0px | same |
| blockquote `<blockquote>` | margin | 16px 40px 0px 40px | **0px** |
| blockquote `<blockquote>` | width | 490px | **650px** |
| blockquote `<blockquote>` | height | 72px | **107.969px** |
| blockquote `<blockquote>` | text-decoration | none | same |
| blockquote `<blockquote>` | text-align | — | **center** |
| blockquote `<blockquote>` | box | 490x72 | 650x108 |
| blockquote `<blockquote>` | renderedFont | Liberation Serif (LiberationSerif) x96, Liberation Serif (LiberationSerif-Italic) x18 | Liberation Serif (LiberationSerif) x114 |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | **24px** |
| p `<p>` | line-height | 24px | **38.4px** |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | **0px** |
| p `<p>` | width | 490px | **650px** |
| p `<p>` | height | 48px | **76.7812px** |
| p `<p>` | text-decoration | none | same |
| p `<p>` | text-align | — | **center** |
| p `<p>` | box | 490x48 | 650x76.8 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x96 |  |
| cite `<cite>` | display | inline | **block** |
| cite `<cite>` | position | — | **relative** |
| cite `<cite>` | font-family | "Times New Roman" | same |
| cite `<cite>` | font-size | 16px | **19.5px** |
| cite `<cite>` | line-height | 24px | **31.2px** |
| cite `<cite>` | font-weight | 400 | same |
| cite `<cite>` | font-style | italic | **—** |
| cite `<cite>` | color | rgb(0, 0, 0) | same |
| cite `<cite>` | background | rgba(0, 0, 0, 0) | same |
| cite `<cite>` | border | none | same |
| cite `<cite>` | border-radius | 0px | same |
| cite `<cite>` | padding | 0px | same |
| cite `<cite>` | margin | 0px | same |
| cite `<cite>` | text-decoration | none | same |
| cite `<cite>` | text-align | — | **center** |
| cite `<cite>` | text-transform | — | **uppercase** |
| cite `<cite>` | box | 115.1x17 | 650x31.2 |
| cite `<cite>` | renderedFont | Liberation Serif (LiberationSerif-Italic) x18 | Liberation Serif (LiberationSerif) x18 |

#### pullquote-align-left

Page `/figspec-extra/`, selector `.wp-block-pullquote`.  
Screenshot: `shots/pullquote-align-left.png` (before: `shots-before/pullquote-align-left.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | **24px** |
| root `<figure>` | line-height | 24px | **38.4px** |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | **—** |
| root `<figure>` | border-width | — | **4px 0px 4px 0px** |
| root `<figure>` | border-style | — | **solid none solid none** |
| root `<figure>` | border-color | — | **rgb(0, 0, 0)** |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | **96px 0px 96px 0px** |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 42px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 49px | **269.578px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | box | 570x49 | 650x269.6 |
| blockquote `<blockquote>` | display | block | same |
| blockquote `<blockquote>` | font-family | "Times New Roman" | same |
| blockquote `<blockquote>` | font-size | 16px | **24px** |
| blockquote `<blockquote>` | line-height | 24px | **38.4px** |
| blockquote `<blockquote>` | font-weight | 400 | same |
| blockquote `<blockquote>` | color | rgb(0, 0, 0) | same |
| blockquote `<blockquote>` | background | rgba(0, 0, 0, 0) | same |
| blockquote `<blockquote>` | border | none | same |
| blockquote `<blockquote>` | border-radius | 0px | same |
| blockquote `<blockquote>` | padding | 0px | same |
| blockquote `<blockquote>` | margin | 16px 40px 0px 40px | **0px** |
| blockquote `<blockquote>` | width | 490px | **650px** |
| blockquote `<blockquote>` | height | 49px | **69.5781px** |
| blockquote `<blockquote>` | text-decoration | none | same |
| blockquote `<blockquote>` | box | 490x49 | 650x69.6 |
| blockquote `<blockquote>` | renderedFont | Liberation Serif (LiberationSerif) x23, Liberation Serif (LiberationSerif-Italic) x4 | Liberation Serif (LiberationSerif) x27 |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | **24px** |
| p `<p>` | line-height | 24px | **38.4px** |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | **0px** |
| p `<p>` | width | 490px | **650px** |
| p `<p>` | height | 24px | **38.3906px** |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 490x24 | 650x38.4 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x23 |  |
| cite `<cite>` | display | inline | **block** |
| cite `<cite>` | position | — | **relative** |
| cite `<cite>` | font-family | "Times New Roman" | same |
| cite `<cite>` | font-size | 16px | **19.5px** |
| cite `<cite>` | line-height | 24px | **31.2px** |
| cite `<cite>` | font-weight | 400 | same |
| cite `<cite>` | font-style | italic | **—** |
| cite `<cite>` | color | rgb(0, 0, 0) | same |
| cite `<cite>` | background | rgba(0, 0, 0, 0) | same |
| cite `<cite>` | border | none | same |
| cite `<cite>` | border-radius | 0px | same |
| cite `<cite>` | padding | 0px | same |
| cite `<cite>` | margin | 0px | same |
| cite `<cite>` | text-decoration | none | same |
| cite `<cite>` | text-transform | — | **uppercase** |
| cite `<cite>` | box | 26.7x17 | 650x31.2 |
| cite `<cite>` | renderedFont | Liberation Serif (LiberationSerif-Italic) x4 | Liberation Serif (LiberationSerif) x4 |

#### quote

Page `/kitchen-sink/`, selector `.wp-block-quote`.  
Screenshot: `shots/quote.png` (before: `shots-before/quote.png`)  

> Quote = browser blockquote: margin 16px 40px 0 40px, no border, no padding; cite italic inline (UA). Before: 4px left border, 1em left padding, cite 13px block.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<blockquote>` | display | block | same |
| root `<blockquote>` | font-family | "Times New Roman" | same |
| root `<blockquote>` | font-size | 16px | same |
| root `<blockquote>` | line-height | 24px | same |
| root `<blockquote>` | font-weight | 400 | same |
| root `<blockquote>` | color | rgb(0, 0, 0) | same |
| root `<blockquote>` | background | rgba(0, 0, 0, 0) | same |
| root `<blockquote>` | border | none | **—** |
| root `<blockquote>` | border-width | — | **0px 0px 0px 4px** |
| root `<blockquote>` | border-style | — | **none none none solid** |
| root `<blockquote>` | border-color | — | **rgb(0, 0, 0)** |
| root `<blockquote>` | border-radius | 0px | same |
| root `<blockquote>` | padding | 0px | **0px 0px 0px 16px** |
| root `<blockquote>` | margin | 16px 40px 0px 40px | **0px 0px 28px 0px** |
| root `<blockquote>` | width | 570px | **650px** |
| root `<blockquote>` | height | 72px | **67.5px** |
| root `<blockquote>` | text-decoration | none | same |
| root `<blockquote>` | box | 570x72 | 650x67.5 |
| root `<blockquote>` | renderedFont | Liberation Serif (LiberationSerif) x97, Liberation Serif (LiberationSerif-Italic) x14 | Liberation Serif (LiberationSerif) x111 |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | same |
| p `<p>` | line-height | 24px | same |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | same |
| p `<p>` | width | 570px | **630px** |
| p `<p>` | height | 48px | same |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 570x48 | 630x48 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x97 |  |
| cite `<cite>` | display | inline | **block** |
| cite `<cite>` | position | — | **relative** |
| cite `<cite>` | font-family | "Times New Roman" | same |
| cite `<cite>` | font-size | 16px | **13px** |
| cite `<cite>` | line-height | 24px | **19.5px** |
| cite `<cite>` | font-weight | 400 | same |
| cite `<cite>` | font-style | italic | **—** |
| cite `<cite>` | color | rgb(0, 0, 0) | same |
| cite `<cite>` | background | rgba(0, 0, 0, 0) | same |
| cite `<cite>` | border | none | same |
| cite `<cite>` | border-radius | 0px | same |
| cite `<cite>` | padding | 0px | same |
| cite `<cite>` | margin | 0px | same |
| cite `<cite>` | text-decoration | none | same |
| cite `<cite>` | box | 92x17 | 630x19.5 |
| cite `<cite>` | renderedFont | Liberation Serif (LiberationSerif-Italic) x14 | Liberation Serif (LiberationSerif) x14 |

#### quote-plain-legacy-class

Page `/figspec-extra/`, selector `.wp-block-quote.is-style-plain`.  
Screenshot: `shots/quote-plain-legacy-class.png` (before: `shots-before/quote-plain-legacy-class.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<blockquote>` | display | block | same |
| root `<blockquote>` | font-family | "Times New Roman" | same |
| root `<blockquote>` | font-size | 16px | same |
| root `<blockquote>` | line-height | 24px | same |
| root `<blockquote>` | font-weight | 400 | same |
| root `<blockquote>` | color | rgb(0, 0, 0) | same |
| root `<blockquote>` | background | rgba(0, 0, 0, 0) | same |
| root `<blockquote>` | border | none | same |
| root `<blockquote>` | border-radius | 0px | same |
| root `<blockquote>` | padding | 0px | **0px 0px 0px 16px** |
| root `<blockquote>` | margin | 16px 40px 0px 40px | **0px 0px 28px 0px** |
| root `<blockquote>` | width | 570px | **650px** |
| root `<blockquote>` | height | 49px | **43.5px** |
| root `<blockquote>` | text-decoration | none | same |
| root `<blockquote>` | box | 570x49 | 650x43.5 |
| root `<blockquote>` | renderedFont | Liberation Serif (LiberationSerif) x17, Liberation Serif (LiberationSerif-Italic) x10 | Liberation Serif (LiberationSerif) x27 |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | same |
| p `<p>` | line-height | 24px | same |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | same |
| p `<p>` | width | 570px | **634px** |
| p `<p>` | height | 24px | same |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 570x24 | 634x24 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x17 |  |
| cite `<cite>` | display | inline | **block** |
| cite `<cite>` | position | — | **relative** |
| cite `<cite>` | font-family | "Times New Roman" | same |
| cite `<cite>` | font-size | 16px | **13px** |
| cite `<cite>` | line-height | 24px | **19.5px** |
| cite `<cite>` | font-weight | 400 | same |
| cite `<cite>` | font-style | italic | **—** |
| cite `<cite>` | color | rgb(0, 0, 0) | same |
| cite `<cite>` | background | rgba(0, 0, 0, 0) | same |
| cite `<cite>` | border | none | same |
| cite `<cite>` | border-radius | 0px | same |
| cite `<cite>` | padding | 0px | same |
| cite `<cite>` | margin | 0px | same |
| cite `<cite>` | text-decoration | none | same |
| cite `<cite>` | box | 61.8x17 | 634x19.5 |
| cite `<cite>` | renderedFont | Liberation Serif (LiberationSerif-Italic) x10 | Liberation Serif (LiberationSerif) x10 |

### Site logo / title / tagline

#### site-logo

Page `/figspec-extra/`, selector `.wp-block-site-logo:not(.is-style-rounded)`.  
Screenshot: `shots/site-logo.png` (before: `shots-before/site-logo.png`)  

> Image only, 120px (block width attribute), no radius. Link wrapper is inline-block, line-height 0.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 0px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 120px | same |
| root `<div>` | height | 120px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 120x120 |  |
| link `<a>` | display | inline-block | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 0px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 120px | same |
| link `<a>` | height | 120px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 120x120 |  |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 238) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 0px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 120px | same |
| img `<img>` | height | 120px | same |
| img `<img>` | max-width | 100% | same |
| img `<img>` | cursor | pointer | same |
| img `<img>` | box | 120x120 |  |

#### site-logo-rounded-legacy-class

Page `/figspec-extra/`, selector `.wp-block-site-logo.is-style-rounded`.  
Screenshot: `shots/site-logo-rounded-legacy-class.png` (before: `shots-before/site-logo-rounded-legacy-class.png`)  

> Legacy `is-style-rounded` content keeps a 9999px radius from core site-logo/style.css (the theme.json variation is blanked but core CSS still applies). Style removed from the editor; not a kit variant.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 0px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 9999px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 120px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x120 |  |
| link `<a>` | display | inline-block | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 0px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 9999px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 120px | same |
| link `<a>` | height | 120px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 120x120 |  |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 238) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 9999px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 120px | same |
| img `<img>` | height | 120px | same |
| img `<img>` | max-width | 100% | same |
| img `<img>` | cursor | pointer | same |
| img `<img>` | box | 120x120 |  |

#### site-title

Page `/neutrality-scratch/`, selector `main .wp-block-site-title`.  
Screenshot: `shots/site-title.png` (before: `shots-before/site-title.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h1>` | display | block | same |
| root `<h1>` | font-family | "Times New Roman" | same |
| root `<h1>` | font-size | 32px | same |
| root `<h1>` | line-height | 35.2px | same |
| root `<h1>` | font-weight | 700 | same |
| root `<h1>` | color | rgb(0, 0, 0) | same |
| root `<h1>` | background | rgba(0, 0, 0, 0) | same |
| root `<h1>` | border | none | same |
| root `<h1>` | border-radius | 0px | same |
| root `<h1>` | padding | 0px | same |
| root `<h1>` | margin | 21.44px 0px 0px 0px | same |
| root `<h1>` | width | 650px | same |
| root `<h1>` | height | 35.1875px | same |
| root `<h1>` | text-decoration | none | same |
| root `<h1>` | box | 650x35.2 |  |
| root `<h1>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x12 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 32px | same |
| link `<a>` | line-height | 35.2px | same |
| link `<a>` | font-weight | 700 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 179.8x36 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x12 |  |

#### site-tagline

Page `/neutrality-scratch/`, selector `main .wp-block-site-tagline`.  
Screenshot: `shots/site-tagline.png` (before: `shots-before/site-tagline.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<p>` | display | block | same |
| root `<p>` | font-family | "Times New Roman" | same |
| root `<p>` | font-size | 16px | same |
| root `<p>` | line-height | 24px | same |
| root `<p>` | font-weight | 400 | same |
| root `<p>` | color | rgb(0, 0, 0) | same |
| root `<p>` | background | rgba(0, 0, 0, 0) | same |
| root `<p>` | border | none | same |
| root `<p>` | border-radius | 0px | same |
| root `<p>` | padding | 0px | same |
| root `<p>` | margin | 16px 0px 0px 0px | same |
| root `<p>` | width | 650px | same |
| root `<p>` | height | 24px | same |
| root `<p>` | text-decoration | none | same |
| root `<p>` | box | 650x24 |  |
| root `<p>` | renderedFont | Liberation Serif (LiberationSerif) x23 |  |

### Navigation

#### navigation

Page `/kitchen-sink/`, selector `header .wp-block-navigation`.  
Screenshot: `shots/navigation.png` (before: `shots-before/navigation.png`)  

> Top-level links: browser link blue + underline (were black, no underline). Flex row, gap 8px (0.5em core fallback gap). Submenu chevron icon remains (9.6px SVG, black stroke) after each parent item.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<nav>` | display | flex | same |
| root `<nav>` | position | relative | same |
| root `<nav>` | font-family | "Times New Roman" | same |
| root `<nav>` | font-size | 16px | same |
| root `<nav>` | line-height | 24px | same |
| root `<nav>` | font-weight | 400 | same |
| root `<nav>` | color | rgb(0, 0, 0) | same |
| root `<nav>` | background | rgba(0, 0, 0, 0) | same |
| root `<nav>` | border | none | same |
| root `<nav>` | border-radius | 0px | same |
| root `<nav>` | padding | 0px | same |
| root `<nav>` | margin | 0px | same |
| root `<nav>` | gap | 8px | same |
| root `<nav>` | width | 215.625px | same |
| root `<nav>` | height | 24px | same |
| root `<nav>` | text-decoration | none | same |
| root `<nav>` | flex-direction | row | same |
| root `<nav>` | align-items | center | same |
| root `<nav>` | justify-content | normal | same |
| root `<nav>` | flex-wrap | wrap | same |
| root `<nav>` | box | 215.6x24 |  |
| list `<ul>` | display | flex | same |
| list `<ul>` | position | relative | same |
| list `<ul>` | font-family | "Times New Roman" | same |
| list `<ul>` | font-size | 16px | same |
| list `<ul>` | line-height | 24px | same |
| list `<ul>` | font-weight | 400 | same |
| list `<ul>` | color | rgb(0, 0, 0) | same |
| list `<ul>` | background | rgba(0, 0, 0, 0) | same |
| list `<ul>` | border | none | same |
| list `<ul>` | border-radius | 0px | same |
| list `<ul>` | padding | 0px | same |
| list `<ul>` | margin | 0px | same |
| list `<ul>` | gap | 8px | same |
| list `<ul>` | width | 215.625px | same |
| list `<ul>` | height | 24px | same |
| list `<ul>` | text-decoration | none | same |
| list `<ul>` | list-style | none outside | same |
| list `<ul>` | flex-direction | row | same |
| list `<ul>` | align-items | center | same |
| list `<ul>` | justify-content | flow-start | same |
| list `<ul>` | flex-wrap | wrap | same |
| list `<ul>` | box | 215.6x24 |  |
| item `<li>` | display | flex | same |
| item `<li>` | position | relative | same |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | same |
| item `<li>` | line-height | 24px | same |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | same |
| item `<li>` | background | rgba(0, 0, 0, 0) | same |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | same |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 39.1094px | same |
| item `<li>` | height | 24px | same |
| item `<li>` | text-decoration | none | same |
| item `<li>` | flex-direction | row | same |
| item `<li>` | align-items | center | same |
| item `<li>` | justify-content | normal | same |
| item `<li>` | flex-wrap | nowrap | same |
| item `<li>` | box | 39.1x24 |  |
| link `<a>` | display | block | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(0, 0, 0)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 39.1094px | same |
| link `<a>` | height | 24px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 39.1x24 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |
| submenuToggle `<button>` | display | block | same |
| submenuToggle `<button>` | font-family | "Times New Roman" | same |
| submenuToggle `<button>` | font-size | 16px | same |
| submenuToggle `<button>` | line-height | 0px | same |
| submenuToggle `<button>` | font-weight | 400 | same |
| submenuToggle `<button>` | color | rgb(0, 0, 0) | same |
| submenuToggle `<button>` | background | rgba(0, 0, 0, 0) | same |
| submenuToggle `<button>` | border | none | same |
| submenuToggle `<button>` | border-radius | 0px | same |
| submenuToggle `<button>` | padding | 0px | same |
| submenuToggle `<button>` | margin | 0px 0px 0px 4px | same |
| submenuToggle `<button>` | width | 9.59375px | same |
| submenuToggle `<button>` | height | 9.59375px | same |
| submenuToggle `<button>` | text-decoration | none | same |
| submenuToggle `<button>` | text-align | center | same |
| submenuToggle `<button>` | cursor | pointer | same |
| submenuToggle `<button>` | box | 9.6x9.6 |  |
| submenuToggleSvg `<svg>` | display | inline-block | same |
| submenuToggleSvg `<svg>` | color | rgb(0, 0, 0) | same |
| submenuToggleSvg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| submenuToggleSvg `<svg>` | border | none | same |
| submenuToggleSvg `<svg>` | border-radius | 0px | same |
| submenuToggleSvg `<svg>` | padding | 0px | same |
| submenuToggleSvg `<svg>` | margin | 1.2px 0px 0px 0px | same |
| submenuToggleSvg `<svg>` | width | 9.59375px | same |
| submenuToggleSvg `<svg>` | height | 9.59375px | same |
| submenuToggleSvg `<svg>` | text-align | center | same |
| submenuToggleSvg `<svg>` | fill | none | same |
| submenuToggleSvg `<svg>` | cursor | pointer | same |
| submenuToggleSvg `<svg>` | box | 9.6x9.6 |  |

#### navigation-submenus-open

Page `/kitchen-sink/`, selector `header .wp-block-navigation`.  
Screenshot: `shots/navigation-submenus-open.png` (before: `shots-before/navigation-submenus-open.png`)  

> Open submenus: transparent background, no border, links blue underlined, no padding (were white bg, 1px rgba(0,0,0,.15) border, 8px 16px link padding, black). Submenus are absolutely positioned 200px-wide columns; the 2nd level opens to the right of the 1st with a right-chevron.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<nav>` | display | flex | same |
| root `<nav>` | position | relative | same |
| root `<nav>` | font-family | "Times New Roman" | same |
| root `<nav>` | font-size | 16px | same |
| root `<nav>` | line-height | 24px | same |
| root `<nav>` | font-weight | 400 | same |
| root `<nav>` | color | rgb(0, 0, 0) | same |
| root `<nav>` | background | rgba(0, 0, 0, 0) | same |
| root `<nav>` | border | none | same |
| root `<nav>` | border-radius | 0px | same |
| root `<nav>` | padding | 0px | same |
| root `<nav>` | margin | 0px | same |
| root `<nav>` | gap | 8px | same |
| root `<nav>` | width | 215.625px | same |
| root `<nav>` | height | 24px | same |
| root `<nav>` | text-decoration | none | same |
| root `<nav>` | flex-direction | row | same |
| root `<nav>` | align-items | center | same |
| root `<nav>` | justify-content | normal | same |
| root `<nav>` | flex-wrap | wrap | same |
| root `<nav>` | box | 215.6x24 |  |
| submenu1 `<ul>` | display | flex | same |
| submenu1 `<ul>` | position | absolute | same |
| submenu1 `<ul>` | font-family | "Times New Roman" | same |
| submenu1 `<ul>` | font-size | 16px | same |
| submenu1 `<ul>` | line-height | 24px | same |
| submenu1 `<ul>` | font-weight | 400 | same |
| submenu1 `<ul>` | color | rgb(0, 0, 0) | same |
| submenu1 `<ul>` | background | rgba(0, 0, 0, 0) | **rgb(255, 255, 255)** |
| submenu1 `<ul>` | border | none | **—** |
| submenu1 `<ul>` | border-width | — | **1px** |
| submenu1 `<ul>` | border-style | — | **solid** |
| submenu1 `<ul>` | border-color | — | **rgba(0, 0, 0, 0.15)** |
| submenu1 `<ul>` | border-radius | 0px | same |
| submenu1 `<ul>` | padding | 0px | same |
| submenu1 `<ul>` | margin | 0px | same |
| submenu1 `<ul>` | width | 200px | same |
| submenu1 `<ul>` | height | 48px | **82px** |
| submenu1 `<ul>` | text-decoration | none | same |
| submenu1 `<ul>` | list-style | none outside | same |
| submenu1 `<ul>` | flex-direction | column | same |
| submenu1 `<ul>` | align-items | normal | same |
| submenu1 `<ul>` | justify-content | normal | same |
| submenu1 `<ul>` | flex-wrap | nowrap | same |
| submenu1 `<ul>` | box | 200x48 | 200x82 |
| submenu1Link `<a>` | display | flex | same |
| submenu1Link `<a>` | font-family | "Times New Roman" | same |
| submenu1Link `<a>` | font-size | 16px | same |
| submenu1Link `<a>` | line-height | 24px | same |
| submenu1Link `<a>` | font-weight | 400 | same |
| submenu1Link `<a>` | color | rgb(0, 0, 238) | **rgb(0, 0, 0)** |
| submenu1Link `<a>` | background | rgba(0, 0, 0, 0) | same |
| submenu1Link `<a>` | border | none | same |
| submenu1Link `<a>` | border-radius | 0px | same |
| submenu1Link `<a>` | padding | 0px | **8px 16px 8px 16px** |
| submenu1Link `<a>` | margin | 0px | same |
| submenu1Link `<a>` | width | 200px | **198px** |
| submenu1Link `<a>` | height | 24px | **40px** |
| submenu1Link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| submenu1Link `<a>` | flex-direction | row | same |
| submenu1Link `<a>` | align-items | normal | same |
| submenu1Link `<a>` | justify-content | normal | same |
| submenu1Link `<a>` | flex-wrap | nowrap | same |
| submenu1Link `<a>` | cursor | pointer | same |
| submenu1Link `<a>` | box | 200x24 | 198x40 |
| submenu1Link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |
| submenu2 `<ul>` | display | flex | same |
| submenu2 `<ul>` | position | absolute | same |
| submenu2 `<ul>` | font-family | "Times New Roman" | same |
| submenu2 `<ul>` | font-size | 16px | same |
| submenu2 `<ul>` | line-height | 24px | same |
| submenu2 `<ul>` | font-weight | 400 | same |
| submenu2 `<ul>` | color | rgb(0, 0, 0) | same |
| submenu2 `<ul>` | background | rgba(0, 0, 0, 0) | **rgb(255, 255, 255)** |
| submenu2 `<ul>` | border | none | **—** |
| submenu2 `<ul>` | border-width | — | **1px** |
| submenu2 `<ul>` | border-style | — | **solid** |
| submenu2 `<ul>` | border-color | — | **rgba(0, 0, 0, 0.15)** |
| submenu2 `<ul>` | border-radius | 0px | same |
| submenu2 `<ul>` | padding | 0px | same |
| submenu2 `<ul>` | margin | 0px | same |
| submenu2 `<ul>` | width | 200px | same |
| submenu2 `<ul>` | height | 48px | **82px** |
| submenu2 `<ul>` | text-decoration | none | same |
| submenu2 `<ul>` | list-style | none outside | same |
| submenu2 `<ul>` | flex-direction | column | same |
| submenu2 `<ul>` | align-items | normal | same |
| submenu2 `<ul>` | justify-content | normal | same |
| submenu2 `<ul>` | flex-wrap | nowrap | same |
| submenu2 `<ul>` | box | 200x48 | 200x82 |
| submenu2Link `<a>` | display | flex | same |
| submenu2Link `<a>` | font-family | "Times New Roman" | same |
| submenu2Link `<a>` | font-size | 16px | same |
| submenu2Link `<a>` | line-height | 24px | same |
| submenu2Link `<a>` | font-weight | 400 | same |
| submenu2Link `<a>` | color | rgb(0, 0, 238) | **rgb(0, 0, 0)** |
| submenu2Link `<a>` | background | rgba(0, 0, 0, 0) | same |
| submenu2Link `<a>` | border | none | same |
| submenu2Link `<a>` | border-radius | 0px | same |
| submenu2Link `<a>` | padding | 0px | **8px 16px 8px 16px** |
| submenu2Link `<a>` | margin | 0px | same |
| submenu2Link `<a>` | width | 200px | **198px** |
| submenu2Link `<a>` | height | 24px | **40px** |
| submenu2Link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| submenu2Link `<a>` | flex-direction | row | same |
| submenu2Link `<a>` | align-items | normal | same |
| submenu2Link `<a>` | justify-content | normal | same |
| submenu2Link `<a>` | flex-wrap | nowrap | same |
| submenu2Link `<a>` | cursor | pointer | same |
| submenu2Link `<a>` | box | 200x24 | 198x40 |
| submenu2Link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x7 |  |

#### page-list

Page `/neutrality-scratch/`, selector `.wp-block-page-list`.  
Screenshot: `shots/page-list.png` (before: `shots-before/page-list.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | same |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 240px | same |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | box | 650x240 |  |
| item `<li>` | display | list-item | same |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | same |
| item `<li>` | line-height | 24px | same |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | same |
| item `<li>` | background | rgba(0, 0, 0, 0) | same |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | same |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 610px | same |
| item `<li>` | height | 24px | same |
| item `<li>` | text-decoration | none | same |
| item `<li>` | list-style | disc outside | same |
| item `<li>` | box | 610x24 |  |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x7 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 40x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |

### Search

#### search

Page `/kitchen-sink/`, selector `.wp-block-search`.  
Screenshot: `shots/search.png` (before: `shots-before/search.png`)  

> Label regular weight (was bold). Input: core keeps `appearance: none`, so the browser's literal 2px inset border (#767676 top/left dark, light bottom/right) shows; padding 1px 2px. Button: native Chromium button (light grey #EFEFEF, thin grey border, small radius, 1px 6px padding); computed values say 2px outset but Chromium paints its native control. No gap between input and button (core margin-left 0.625em reverted).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<form>` | display | block | same |
| root `<form>` | font-family | "Times New Roman" | same |
| root `<form>` | font-size | 16px | same |
| root `<form>` | line-height | 24px | same |
| root `<form>` | font-weight | 400 | same |
| root `<form>` | color | rgb(0, 0, 0) | same |
| root `<form>` | background | rgba(0, 0, 0, 0) | same |
| root `<form>` | border | none | same |
| root `<form>` | border-radius | 0px | same |
| root `<form>` | padding | 0px | same |
| root `<form>` | margin | 0px | same |
| root `<form>` | width | 650px | same |
| root `<form>` | height | 47.5938px | **73.3438px** |
| root `<form>` | text-decoration | none | same |
| root `<form>` | box | 650x47.6 | 650x73.3 |
| root `<form>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| label `<label>` | display | inline | same |
| label `<label>` | font-family | "Times New Roman" | same |
| label `<label>` | font-size | 16px | same |
| label `<label>` | line-height | 17.6px | same |
| label `<label>` | font-weight | 400 | **700** |
| label `<label>` | color | rgb(0, 0, 0) | same |
| label `<label>` | background | rgba(0, 0, 0, 0) | same |
| label `<label>` | border | none | same |
| label `<label>` | border-radius | 0px | same |
| label `<label>` | padding | 0px | same |
| label `<label>` | margin | 0px | same |
| label `<label>` | width | 100% | same |
| label `<label>` | text-decoration | none | same |
| label `<label>` | cursor | default | same |
| label `<label>` | box | 43.5x17 | 46.8x17 |
| label `<label>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| wrapper `<div>` | display | flex | same |
| wrapper `<div>` | font-family | "Times New Roman" | same |
| wrapper `<div>` | font-size | 16px | same |
| wrapper `<div>` | line-height | 24px | same |
| wrapper `<div>` | font-weight | 400 | same |
| wrapper `<div>` | color | rgb(0, 0, 0) | same |
| wrapper `<div>` | background | rgba(0, 0, 0, 0) | same |
| wrapper `<div>` | border | none | same |
| wrapper `<div>` | border-radius | 0px | same |
| wrapper `<div>` | padding | 0px | same |
| wrapper `<div>` | margin | 0px | same |
| wrapper `<div>` | width | 650px | same |
| wrapper `<div>` | height | 23.5938px | **49.3438px** |
| wrapper `<div>` | max-width | 100% | same |
| wrapper `<div>` | text-decoration | none | same |
| wrapper `<div>` | flex-direction | row | same |
| wrapper `<div>` | align-items | normal | same |
| wrapper `<div>` | justify-content | normal | same |
| wrapper `<div>` | flex-wrap | nowrap | same |
| wrapper `<div>` | box | 650x23.6 | 650x49.3 |
| wrapper `<div>` | renderedFont | Liberation Serif (LiberationSerif) x6 |  |
| input `<input>` | display | block | same |
| input `<input>` | font-family | "Times New Roman" | same |
| input `<input>` | font-size | 16px | same |
| input `<input>` | line-height | 17.6px | same |
| input `<input>` | font-weight | 400 | same |
| input `<input>` | color | rgb(0, 0, 0) | same |
| input `<input>` | background | rgb(255, 255, 255) | same |
| input `<input>` | border-width | 2px | **1px** |
| input `<input>` | border-style | inset | **solid** |
| input `<input>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| input `<input>` | border-radius | 0px | same |
| input `<input>` | padding | 1px 2px 1px 2px | **8px** |
| input `<input>` | margin | 0px | same |
| input `<input>` | width | 590.469px | **549.844px** |
| input `<input>` | height | 23.5938px | **49.3438px** |
| input `<input>` | text-decoration | none | same |
| input `<input>` | cursor | text | same |
| input `<input>` | box | 590.5x23.6 | 549.8x49.3 |
| button `<button>` | display | block | same |
| button `<button>` | font-family | "Times New Roman" | same |
| button `<button>` | font-size | 16px | same |
| button `<button>` | line-height | 17.6px | **24px** |
| button `<button>` | font-weight | 400 | same |
| button `<button>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| button `<button>` | background | rgb(239, 239, 239) | **rgb(50, 55, 60)** |
| button `<button>` | border-width | 2px | **0px** |
| button `<button>` | border-style | outset | **solid** |
| button `<button>` | border-color | rgb(0, 0, 0) | **rgb(204, 204, 204)** |
| button `<button>` | border-radius | 0px | same |
| button `<button>` | padding | 1px 6px 1px 6px | **12.672px 23.328px 12.672px 23.328px** |
| button `<button>` | margin | 0px | **0px 0px 0px 10px** |
| button `<button>` | width | 59.5312px | **90.1562px** |
| button `<button>` | height | 23.5938px | **49.3438px** |
| button `<button>` | text-decoration | none | same |
| button `<button>` | text-align | center | same |
| button `<button>` | cursor | default | **pointer** |
| button `<button>` | box | 59.5x23.6 | 90.2x49.3 |
| button `<button>` | renderedFont | Liberation Serif (LiberationSerif) x6 |  |

#### search-button-inside

Page `/neutrality-scratch/`, selector `.wp-block-search`.  
Screenshot: `shots/search-button-inside.png` (before: `shots-before/search-button-inside.png`)  

> Button-inside wrapper loses its border/padding/background, so it looks identical to button-outside.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<form>` | display | block | same |
| root `<form>` | font-family | "Times New Roman" | same |
| root `<form>` | font-size | 16px | same |
| root `<form>` | line-height | 24px | same |
| root `<form>` | font-weight | 400 | same |
| root `<form>` | color | rgb(0, 0, 0) | same |
| root `<form>` | background | rgba(0, 0, 0, 0) | same |
| root `<form>` | border | none | same |
| root `<form>` | border-radius | 0px | same |
| root `<form>` | padding | 0px | same |
| root `<form>` | margin | 0px | same |
| root `<form>` | width | 650px | same |
| root `<form>` | height | 47.5938px | **83.3438px** |
| root `<form>` | text-decoration | none | same |
| root `<form>` | box | 650x47.6 | 650x83.3 |
| root `<form>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| label `<label>` | display | inline | same |
| label `<label>` | font-family | "Times New Roman" | same |
| label `<label>` | font-size | 16px | same |
| label `<label>` | line-height | 17.6px | same |
| label `<label>` | font-weight | 400 | **700** |
| label `<label>` | color | rgb(0, 0, 0) | same |
| label `<label>` | background | rgba(0, 0, 0, 0) | same |
| label `<label>` | border | none | same |
| label `<label>` | border-radius | 0px | same |
| label `<label>` | padding | 0px | same |
| label `<label>` | margin | 0px | same |
| label `<label>` | width | 100% | same |
| label `<label>` | text-decoration | none | same |
| label `<label>` | cursor | default | same |
| label `<label>` | box | 43.5x17 | 46.8x17 |
| label `<label>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| wrapper `<div>` | display | flex | same |
| wrapper `<div>` | font-family | "Times New Roman" | same |
| wrapper `<div>` | font-size | 16px | same |
| wrapper `<div>` | line-height | 24px | same |
| wrapper `<div>` | font-weight | 400 | same |
| wrapper `<div>` | color | rgb(0, 0, 0) | same |
| wrapper `<div>` | background | rgba(0, 0, 0, 0) | **rgb(255, 255, 255)** |
| wrapper `<div>` | border | none | **—** |
| wrapper `<div>` | border-width | — | **1px** |
| wrapper `<div>` | border-style | — | **solid** |
| wrapper `<div>` | border-color | — | **rgb(148, 148, 148)** |
| wrapper `<div>` | border-radius | 0px | same |
| wrapper `<div>` | padding | 0px | **4px** |
| wrapper `<div>` | margin | 0px | same |
| wrapper `<div>` | width | 650px | same |
| wrapper `<div>` | height | 23.5938px | **59.3438px** |
| wrapper `<div>` | max-width | 100% | same |
| wrapper `<div>` | text-decoration | none | same |
| wrapper `<div>` | flex-direction | row | same |
| wrapper `<div>` | align-items | normal | same |
| wrapper `<div>` | justify-content | normal | same |
| wrapper `<div>` | flex-wrap | nowrap | same |
| wrapper `<div>` | box | 650x23.6 | 650x59.3 |
| wrapper `<div>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| input `<input>` | display | block | same |
| input `<input>` | font-family | "Times New Roman" | same |
| input `<input>` | font-size | 16px | same |
| input `<input>` | line-height | 17.6px | same |
| input `<input>` | font-weight | 400 | same |
| input `<input>` | color | rgb(0, 0, 0) | same |
| input `<input>` | background | rgb(255, 255, 255) | same |
| input `<input>` | border | — | **none** |
| input `<input>` | border-width | 2px | **—** |
| input `<input>` | border-style | inset | **—** |
| input `<input>` | border-color | rgb(118, 118, 118) | **—** |
| input `<input>` | border-radius | 0px | same |
| input `<input>` | padding | 1px 2px 1px 2px | **0px 4px 0px 4px** |
| input `<input>` | margin | 0px | same |
| input `<input>` | width | 614.438px | **563.812px** |
| input `<input>` | height | 23.5938px | **49.3438px** |
| input `<input>` | text-decoration | none | same |
| input `<input>` | cursor | text | same |
| input `<input>` | box | 614.4x23.6 | 563.8x49.3 |
| button `<button>` | display | block | same |
| button `<button>` | font-family | "Times New Roman" | same |
| button `<button>` | font-size | 16px | same |
| button `<button>` | line-height | 17.6px | **24px** |
| button `<button>` | font-weight | 400 | same |
| button `<button>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| button `<button>` | background | rgb(239, 239, 239) | **rgb(50, 55, 60)** |
| button `<button>` | border-width | 2px | **0px** |
| button `<button>` | border-style | outset | **solid** |
| button `<button>` | border-color | rgb(0, 0, 0) | **rgb(204, 204, 204)** |
| button `<button>` | border-radius | 0px | same |
| button `<button>` | padding | 1px 6px 1px 6px | **12.672px 23.328px 12.672px 23.328px** |
| button `<button>` | margin | 0px | **0px 0px 0px 10px** |
| button `<button>` | width | 35.5625px | **66.1875px** |
| button `<button>` | height | 23.5938px | **49.3438px** |
| button `<button>` | text-decoration | none | same |
| button `<button>` | text-align | center | same |
| button `<button>` | cursor | default | **pointer** |
| button `<button>` | box | 35.6x23.6 | 66.2x49.3 |
| button `<button>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |

#### search-icon-button

Page `/figspec-extra/`, selector `.wp-block-search.wp-block-search__icon-button, .wp-block-search:has(.has-icon)`.  
Screenshot: `shots/search-icon-button.png` (before: `shots-before/search-icon-button.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<form>` | display | block | same |
| root `<form>` | font-family | "Times New Roman" | same |
| root `<form>` | font-size | 16px | same |
| root `<form>` | line-height | 24px | same |
| root `<form>` | font-weight | 400 | same |
| root `<form>` | color | rgb(0, 0, 0) | same |
| root `<form>` | background | rgba(0, 0, 0, 0) | same |
| root `<form>` | border | none | same |
| root `<form>` | border-radius | 0px | same |
| root `<form>` | padding | 0px | same |
| root `<form>` | margin | 0px | same |
| root `<form>` | width | 650px | same |
| root `<form>` | height | 54px | **73.3438px** |
| root `<form>` | text-decoration | none | same |
| root `<form>` | box | 650x54 | 650x73.3 |
| root `<form>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| wrapper `<div>` | display | flex | same |
| wrapper `<div>` | font-family | "Times New Roman" | same |
| wrapper `<div>` | font-size | 16px | same |
| wrapper `<div>` | line-height | 24px | same |
| wrapper `<div>` | font-weight | 400 | same |
| wrapper `<div>` | color | rgb(0, 0, 0) | same |
| wrapper `<div>` | background | rgba(0, 0, 0, 0) | same |
| wrapper `<div>` | border | none | same |
| wrapper `<div>` | border-radius | 0px | same |
| wrapper `<div>` | padding | 0px | same |
| wrapper `<div>` | margin | 0px | same |
| wrapper `<div>` | width | 650px | same |
| wrapper `<div>` | height | 30px | **49.3438px** |
| wrapper `<div>` | max-width | 100% | same |
| wrapper `<div>` | text-decoration | none | same |
| wrapper `<div>` | flex-direction | row | same |
| wrapper `<div>` | align-items | normal | same |
| wrapper `<div>` | justify-content | normal | same |
| wrapper `<div>` | flex-wrap | nowrap | same |
| wrapper `<div>` | box | 650x30 | 650x49.3 |
| input `<input>` | display | block | same |
| input `<input>` | font-family | "Times New Roman" | same |
| input `<input>` | font-size | 16px | same |
| input `<input>` | line-height | 17.6px | same |
| input `<input>` | font-weight | 400 | same |
| input `<input>` | color | rgb(0, 0, 0) | same |
| input `<input>` | background | rgb(255, 255, 255) | same |
| input `<input>` | border-width | 2px | **1px** |
| input `<input>` | border-style | inset | **solid** |
| input `<input>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| input `<input>` | border-radius | 0px | same |
| input `<input>` | padding | 1px 2px 1px 2px | **8px** |
| input `<input>` | margin | 0px | same |
| input `<input>` | width | 610px | **569.375px** |
| input `<input>` | height | 30px | **49.3438px** |
| input `<input>` | text-decoration | none | same |
| input `<input>` | cursor | text | same |
| input `<input>` | box | 610x30 | 569.4x49.3 |
| button `<button>` | display | block | same |
| button `<button>` | font-family | "Times New Roman" | same |
| button `<button>` | font-size | 16px | same |
| button `<button>` | line-height | 0px | same |
| button `<button>` | font-weight | 400 | same |
| button `<button>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| button `<button>` | background | rgb(239, 239, 239) | **rgb(50, 55, 60)** |
| button `<button>` | border-width | 2px | **0px** |
| button `<button>` | border-style | outset | **solid** |
| button `<button>` | border-color | rgb(0, 0, 0) | **rgb(204, 204, 204)** |
| button `<button>` | border-radius | 0px | same |
| button `<button>` | padding | 1px 6px 1px 6px | **12.672px 23.328px 12.672px 23.328px** |
| button `<button>` | margin | 0px | **0px 0px 0px 10px** |
| button `<button>` | width | 40px | **70.625px** |
| button `<button>` | height | 30px | **49.3438px** |
| button `<button>` | text-decoration | none | same |
| button `<button>` | text-align | center | same |
| button `<button>` | cursor | default | **pointer** |
| button `<button>` | box | 40x30 | 70.6x49.3 |
| svg `<svg>` | display | inline | same |
| svg `<svg>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| svg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| svg `<svg>` | border | none | same |
| svg `<svg>` | border-radius | 0px | same |
| svg `<svg>` | padding | 0px | same |
| svg `<svg>` | margin | 0px | same |
| svg `<svg>` | width | 24px | same |
| svg `<svg>` | height | 24px | same |
| svg `<svg>` | min-height | 24px | same |
| svg `<svg>` | text-align | center | same |
| svg `<svg>` | vertical-align | text-bottom | same |
| svg `<svg>` | fill | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| svg `<svg>` | cursor | default | **pointer** |
| svg `<svg>` | box | 24x24 |  |

#### search-no-button

Page `/figspec-extra/`, selector `.wp-block-search__no-button`.  
Screenshot: `shots/search-no-button.png` (before: `shots-before/search-no-button.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<form>` | display | block | same |
| root `<form>` | font-family | "Times New Roman" | same |
| root `<form>` | font-size | 16px | same |
| root `<form>` | line-height | 24px | same |
| root `<form>` | font-weight | 400 | same |
| root `<form>` | color | rgb(0, 0, 0) | same |
| root `<form>` | background | rgba(0, 0, 0, 0) | same |
| root `<form>` | border | none | same |
| root `<form>` | border-radius | 0px | same |
| root `<form>` | padding | 0px | same |
| root `<form>` | margin | 0px | same |
| root `<form>` | width | 650px | same |
| root `<form>` | height | 47.5938px | **59.5938px** |
| root `<form>` | text-decoration | none | same |
| root `<form>` | box | 650x47.6 | 650x59.6 |
| root `<form>` | renderedFont | Liberation Serif (LiberationSerif) x6 | Liberation Serif (LiberationSerif-Bold) x6 |
| input `<input>` | display | block | same |
| input `<input>` | font-family | "Times New Roman" | same |
| input `<input>` | font-size | 16px | same |
| input `<input>` | line-height | 17.6px | same |
| input `<input>` | font-weight | 400 | same |
| input `<input>` | color | rgb(0, 0, 0) | same |
| input `<input>` | background | rgb(255, 255, 255) | same |
| input `<input>` | border-width | 2px | **1px** |
| input `<input>` | border-style | inset | **solid** |
| input `<input>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| input `<input>` | border-radius | 0px | same |
| input `<input>` | padding | 1px 2px 1px 2px | **8px** |
| input `<input>` | margin | 0px | same |
| input `<input>` | width | 650px | same |
| input `<input>` | height | 23.5938px | **35.5938px** |
| input `<input>` | text-decoration | none | same |
| input `<input>` | cursor | text | same |
| input `<input>` | box | 650x23.6 | 650x35.6 |

### Comments

#### comment-form

Page `/fixture-comments/`, selector `.wp-block-post-comments-form`.  
Screenshot: `shots/comment-form.png` (before: `shots-before/comment-form.png`)  

> Fields are native Chromium controls (1px #767676 border, small radius as painted; computed 2px inset), padding 1px 2px (textarea 2px). Submit is a native grey button. Reply title is an h3 (18.72px bold). Labels sit above fields (core layout kept).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 511.734px | **624.453px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x511.7 | 650x624.5 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x13 |  |
| title `<h3>` | display | block | same |
| title `<h3>` | font-family | "Times New Roman" | same |
| title `<h3>` | font-size | 18.72px | same |
| title `<h3>` | line-height | 20.592px | same |
| title `<h3>` | font-weight | 700 | same |
| title `<h3>` | color | rgb(0, 0, 0) | same |
| title `<h3>` | background | rgba(0, 0, 0, 0) | same |
| title `<h3>` | border | none | same |
| title `<h3>` | border-radius | 0px | same |
| title `<h3>` | padding | 0px | same |
| title `<h3>` | margin | 18.72px 0px 0px 0px | same |
| title `<h3>` | width | 650px | same |
| title `<h3>` | height | 20.5781px | **22.5781px** |
| title `<h3>` | text-decoration | none | same |
| title `<h3>` | box | 650x20.6 | 650x22.6 |
| title `<h3>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x13 |  |
| notes `<p>` | display | block | same |
| notes `<p>` | font-family | "Times New Roman" | same |
| notes `<p>` | font-size | 16px | same |
| notes `<p>` | line-height | 24px | same |
| notes `<p>` | font-weight | 400 | same |
| notes `<p>` | color | rgb(0, 0, 0) | same |
| notes `<p>` | background | rgba(0, 0, 0, 0) | same |
| notes `<p>` | border | none | same |
| notes `<p>` | border-radius | 0px | same |
| notes `<p>` | padding | 0px | same |
| notes `<p>` | margin | 16px 0px 0px 0px | same |
| notes `<p>` | width | 650px | same |
| notes `<p>` | height | 24px | same |
| notes `<p>` | text-decoration | none | same |
| notes `<p>` | box | 650x24 |  |
| notes `<p>` | renderedFont | Liberation Serif (LiberationSerif) x69 |  |
| label `<label>` | display | inline | same |
| label `<label>` | font-family | "Times New Roman" | same |
| label `<label>` | font-size | 16px | same |
| label `<label>` | line-height | 17.6px | same |
| label `<label>` | font-weight | 400 | same |
| label `<label>` | color | rgb(0, 0, 0) | same |
| label `<label>` | background | rgba(0, 0, 0, 0) | same |
| label `<label>` | border | none | same |
| label `<label>` | border-radius | 0px | same |
| label `<label>` | padding | 0px | same |
| label `<label>` | margin | 0px | same |
| label `<label>` | text-decoration | none | same |
| label `<label>` | cursor | default | same |
| label `<label>` | box | 75.1x17 |  |
| label `<label>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |
| textarea `<textarea>` | display | block | same |
| textarea `<textarea>` | font-family | "Times New Roman" | same |
| textarea `<textarea>` | font-size | 16px | same |
| textarea `<textarea>` | line-height | normal | same |
| textarea `<textarea>` | font-weight | 400 | same |
| textarea `<textarea>` | color | rgb(0, 0, 0) | same |
| textarea `<textarea>` | background | rgb(255, 255, 255) | same |
| textarea `<textarea>` | border-width | 1px | same |
| textarea `<textarea>` | border-style | solid | same |
| textarea `<textarea>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| textarea `<textarea>` | border-radius | 0px | same |
| textarea `<textarea>` | padding | 2px | **12.672px** |
| textarea `<textarea>` | margin | 0px | same |
| textarea `<textarea>` | width | 650px | same |
| textarea `<textarea>` | height | 150px | **171.344px** |
| textarea `<textarea>` | text-decoration | none | same |
| textarea `<textarea>` | white-space | pre-wrap | same |
| textarea `<textarea>` | cursor | text | same |
| textarea `<textarea>` | box | 650x150 | 650x171.3 |
| authorInput `<input>` | display | block | same |
| authorInput `<input>` | font-family | "Times New Roman" | same |
| authorInput `<input>` | font-size | 16px | same |
| authorInput `<input>` | line-height | 17.6px | same |
| authorInput `<input>` | font-weight | 400 | same |
| authorInput `<input>` | color | rgb(0, 0, 0) | same |
| authorInput `<input>` | background | rgb(255, 255, 255) | same |
| authorInput `<input>` | border-width | 2px | **1px** |
| authorInput `<input>` | border-style | inset | **solid** |
| authorInput `<input>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| authorInput `<input>` | border-radius | 0px | same |
| authorInput `<input>` | padding | 1px 2px 1px 2px | **12.672px** |
| authorInput `<input>` | margin | 0px | same |
| authorInput `<input>` | width | 650px | same |
| authorInput `<input>` | height | 23.5938px | **44.9375px** |
| authorInput `<input>` | text-decoration | none | same |
| authorInput `<input>` | cursor | text | same |
| authorInput `<input>` | box | 650x23.6 | 650x44.9 |
| urlInput `<input>` | display | block | same |
| urlInput `<input>` | font-family | "Times New Roman" | same |
| urlInput `<input>` | font-size | 16px | same |
| urlInput `<input>` | line-height | 17.6px | same |
| urlInput `<input>` | font-weight | 400 | same |
| urlInput `<input>` | color | rgb(0, 0, 0) | same |
| urlInput `<input>` | background | rgb(255, 255, 255) | same |
| urlInput `<input>` | border-width | 2px | **1px** |
| urlInput `<input>` | border-style | inset | **solid** |
| urlInput `<input>` | border-color | rgb(118, 118, 118) | **rgb(148, 148, 148)** |
| urlInput `<input>` | border-radius | 0px | same |
| urlInput `<input>` | padding | 1px 2px 1px 2px | **12.672px** |
| urlInput `<input>` | margin | 0px | same |
| urlInput `<input>` | width | 650px | same |
| urlInput `<input>` | height | 23.5938px | **44.9375px** |
| urlInput `<input>` | text-decoration | none | same |
| urlInput `<input>` | cursor | text | same |
| urlInput `<input>` | box | 650x23.6 | 650x44.9 |
| cookieRow `<p>` | display | flex | same |
| cookieRow `<p>` | font-family | "Times New Roman" | same |
| cookieRow `<p>` | font-size | 16px | same |
| cookieRow `<p>` | line-height | 24px | same |
| cookieRow `<p>` | font-weight | 400 | same |
| cookieRow `<p>` | color | rgb(0, 0, 0) | same |
| cookieRow `<p>` | background | rgba(0, 0, 0, 0) | same |
| cookieRow `<p>` | border | none | same |
| cookieRow `<p>` | border-radius | 0px | same |
| cookieRow `<p>` | padding | 0px | same |
| cookieRow `<p>` | margin | 16px 0px 0px 0px | same |
| cookieRow `<p>` | gap | 4px | same |
| cookieRow `<p>` | width | 650px | same |
| cookieRow `<p>` | height | 21.5938px | same |
| cookieRow `<p>` | text-decoration | none | same |
| cookieRow `<p>` | flex-direction | row | same |
| cookieRow `<p>` | align-items | normal | same |
| cookieRow `<p>` | justify-content | normal | same |
| cookieRow `<p>` | flex-wrap | nowrap | same |
| cookieRow `<p>` | box | 650x21.6 |  |
| cookieRow `<p>` | renderedFont | Liberation Serif (LiberationSerif) x77 |  |
| checkbox `<input>` | display | block | same |
| checkbox `<input>` | font-family | "Times New Roman" | same |
| checkbox `<input>` | font-size | 16px | same |
| checkbox `<input>` | line-height | 17.6px | same |
| checkbox `<input>` | font-weight | 400 | same |
| checkbox `<input>` | color | rgb(0, 0, 0) | same |
| checkbox `<input>` | background | rgba(0, 0, 0, 0) | same |
| checkbox `<input>` | border | none | same |
| checkbox `<input>` | border-radius | 0px | same |
| checkbox `<input>` | padding | 0px | same |
| checkbox `<input>` | margin | 5.6px 3px 3px 4px | same |
| checkbox `<input>` | width | 13px | same |
| checkbox `<input>` | height | 13px | same |
| checkbox `<input>` | text-decoration | none | same |
| checkbox `<input>` | cursor | default | same |
| checkbox `<input>` | box | 13x13 |  |
| submit `<input>` | display | inline-block | same |
| submit `<input>` | font-family | "Times New Roman" | same |
| submit `<input>` | font-size | 16px | same |
| submit `<input>` | line-height | normal | **24px** |
| submit `<input>` | font-weight | 400 | same |
| submit `<input>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| submit `<input>` | background | rgb(239, 239, 239) | **rgb(50, 55, 60)** |
| submit `<input>` | border-width | 2px | **0px** |
| submit `<input>` | border-style | outset | same |
| submit `<input>` | border-color | rgb(0, 0, 0) | same |
| submit `<input>` | border-radius | 0px | **9999px** |
| submit `<input>` | padding | 1px 6px 1px 6px | **12.672px 23.328px 12.672px 23.328px** |
| submit `<input>` | margin | 0px | same |
| submit `<input>` | width | 110.688px | **141.312px** |
| submit `<input>` | height | 24px | **49.3438px** |
| submit `<input>` | text-decoration | none | same |
| submit `<input>` | text-align | center | same |
| submit `<input>` | white-space | pre | same |
| submit `<input>` | cursor | default | **pointer** |
| submit `<input>` | box | 110.7x24 | 141.3x49.3 |

#### comments-title

Page `/fixture-comments/`, selector `.wp-block-comments-title`.  
Screenshot: `shots/comments-title.png` (before: `shots-before/comments-title.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<h2>` | display | block | same |
| root `<h2>` | font-family | "Times New Roman" | same |
| root `<h2>` | font-size | 24px | same |
| root `<h2>` | line-height | 26.4px | same |
| root `<h2>` | font-weight | 700 | same |
| root `<h2>` | color | rgb(0, 0, 0) | same |
| root `<h2>` | background | rgba(0, 0, 0, 0) | same |
| root `<h2>` | border | none | same |
| root `<h2>` | border-radius | 0px | same |
| root `<h2>` | padding | 0px | same |
| root `<h2>` | margin | 19.92px 0px 0px 0px | same |
| root `<h2>` | width | 650px | same |
| root `<h2>` | height | 26.3906px | same |
| root `<h2>` | text-decoration | none | same |
| root `<h2>` | box | 650x26.4 |  |
| root `<h2>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x43 |  |

#### comment-list

Page `/fixture-comments/`, selector `.wp-block-comment-template`.  
Screenshot: `shots/comment-list.png` (before: `shots-before/comment-list.png`)  

> Comment list is a real <ol>: decimal markers, 40px left indent; nested replies indented another 40px. Before: no markers, no indent, 2em nested indent.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ol>` | display | block | same |
| root `<ol>` | font-family | "Times New Roman" | same |
| root `<ol>` | font-size | 16px | same |
| root `<ol>` | line-height | 24px | same |
| root `<ol>` | font-weight | 400 | same |
| root `<ol>` | color | rgb(0, 0, 0) | same |
| root `<ol>` | background | rgba(0, 0, 0, 0) | same |
| root `<ol>` | border | none | same |
| root `<ol>` | border-radius | 0px | same |
| root `<ol>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ol>` | margin | 16px 0px 16px 0px | **16px 0px 0px 0px** |
| root `<ol>` | width | 650px | same |
| root `<ol>` | height | 224px | same |
| root `<ol>` | max-width | — | **100%** |
| root `<ol>` | text-decoration | none | same |
| root `<ol>` | list-style | decimal outside | **none outside** |
| root `<ol>` | box | 650x224 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 224px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | decimal outside | **none outside** |
| li `<li>` | box | 610x224 | 650x224 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x14 | Liberation Serif (LiberationSerif) x11 |
| nestedOl `<ol>` | display | block | same |
| nestedOl `<ol>` | font-family | "Times New Roman" | same |
| nestedOl `<ol>` | font-size | 16px | same |
| nestedOl `<ol>` | line-height | 24px | same |
| nestedOl `<ol>` | font-weight | 400 | same |
| nestedOl `<ol>` | color | rgb(0, 0, 0) | same |
| nestedOl `<ol>` | background | rgba(0, 0, 0, 0) | same |
| nestedOl `<ol>` | border | none | same |
| nestedOl `<ol>` | border-radius | 0px | same |
| nestedOl `<ol>` | padding | 0px 0px 0px 40px | **0px 0px 0px 32px** |
| nestedOl `<ol>` | margin | 0px | same |
| nestedOl `<ol>` | width | 610px | **650px** |
| nestedOl `<ol>` | height | 112px | same |
| nestedOl `<ol>` | max-width | — | **100%** |
| nestedOl `<ol>` | text-decoration | none | same |
| nestedOl `<ol>` | list-style | decimal outside | **none outside** |
| nestedOl `<ol>` | box | 610x112 | 650x112 |
| author `<div>` | display | block | same |
| author `<div>` | font-family | "Times New Roman" | same |
| author `<div>` | font-size | 16px | same |
| author `<div>` | line-height | 24px | same |
| author `<div>` | font-weight | 400 | same |
| author `<div>` | color | rgb(0, 0, 0) | same |
| author `<div>` | background | rgba(0, 0, 0, 0) | same |
| author `<div>` | border | none | same |
| author `<div>` | border-radius | 0px | same |
| author `<div>` | padding | 0px | same |
| author `<div>` | margin | 0px | same |
| author `<div>` | width | 610px | **650px** |
| author `<div>` | height | 24px | same |
| author `<div>` | text-decoration | none | same |
| author `<div>` | box | 610x24 | 650x24 |
| author `<div>` | renderedFont | Liberation Serif (LiberationSerif) x11 |  |
| authorLink | — | not present | |
| date `<div>` | display | block | same |
| date `<div>` | font-family | "Times New Roman" | same |
| date `<div>` | font-size | 16px | same |
| date `<div>` | line-height | 24px | same |
| date `<div>` | font-weight | 400 | same |
| date `<div>` | color | rgb(0, 0, 0) | same |
| date `<div>` | background | rgba(0, 0, 0, 0) | same |
| date `<div>` | border | none | same |
| date `<div>` | border-radius | 0px | same |
| date `<div>` | padding | 0px | same |
| date `<div>` | margin | 0px | same |
| date `<div>` | width | 610px | **650px** |
| date `<div>` | height | 24px | same |
| date `<div>` | text-decoration | none | same |
| date `<div>` | box | 610x24 | 650x24 |
| dateLink `<a>` | display | inline | same |
| dateLink `<a>` | font-family | "Times New Roman" | same |
| dateLink `<a>` | font-size | 16px | same |
| dateLink `<a>` | line-height | 24px | same |
| dateLink `<a>` | font-weight | 400 | same |
| dateLink `<a>` | color | rgb(0, 0, 0) | same |
| dateLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| dateLink `<a>` | border | none | same |
| dateLink `<a>` | border-radius | 0px | same |
| dateLink `<a>` | padding | 0px | same |
| dateLink `<a>` | margin | 0px | same |
| dateLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| dateLink `<a>` | cursor | pointer | same |
| dateLink `<a>` | box | 109.8x17 |  |
| dateLink `<a>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| content `<div>` | display | block | same |
| content `<div>` | font-family | "Times New Roman" | same |
| content `<div>` | font-size | 16px | same |
| content `<div>` | line-height | 24px | same |
| content `<div>` | font-weight | 400 | same |
| content `<div>` | color | rgb(0, 0, 0) | same |
| content `<div>` | background | rgba(0, 0, 0, 0) | same |
| content `<div>` | border | none | same |
| content `<div>` | border-radius | 0px | same |
| content `<div>` | padding | 0px | same |
| content `<div>` | margin | 0px | same |
| content `<div>` | width | 610px | **650px** |
| content `<div>` | height | 24px | same |
| content `<div>` | text-decoration | none | same |
| content `<div>` | box | 610x24 | 650x24 |
| content `<div>` | renderedFont | Liberation Serif (LiberationSerif) x66 |  |
| contentP `<p>` | display | block | same |
| contentP `<p>` | font-family | "Times New Roman" | same |
| contentP `<p>` | font-size | 16px | same |
| contentP `<p>` | line-height | 24px | same |
| contentP `<p>` | font-weight | 400 | same |
| contentP `<p>` | color | rgb(0, 0, 0) | same |
| contentP `<p>` | background | rgba(0, 0, 0, 0) | same |
| contentP `<p>` | border | none | same |
| contentP `<p>` | border-radius | 0px | same |
| contentP `<p>` | padding | 0px | same |
| contentP `<p>` | margin | 16px 0px 0px 0px | same |
| contentP `<p>` | width | 610px | **650px** |
| contentP `<p>` | height | 24px | same |
| contentP `<p>` | text-decoration | none | same |
| contentP `<p>` | box | 610x24 | 650x24 |
| contentP `<p>` | renderedFont | Liberation Serif (LiberationSerif) x66 |  |
| reply `<div>` | display | block | same |
| reply `<div>` | font-family | "Times New Roman" | same |
| reply `<div>` | font-size | 16px | same |
| reply `<div>` | line-height | 24px | same |
| reply `<div>` | font-weight | 400 | same |
| reply `<div>` | color | rgb(0, 0, 0) | same |
| reply `<div>` | background | rgba(0, 0, 0, 0) | same |
| reply `<div>` | border | none | same |
| reply `<div>` | border-radius | 0px | same |
| reply `<div>` | padding | 0px | same |
| reply `<div>` | margin | 0px | same |
| reply `<div>` | width | 610px | **650px** |
| reply `<div>` | height | 24px | same |
| reply `<div>` | text-decoration | none | same |
| reply `<div>` | box | 610x24 | 650x24 |
| reply `<div>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| replyLink `<a>` | display | inline | same |
| replyLink `<a>` | font-family | "Times New Roman" | same |
| replyLink `<a>` | font-size | 16px | same |
| replyLink `<a>` | line-height | 24px | same |
| replyLink `<a>` | font-weight | 400 | same |
| replyLink `<a>` | color | rgb(0, 0, 238) | same |
| replyLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| replyLink `<a>` | border | none | same |
| replyLink `<a>` | border-radius | 0px | same |
| replyLink `<a>` | padding | 0px | same |
| replyLink `<a>` | margin | 0px | same |
| replyLink `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| replyLink `<a>` | cursor | pointer | same |
| replyLink `<a>` | box | 38.2x17 |  |
| replyLink `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |

### Social icons

#### social-icons

Page `/neutrality-scratch/`, selector `.wp-block-social-links`.  
Screenshot: `shots/social-icons.png` (before: `shots-before/social-icons.png`)  

> Social icons: flex row (gap 8px) of list items that keep disc bullets (display list-item inside a flex row, so the markers overlap the icons), 40px left padding, icons 24px SVG in link blue, no brand colours, no circle background. Before: 24px icons in brand-coloured circles, 12px gap.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | flex | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | **24px** |
| root `<ul>` | line-height | 24px | **36px** |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | **24px 0px 24px 0px** |
| root `<ul>` | gap | 8px | **12px** |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 24px | **36px** |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | flex-direction | row | same |
| root `<ul>` | align-items | center | same |
| root `<ul>` | justify-content | normal | same |
| root `<ul>` | flex-wrap | wrap | same |
| root `<ul>` | box | 650x24 | 650x36 |
| item `<li>` | display | list-item | **block** |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | **24px** |
| item `<li>` | line-height | 24px | **36px** |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| item `<li>` | background | rgba(0, 0, 0, 0) | **rgb(52, 153, 205)** |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | **9999px** |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 16px | **36px** |
| item `<li>` | height | 24px | **36px** |
| item `<li>` | text-decoration | none | same |
| item `<li>` | list-style | disc outside | **—** |
| item `<li>` | box | 16x24 | 36x36 |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| link `<a>` | display | inline | **flex** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | **24px** |
| link `<a>` | line-height | 24px | **0px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | **6px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | flex-direction | — | **row** |
| link `<a>` | align-items | — | **center** |
| link `<a>` | justify-content | — | **normal** |
| link `<a>` | flex-wrap | — | **nowrap** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 16x17 | 36x36 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |
| svg `<svg>` | display | inline | **block** |
| svg `<svg>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| svg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| svg `<svg>` | border | none | same |
| svg `<svg>` | border-radius | 0px | same |
| svg `<svg>` | padding | 0px | same |
| svg `<svg>` | margin | 0px | same |
| svg `<svg>` | width | 16px | **24px** |
| svg `<svg>` | height | 16px | **24px** |
| svg `<svg>` | fill | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| svg `<svg>` | cursor | pointer | same |
| svg `<svg>` | box | 16x16 | 24x24 |

#### social-icons-pill-legacy-class

Page `/figspec-extra/`, selector `.wp-block-social-links.is-style-pill-shape`.  
Screenshot: `shots/social-icons-pill-legacy-class.png` (before: `shots-before/social-icons-pill-legacy-class.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | flex | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | **24px** |
| root `<ul>` | line-height | 24px | **36px** |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | **24px 0px 24px 0px** |
| root `<ul>` | gap | 8px | **12px** |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 24px | **36px** |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | flex-direction | row | same |
| root `<ul>` | align-items | center | same |
| root `<ul>` | justify-content | normal | same |
| root `<ul>` | flex-wrap | wrap | same |
| root `<ul>` | box | 650x24 | 650x36 |
| item `<li>` | display | list-item | **block** |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | **24px** |
| item `<li>` | line-height | 24px | **36px** |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| item `<li>` | background | rgba(0, 0, 0, 0) | **rgb(52, 153, 205)** |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | **9999px** |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 16px | **56px** |
| item `<li>` | height | 24px | **36px** |
| item `<li>` | text-decoration | none | same |
| item `<li>` | list-style | disc outside | **—** |
| item `<li>` | box | 16x24 | 56x36 |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| link `<a>` | display | inline | **flex** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | **24px** |
| link `<a>` | line-height | 24px | **0px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | **6px 16px 6px 16px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | flex-direction | — | **row** |
| link `<a>` | align-items | — | **center** |
| link `<a>` | justify-content | — | **normal** |
| link `<a>` | flex-wrap | — | **nowrap** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 16x17 | 56x36 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |
| svg `<svg>` | display | inline | **block** |
| svg `<svg>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| svg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| svg `<svg>` | border | none | same |
| svg `<svg>` | border-radius | 0px | same |
| svg `<svg>` | padding | 0px | same |
| svg `<svg>` | margin | 0px | same |
| svg `<svg>` | width | 16px | **24px** |
| svg `<svg>` | height | 16px | **24px** |
| svg `<svg>` | fill | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| svg `<svg>` | cursor | pointer | same |
| svg `<svg>` | box | 16x16 | 24x24 |

#### social-icons-logos-only-legacy-class

Page `/figspec-extra/`, selector `.wp-block-social-links.is-style-logos-only`.  
Screenshot: `shots/social-icons-logos-only-legacy-class.png` (before: `shots-before/social-icons-logos-only-legacy-class.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | flex | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | **24px** |
| root `<ul>` | line-height | 24px | **36px** |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | **24px 0px 24px 0px** |
| root `<ul>` | gap | 8px | **12px** |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 24px | same |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | flex-direction | row | same |
| root `<ul>` | align-items | center | same |
| root `<ul>` | justify-content | normal | same |
| root `<ul>` | flex-wrap | wrap | same |
| root `<ul>` | box | 650x24 |  |
| item `<li>` | display | list-item | **block** |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | **24px** |
| item `<li>` | line-height | 24px | **36px** |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(52, 153, 205) | same |
| item `<li>` | background | rgba(0, 0, 0, 0) | same |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | **9999px** |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 16px | **24px** |
| item `<li>` | height | 24px | same |
| item `<li>` | text-decoration | none | same |
| item `<li>` | list-style | disc outside | **—** |
| item `<li>` | box | 16x24 | 24x24 |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| link `<a>` | display | inline | **flex** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | **24px** |
| link `<a>` | line-height | 24px | **0px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(52, 153, 205)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | flex-direction | — | **row** |
| link `<a>` | align-items | — | **center** |
| link `<a>` | justify-content | — | **normal** |
| link `<a>` | flex-wrap | — | **nowrap** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 16x17 | 24x24 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |
| svg `<svg>` | display | inline | **block** |
| svg `<svg>` | color | rgb(0, 0, 238) | **rgb(52, 153, 205)** |
| svg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| svg `<svg>` | border | none | same |
| svg `<svg>` | border-radius | 0px | same |
| svg `<svg>` | padding | 0px | same |
| svg `<svg>` | margin | 0px | same |
| svg `<svg>` | width | 16px | **24px** |
| svg `<svg>` | height | 16px | **24px** |
| svg `<svg>` | fill | rgb(0, 0, 238) | **rgb(52, 153, 205)** |
| svg `<svg>` | cursor | pointer | same |
| svg `<svg>` | box | 16x16 | 24x24 |

#### social-icons-labels

Page `/figspec-extra/`, selector `.wp-block-social-links.has-visible-labels`.  
Screenshot: `shots/social-icons-labels.png` (before: `shots-before/social-icons-labels.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | flex | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | **24px** |
| root `<ul>` | line-height | 24px | **36px** |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | **24px 0px 24px 0px** |
| root `<ul>` | gap | 8px | **12px** |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 24px | **36px** |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | flex-direction | row | same |
| root `<ul>` | align-items | center | same |
| root `<ul>` | justify-content | normal | same |
| root `<ul>` | flex-wrap | wrap | same |
| root `<ul>` | box | 650x24 | 650x36 |
| item `<li>` | display | list-item | **block** |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | **24px** |
| item `<li>` | line-height | 24px | **36px** |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | **rgb(255, 255, 255)** |
| item `<li>` | background | rgba(0, 0, 0, 0) | **rgb(52, 153, 205)** |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | **9999px** |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 71.1406px | **118.781px** |
| item `<li>` | height | 24px | **36px** |
| item `<li>` | text-decoration | none | same |
| item `<li>` | list-style | disc outside | **—** |
| item `<li>` | box | 71.1x24 | 118.8x36 |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| link `<a>` | display | inline | **flex** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | **24px** |
| link `<a>` | line-height | 24px | **0px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | **6px** |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| link `<a>` | flex-direction | — | **row** |
| link `<a>` | align-items | — | **center** |
| link `<a>` | justify-content | — | **normal** |
| link `<a>` | flex-wrap | — | **nowrap** |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 71.1x17 | 118.8x36 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |
| label `<span>` | display | inline | **block** |
| label `<span>` | font-family | "Times New Roman" | same |
| label `<span>` | font-size | 10.4px | **15.6px** |
| label `<span>` | line-height | 15.6px | **0px** |
| label `<span>` | font-weight | 400 | same |
| label `<span>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| label `<span>` | background | rgba(0, 0, 0, 0) | same |
| label `<span>` | border | none | same |
| label `<span>` | border-radius | 0px | same |
| label `<span>` | padding | 0px | same |
| label `<span>` | margin | 0px 5.2px 0px 5.2px | **0px 7.8px 0px 7.8px** |
| label `<span>` | text-decoration | none | same |
| label `<span>` | cursor | pointer | same |
| label `<span>` | box | 44.8x11 | 67.2x0 |
| label `<span>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |

### Table

#### table

Page `/kitchen-sink/`, selector `.wp-block-table:not(.is-style-stripes)`.  
Screenshot: `shots/table.png` (before: `shots-before/table.png`)  

> Browser table: separate borders, no cell borders, 1px cell padding, th bold centred; figcaption 16px black left. Before: 1px solid cell borders, 3px thead/tfoot rules, 8px padding, 13px grey centred caption.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 16px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 166px | **229.5px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | box | 570x166 | 650x229.5 |
| root `<figure>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| table `<table>` | display | table | same |
| table `<table>` | font-family | "Times New Roman" | same |
| table `<table>` | font-size | 16px | same |
| table `<table>` | line-height | 24px | same |
| table `<table>` | font-weight | 400 | same |
| table `<table>` | color | rgb(0, 0, 0) | same |
| table `<table>` | background | rgba(0, 0, 0, 0) | same |
| table `<table>` | border | none | same |
| table `<table>` | border-radius | 0px | same |
| table `<table>` | padding | 0px | same |
| table `<table>` | margin | 0px | same |
| table `<table>` | width | 570px | **650px** |
| table `<table>` | height | 142px | **210px** |
| table `<table>` | text-decoration | none | same |
| table `<table>` | box | 570x142 | 650x210 |
| thead `<thead>` | display | table-header-group | same |
| thead `<thead>` | font-family | "Times New Roman" | same |
| thead `<thead>` | font-size | 16px | same |
| thead `<thead>` | line-height | 24px | same |
| thead `<thead>` | font-weight | 400 | same |
| thead `<thead>` | color | rgb(0, 0, 0) | same |
| thead `<thead>` | background | rgba(0, 0, 0, 0) | same |
| thead `<thead>` | border | none | **—** |
| thead `<thead>` | border-width | — | **0px 0px 3px 0px** |
| thead `<thead>` | border-style | — | **none none solid none** |
| thead `<thead>` | border-color | — | **rgb(0, 0, 0)** |
| thead `<thead>` | border-radius | 0px | same |
| thead `<thead>` | padding | 0px | same |
| thead `<thead>` | margin | 0px | same |
| thead `<thead>` | width | 566px | **649px** |
| thead `<thead>` | height | 26px | **42px** |
| thead `<thead>` | text-decoration | none | same |
| thead `<thead>` | vertical-align | middle | same |
| thead `<thead>` | box | 566x26 | 649x42 |
| th `<th>` | display | table-cell | same |
| th `<th>` | font-family | "Times New Roman" | same |
| th `<th>` | font-size | 16px | same |
| th `<th>` | line-height | 24px | same |
| th `<th>` | font-weight | 700 | same |
| th `<th>` | color | rgb(0, 0, 0) | same |
| th `<th>` | background | rgba(0, 0, 0, 0) | same |
| th `<th>` | border | none | **—** |
| th `<th>` | border-width | — | **1px** |
| th `<th>` | border-style | — | **solid** |
| th `<th>` | border-color | — | **rgb(0, 0, 0)** |
| th `<th>` | border-radius | 0px | same |
| th `<th>` | padding | 1px | **8px** |
| th `<th>` | margin | 0px | same |
| th `<th>` | width | 187.328px | **216.328px** |
| th `<th>` | height | 26px | **42px** |
| th `<th>` | text-decoration | none | same |
| th `<th>` | text-align | center | same |
| th `<th>` | vertical-align | middle | same |
| th `<th>` | box | 187.3x26 | 216.3x42 |
| th `<th>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x4 |  |
| td `<td>` | display | table-cell | same |
| td `<td>` | font-family | "Times New Roman" | same |
| td `<td>` | font-size | 16px | same |
| td `<td>` | line-height | 24px | same |
| td `<td>` | font-weight | 400 | same |
| td `<td>` | color | rgb(0, 0, 0) | same |
| td `<td>` | background | rgba(0, 0, 0, 0) | same |
| td `<td>` | border | none | **—** |
| td `<td>` | border-width | — | **1px** |
| td `<td>` | border-style | — | **solid** |
| td `<td>` | border-color | — | **rgb(0, 0, 0)** |
| td `<td>` | border-radius | 0px | same |
| td `<td>` | padding | 1px | **8px** |
| td `<td>` | margin | 0px | same |
| td `<td>` | width | 187.328px | **216.328px** |
| td `<td>` | height | 26px | **42px** |
| td `<td>` | text-decoration | none | same |
| td `<td>` | vertical-align | middle | same |
| td `<td>` | box | 187.3x26 | 216.3x42 |
| td `<td>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| tfoot `<tfoot>` | display | table-footer-group | same |
| tfoot `<tfoot>` | font-family | "Times New Roman" | same |
| tfoot `<tfoot>` | font-size | 16px | same |
| tfoot `<tfoot>` | line-height | 24px | same |
| tfoot `<tfoot>` | font-weight | 400 | same |
| tfoot `<tfoot>` | color | rgb(0, 0, 0) | same |
| tfoot `<tfoot>` | background | rgba(0, 0, 0, 0) | same |
| tfoot `<tfoot>` | border | none | **—** |
| tfoot `<tfoot>` | border-width | — | **3px 0px 0px 0px** |
| tfoot `<tfoot>` | border-style | — | **solid none none none** |
| tfoot `<tfoot>` | border-color | — | **rgb(0, 0, 0)** |
| tfoot `<tfoot>` | border-radius | 0px | same |
| tfoot `<tfoot>` | padding | 0px | same |
| tfoot `<tfoot>` | margin | 0px | same |
| tfoot `<tfoot>` | width | 566px | **649px** |
| tfoot `<tfoot>` | height | 26px | **42px** |
| tfoot `<tfoot>` | text-decoration | none | same |
| tfoot `<tfoot>` | vertical-align | middle | same |
| tfoot `<tfoot>` | box | 566x26 | 649x42 |
| tfootTd `<td>` | display | table-cell | same |
| tfootTd `<td>` | font-family | "Times New Roman" | same |
| tfootTd `<td>` | font-size | 16px | same |
| tfootTd `<td>` | line-height | 24px | same |
| tfootTd `<td>` | font-weight | 400 | same |
| tfootTd `<td>` | color | rgb(0, 0, 0) | same |
| tfootTd `<td>` | background | rgba(0, 0, 0, 0) | same |
| tfootTd `<td>` | border | none | **—** |
| tfootTd `<td>` | border-width | — | **1px** |
| tfootTd `<td>` | border-style | — | **solid** |
| tfootTd `<td>` | border-color | — | **rgb(0, 0, 0)** |
| tfootTd `<td>` | border-radius | 0px | same |
| tfootTd `<td>` | padding | 1px | **8px** |
| tfootTd `<td>` | margin | 0px | same |
| tfootTd `<td>` | width | 187.328px | **216.328px** |
| tfootTd `<td>` | height | 26px | **42px** |
| tfootTd `<td>` | text-decoration | none | same |
| tfootTd `<td>` | vertical-align | middle | same |
| tfootTd `<td>` | box | 187.3x26 | 216.3x42 |
| tfootTd `<td>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| caption `<figcaption>` | display | block | same |
| caption `<figcaption>` | font-family | "Times New Roman" | same |
| caption `<figcaption>` | font-size | 16px | **13px** |
| caption `<figcaption>` | line-height | 24px | **19.5px** |
| caption `<figcaption>` | font-weight | 400 | same |
| caption `<figcaption>` | color | rgb(0, 0, 0) | **rgb(85, 85, 85)** |
| caption `<figcaption>` | background | rgba(0, 0, 0, 0) | same |
| caption `<figcaption>` | border | none | same |
| caption `<figcaption>` | border-radius | 0px | same |
| caption `<figcaption>` | padding | 0px | same |
| caption `<figcaption>` | margin | 0px | same |
| caption `<figcaption>` | width | 570px | **650px** |
| caption `<figcaption>` | height | 24px | **19.5px** |
| caption `<figcaption>` | text-decoration | none | same |
| caption `<figcaption>` | text-align | — | **center** |
| caption `<figcaption>` | box | 570x24 | 650x19.5 |
| caption `<figcaption>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |

#### table-stripes-legacy-class

Page `/kitchen-sink/`, selector `.wp-block-table.is-style-stripes`.  
Screenshot: `shots/table-stripes-legacy-class.png` (before: `shots-before/table-stripes-legacy-class.png`)  

> Legacy `is-style-stripes` still gets core's zebra background on odd rows (core table/style.css), nothing else.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border-width | 0px 0px 1px 0px | same |
| root `<figure>` | border-style | none none solid none | same |
| root `<figure>` | border-color | rgb(0, 0, 0) rgb(0, 0, 0) rgb(240, 240, 240) rgb(0, 0, 0) | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 16px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 167px | **230.5px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | box | 570x167 | 650x230.5 |
| root `<figure>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| table `<table>` | display | table | same |
| table `<table>` | font-family | "Times New Roman" | same |
| table `<table>` | font-size | 16px | same |
| table `<table>` | line-height | 24px | same |
| table `<table>` | font-weight | 400 | same |
| table `<table>` | color | rgb(0, 0, 0) | same |
| table `<table>` | background | rgba(0, 0, 0, 0) | same |
| table `<table>` | border | none | same |
| table `<table>` | border-radius | 0px | same |
| table `<table>` | padding | 0px | same |
| table `<table>` | margin | 0px | same |
| table `<table>` | width | 570px | **650px** |
| table `<table>` | height | 142px | **210px** |
| table `<table>` | text-decoration | none | same |
| table `<table>` | box | 570x142 | 650x210 |
| th `<th>` | display | table-cell | same |
| th `<th>` | font-family | "Times New Roman" | same |
| th `<th>` | font-size | 16px | same |
| th `<th>` | line-height | 24px | same |
| th `<th>` | font-weight | 700 | same |
| th `<th>` | color | rgb(0, 0, 0) | same |
| th `<th>` | background | rgba(0, 0, 0, 0) | same |
| th `<th>` | border | none | **—** |
| th `<th>` | border-width | — | **1px** |
| th `<th>` | border-style | — | **solid** |
| th `<th>` | border-color | — | **rgba(0, 0, 0, 0)** |
| th `<th>` | border-radius | 0px | same |
| th `<th>` | padding | 1px | **8px** |
| th `<th>` | margin | 0px | same |
| th `<th>` | width | 187.328px | **216.328px** |
| th `<th>` | height | 26px | **42px** |
| th `<th>` | text-decoration | none | same |
| th `<th>` | text-align | center | same |
| th `<th>` | vertical-align | middle | same |
| th `<th>` | box | 187.3x26 | 216.3x42 |
| th `<th>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x4 |  |
| tdOdd `<td>` | display | table-cell | same |
| tdOdd `<td>` | font-family | "Times New Roman" | same |
| tdOdd `<td>` | font-size | 16px | same |
| tdOdd `<td>` | line-height | 24px | same |
| tdOdd `<td>` | font-weight | 400 | same |
| tdOdd `<td>` | color | rgb(0, 0, 0) | same |
| tdOdd `<td>` | background | rgba(0, 0, 0, 0) | same |
| tdOdd `<td>` | border | none | **—** |
| tdOdd `<td>` | border-width | — | **1px** |
| tdOdd `<td>` | border-style | — | **solid** |
| tdOdd `<td>` | border-color | — | **rgba(0, 0, 0, 0)** |
| tdOdd `<td>` | border-radius | 0px | same |
| tdOdd `<td>` | padding | 1px | **8px** |
| tdOdd `<td>` | margin | 0px | same |
| tdOdd `<td>` | width | 187.328px | **216.328px** |
| tdOdd `<td>` | height | 26px | **42px** |
| tdOdd `<td>` | text-decoration | none | same |
| tdOdd `<td>` | vertical-align | middle | same |
| tdOdd `<td>` | box | 187.3x26 | 216.3x42 |
| tdOdd `<td>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| tdEven `<td>` | display | table-cell | same |
| tdEven `<td>` | font-family | "Times New Roman" | same |
| tdEven `<td>` | font-size | 16px | same |
| tdEven `<td>` | line-height | 24px | same |
| tdEven `<td>` | font-weight | 400 | same |
| tdEven `<td>` | color | rgb(0, 0, 0) | same |
| tdEven `<td>` | background | rgba(0, 0, 0, 0) | same |
| tdEven `<td>` | border | none | **—** |
| tdEven `<td>` | border-width | — | **1px** |
| tdEven `<td>` | border-style | — | **solid** |
| tdEven `<td>` | border-color | — | **rgba(0, 0, 0, 0)** |
| tdEven `<td>` | border-radius | 0px | same |
| tdEven `<td>` | padding | 1px | **8px** |
| tdEven `<td>` | margin | 0px | same |
| tdEven `<td>` | width | 187.328px | **216.328px** |
| tdEven `<td>` | height | 26px | **41px** |
| tdEven `<td>` | text-decoration | none | same |
| tdEven `<td>` | vertical-align | middle | same |
| tdEven `<td>` | box | 187.3x26 | 216.3x41 |
| tdEven `<td>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |
| caption `<figcaption>` | display | block | same |
| caption `<figcaption>` | font-family | "Times New Roman" | same |
| caption `<figcaption>` | font-size | 16px | **13px** |
| caption `<figcaption>` | line-height | 24px | **19.5px** |
| caption `<figcaption>` | font-weight | 400 | same |
| caption `<figcaption>` | color | rgb(0, 0, 0) | **rgb(85, 85, 85)** |
| caption `<figcaption>` | background | rgba(0, 0, 0, 0) | same |
| caption `<figcaption>` | border | none | same |
| caption `<figcaption>` | border-radius | 0px | same |
| caption `<figcaption>` | padding | 0px | same |
| caption `<figcaption>` | margin | 0px | same |
| caption `<figcaption>` | width | 570px | **650px** |
| caption `<figcaption>` | height | 24px | **19.5px** |
| caption `<figcaption>` | text-decoration | none | same |
| caption `<figcaption>` | text-align | — | **center** |
| caption `<figcaption>` | box | 570x24 | 650x19.5 |
| caption `<figcaption>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |

### Code / Preformatted / Verse

#### code

Page `/kitchen-sink/`, selector `.wp-block-code`.  
Screenshot: `shots/code.png` (before: `shots-before/code.png`)  

> Browser pre: monospace 13px/19.5px, margin 13px 0, no border/padding/radius, white-space pre (no wrapping). Before: Menlo/Consolas stack 16px, 1px #ccc border, 4px radius, 0.8em 1em padding, wrapping.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<pre>` | display | block | same |
| root `<pre>` | font-family | monospace | **Menlo, Consolas, monaco, monospace** |
| root `<pre>` | font-size | 13px | **16px** |
| root `<pre>` | line-height | 19.5px | **24px** |
| root `<pre>` | font-weight | 400 | same |
| root `<pre>` | color | rgb(0, 0, 0) | same |
| root `<pre>` | background | rgba(0, 0, 0, 0) | same |
| root `<pre>` | border | none | **—** |
| root `<pre>` | border-width | — | **1px** |
| root `<pre>` | border-style | — | **solid** |
| root `<pre>` | border-color | — | **rgb(204, 204, 204)** |
| root `<pre>` | border-radius | 0px | **4px** |
| root `<pre>` | padding | 0px | **12.8px 16px 12.8px 16px** |
| root `<pre>` | margin | 13px 0px 13px 0px | **16px 0px 16px 0px** |
| root `<pre>` | width | 650px | same |
| root `<pre>` | height | 58.5px | **99.5938px** |
| root `<pre>` | text-decoration | none | same |
| root `<pre>` | white-space | pre | same |
| root `<pre>` | box | 650x58.5 | 650x99.6 |
| root `<pre>` | renderedFont | DejaVu Sans Mono (DejaVuSansMono) x35 |  |
| code `<code>` | display | inline | **block** |
| code `<code>` | font-family | monospace | **Menlo, Consolas, monaco, monospace** |
| code `<code>` | font-size | 13px | **16px** |
| code `<code>` | line-height | 19.5px | **24px** |
| code `<code>` | font-weight | 400 | same |
| code `<code>` | color | rgb(0, 0, 0) | same |
| code `<code>` | background | rgba(0, 0, 0, 0) | same |
| code `<code>` | border | none | same |
| code `<code>` | border-radius | 0px | same |
| code `<code>` | padding | 0px | same |
| code `<code>` | margin | 0px | same |
| code `<code>` | text-decoration | none | same |
| code `<code>` | white-space | pre | **break-spaces** |
| code `<code>` | box | 180x54 | 616x72 |
| code `<code>` | renderedFont | DejaVu Sans Mono (DejaVuSansMono) x35 |  |

#### preformatted

Page `/kitchen-sink/`, selector `.wp-block-preformatted`.  
Screenshot: `shots/preformatted.png` (before: `shots-before/preformatted.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<pre>` | display | block | same |
| root `<pre>` | font-family | monospace | same |
| root `<pre>` | font-size | 13px | same |
| root `<pre>` | line-height | 19.5px | same |
| root `<pre>` | font-weight | 400 | same |
| root `<pre>` | color | rgb(0, 0, 0) | same |
| root `<pre>` | background | rgba(0, 0, 0, 0) | same |
| root `<pre>` | border | none | same |
| root `<pre>` | border-radius | 0px | same |
| root `<pre>` | padding | 0px | same |
| root `<pre>` | margin | 13px 0px 13px 0px | same |
| root `<pre>` | width | 650px | same |
| root `<pre>` | height | 39px | same |
| root `<pre>` | text-decoration | none | same |
| root `<pre>` | white-space | pre | **pre-wrap** |
| root `<pre>` | box | 650x39 |  |
| root `<pre>` | renderedFont | DejaVu Sans Mono (DejaVuSansMono) x42 |  |

#### verse

Page `/kitchen-sink/`, selector `.wp-block-verse`.  
Screenshot: `shots/verse.png` (before: `shots-before/verse.png`)  

> Verse is now a browser <pre>: monospace 13px (was the body serif at 16px, pre-wrap).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<pre>` | display | block | same |
| root `<pre>` | font-family | monospace | **"Times New Roman"** |
| root `<pre>` | font-size | 13px | **16px** |
| root `<pre>` | line-height | 19.5px | **24px** |
| root `<pre>` | font-weight | 400 | same |
| root `<pre>` | color | rgb(0, 0, 0) | same |
| root `<pre>` | background | rgba(0, 0, 0, 0) | same |
| root `<pre>` | border | none | same |
| root `<pre>` | border-radius | 0px | same |
| root `<pre>` | padding | 0px | same |
| root `<pre>` | margin | 13px 0px 13px 0px | **16px 0px 16px 0px** |
| root `<pre>` | width | 650px | same |
| root `<pre>` | height | 39px | **48px** |
| root `<pre>` | text-decoration | none | same |
| root `<pre>` | white-space | pre | **pre-wrap** |
| root `<pre>` | box | 650x39 | 650x48 |
| root `<pre>` | renderedFont | DejaVu Sans Mono (DejaVuSansMono) x30 | Liberation Serif (LiberationSerif) x30 |

### Separator / Spacer

#### separator

Page `/kitchen-sink/`, selector `hr.wp-block-separator:not(.is-style-wide):not(.is-style-dots)`.  
Screenshot: `shots/separator.png` (before: `shots-before/separator.png`)  

> Browser <hr>: full content width, 1px inset grey (#808080) border (2px tall), margin 8px 0. Before: 100px-wide (centred) 2px solid bottom border.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<hr>` | display | block | same |
| root `<hr>` | font-family | "Times New Roman" | same |
| root `<hr>` | font-size | 16px | same |
| root `<hr>` | line-height | 24px | same |
| root `<hr>` | font-weight | 400 | same |
| root `<hr>` | color | rgb(128, 128, 128) | same |
| root `<hr>` | background | rgba(0, 0, 0, 0) | same |
| root `<hr>` | border-width | 1px | **0px 0px 2px 0px** |
| root `<hr>` | border-style | inset | **none none solid none** |
| root `<hr>` | border-color | rgb(128, 128, 128) | same |
| root `<hr>` | border-radius | 0px | same |
| root `<hr>` | padding | 0px | same |
| root `<hr>` | margin | 8px 0px 8px 0px | **8px 275px 8px 275px** |
| root `<hr>` | width | 650px | **100px** |
| root `<hr>` | height | 2px | same |
| root `<hr>` | text-decoration | none | same |
| root `<hr>` | box | 650x2 | 100x2 |

#### separator-wide-legacy-class

Page `/kitchen-sink/`, selector `hr.wp-block-separator.is-style-wide`.  
Screenshot: `shots/separator-wide-legacy-class.png` (before: `shots-before/separator-wide-legacy-class.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<hr>` | display | block | same |
| root `<hr>` | font-family | "Times New Roman" | same |
| root `<hr>` | font-size | 16px | same |
| root `<hr>` | line-height | 24px | same |
| root `<hr>` | font-weight | 400 | same |
| root `<hr>` | color | rgb(128, 128, 128) | same |
| root `<hr>` | background | rgba(0, 0, 0, 0) | same |
| root `<hr>` | border-width | 1px | **0px 0px 2px 0px** |
| root `<hr>` | border-style | inset | **none none solid none** |
| root `<hr>` | border-color | rgb(128, 128, 128) | same |
| root `<hr>` | border-radius | 0px | same |
| root `<hr>` | padding | 0px | same |
| root `<hr>` | margin | 8px 0px 8px 0px | same |
| root `<hr>` | width | 650px | same |
| root `<hr>` | height | 2px | same |
| root `<hr>` | text-decoration | none | same |
| root `<hr>` | box | 650x2 |  |

#### separator-dots-legacy-class

Page `/kitchen-sink/`, selector `hr.wp-block-separator.is-style-dots`.  
Screenshot: `shots/separator-dots-legacy-class.png` (before: `shots-before/separator-dots-legacy-class.png`)  

> Legacy `is-style-dots` keeps core's centred "···" pseudo-content and no border.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<hr>` | display | block | same |
| root `<hr>` | font-family | "Times New Roman" | same |
| root `<hr>` | font-size | 16px | same |
| root `<hr>` | line-height | 16px | same |
| root `<hr>` | font-weight | 400 | same |
| root `<hr>` | color | rgb(128, 128, 128) | same |
| root `<hr>` | background | rgba(0, 0, 0, 0) | same |
| root `<hr>` | border | none | same |
| root `<hr>` | border-radius | 0px | same |
| root `<hr>` | padding | 0px | same |
| root `<hr>` | margin | 8px 0px 8px 0px | same |
| root `<hr>` | width | 650px | same |
| root `<hr>` | height | 24px | same |
| root `<hr>` | text-decoration | none | same |
| root `<hr>` | text-align | center | same |
| root `<hr>` | box | 650x24 |  |
| root `<hr>` | renderedFont | Liberation Serif (LiberationSerif) x3 |  |

#### spacer

Page `/kitchen-sink/`, selector `.wp-block-spacer`.  
Screenshot: `shots/spacer.png` (before: `shots-before/spacer.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 40px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x40 |  |

### File

#### file

Page `/neutrality-scratch/`, selector `.wp-block-file`.  
Screenshot: `shots/file.png` (before: `shots-before/file.png`)  

> Filename link + "Download" link side by side as plain inline links (button is a blue underlined link with no gap). Before: 0.8em text, dark pill Download button.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | **12.8px** |
| root `<div>` | line-height | 24px | **19.2px** |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | **0px 0px 19.2px 0px** |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | **40.25px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x24 | 650x40.3 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | **12.8px** |
| link `<a>` | line-height | 24px | **19.2px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 33.3x17 | 26.7x14 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| button `<a>` | display | inline | **inline-block** |
| button `<a>` | font-family | "Times New Roman" | same |
| button `<a>` | font-size | 16px | **12.8px** |
| button `<a>` | line-height | 24px | **19.2px** |
| button `<a>` | font-weight | 400 | same |
| button `<a>` | color | rgb(0, 0, 238) | **rgb(255, 255, 255)** |
| button `<a>` | background | rgba(0, 0, 0, 0) | **rgb(50, 55, 60)** |
| button `<a>` | border | none | same |
| button `<a>` | border-radius | 0px | **25.6px** |
| button `<a>` | padding | 0px | **10.5376px 19.0624px 10.5376px 19.0624px** |
| button `<a>` | margin | 0px | **0px 0px 0px 9.6px** |
| button `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| button `<a>` | cursor | pointer | same |
| button `<a>` | box | 66.7x17 | 91.4x40.3 |
| button `<a>` | renderedFont | Liberation Serif (LiberationSerif) x8 |  |

### Latest posts / Latest comments

#### latest-posts-scratch

Page `/neutrality-scratch/`, selector `.wp-block-latest-posts`.  
Screenshot: `shots/latest-posts-scratch.png` (before: `shots-before/latest-posts-scratch.png`)  

> Plain <ul>: disc bullets, 40px indent; date inline after title at body size.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 288px | **441.5px** |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | **none outside** |
| root `<ul>` | box | 650x288 | 650x441.5 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 48px | **75.5px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x48 | 650x75.5 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x137 | Liberation Serif (LiberationSerif) x135 |
| title `<a>` | display | inline | same |
| title `<a>` | font-family | "Times New Roman" | same |
| title `<a>` | font-size | 16px | same |
| title `<a>` | line-height | 24px | same |
| title `<a>` | font-weight | 400 | same |
| title `<a>` | color | rgb(0, 0, 238) | same |
| title `<a>` | background | rgba(0, 0, 0, 0) | same |
| title `<a>` | border | none | same |
| title `<a>` | border-radius | 0px | same |
| title `<a>` | padding | 0px | same |
| title `<a>` | margin | 0px | same |
| title `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| title `<a>` | cursor | pointer | same |
| title `<a>` | box | 179.1x17 |  |
| title `<a>` | renderedFont | Liberation Serif (LiberationSerif) x26 |  |
| date `<time>` | display | inline | **block** |
| date `<time>` | font-family | "Times New Roman" | same |
| date `<time>` | font-size | 16px | **13px** |
| date `<time>` | line-height | 24px | **19.5px** |
| date `<time>` | font-weight | 400 | same |
| date `<time>` | color | rgb(0, 0, 0) | same |
| date `<time>` | background | rgba(0, 0, 0, 0) | same |
| date `<time>` | border | none | same |
| date `<time>` | border-radius | 0px | same |
| date `<time>` | padding | 0px | same |
| date `<time>` | margin | 0px | same |
| date `<time>` | text-decoration | none | same |
| date `<time>` | box | 109.8x17 | 650x19.5 |
| date `<time>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| excerpt `<div>` | display | block | same |
| excerpt `<div>` | font-family | "Times New Roman" | same |
| excerpt `<div>` | font-size | 16px | same |
| excerpt `<div>` | line-height | 24px | same |
| excerpt `<div>` | font-weight | 400 | same |
| excerpt `<div>` | color | rgb(0, 0, 0) | same |
| excerpt `<div>` | background | rgba(0, 0, 0, 0) | same |
| excerpt `<div>` | border | none | same |
| excerpt `<div>` | border-radius | 0px | same |
| excerpt `<div>` | padding | 0px | same |
| excerpt `<div>` | margin | 0px | **8px 0px 16px 0px** |
| excerpt `<div>` | width | 610px | **650px** |
| excerpt `<div>` | height | 24px | same |
| excerpt `<div>` | text-decoration | none | same |
| excerpt `<div>` | box | 610x24 | 650x24 |
| excerpt `<div>` | renderedFont | Liberation Serif (LiberationSerif) x93 |  |
| image | — | not present | |

#### latest-posts

Page `/figspec-extra/`, selector `.wp-block-latest-posts`.  
Screenshot: `shots/latest-posts.png` (before: `shots-before/latest-posts.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 216px | **189px** |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | **none outside** |
| root `<ul>` | box | 650x216 | 650x189 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 72px | **63px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x72 | 650x63 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x60 | Liberation Serif (LiberationSerif) x58 |
| title `<a>` | display | inline | same |
| title `<a>` | font-family | "Times New Roman" | same |
| title `<a>` | font-size | 16px | same |
| title `<a>` | line-height | 24px | same |
| title `<a>` | font-weight | 400 | same |
| title `<a>` | color | rgb(0, 0, 238) | same |
| title `<a>` | background | rgba(0, 0, 0, 0) | same |
| title `<a>` | border | none | same |
| title `<a>` | border-radius | 0px | same |
| title `<a>` | padding | 0px | same |
| title `<a>` | margin | 0px | same |
| title `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| title `<a>` | cursor | pointer | same |
| title `<a>` | box | 179.1x17 |  |
| title `<a>` | renderedFont | Liberation Serif (LiberationSerif) x26 |  |
| author `<div>` | display | block | same |
| author `<div>` | font-family | "Times New Roman" | same |
| author `<div>` | font-size | 16px | **13px** |
| author `<div>` | line-height | 24px | **19.5px** |
| author `<div>` | font-weight | 400 | same |
| author `<div>` | color | rgb(0, 0, 0) | same |
| author `<div>` | background | rgba(0, 0, 0, 0) | same |
| author `<div>` | border | none | same |
| author `<div>` | border-radius | 0px | same |
| author `<div>` | padding | 0px | same |
| author `<div>` | margin | 0px | same |
| author `<div>` | width | 610px | **650px** |
| author `<div>` | height | 24px | **19.5px** |
| author `<div>` | text-decoration | none | same |
| author `<div>` | box | 610x24 | 650x19.5 |
| author `<div>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| date `<time>` | display | inline | **block** |
| date `<time>` | font-family | "Times New Roman" | same |
| date `<time>` | font-size | 16px | **13px** |
| date `<time>` | line-height | 24px | **19.5px** |
| date `<time>` | font-weight | 400 | same |
| date `<time>` | color | rgb(0, 0, 0) | same |
| date `<time>` | background | rgba(0, 0, 0, 0) | same |
| date `<time>` | border | none | same |
| date `<time>` | border-radius | 0px | same |
| date `<time>` | padding | 0px | same |
| date `<time>` | margin | 0px | same |
| date `<time>` | text-decoration | none | same |
| date `<time>` | box | 109.8x17 | 650x19.5 |
| date `<time>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |

#### latest-comments

Page `/neutrality-scratch/`, selector `.wp-block-latest-comments`.  
Screenshot: `shots/latest-comments.png` (before: `shots-before/latest-comments.png`)  

> Plain <ol>: decimal markers, 40px indent; meta line + excerpt paragraph at body size.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ol>` | display | block | same |
| root `<ol>` | font-family | "Times New Roman" | same |
| root `<ol>` | font-size | 16px | same |
| root `<ol>` | line-height | 24px | **28.8px** |
| root `<ol>` | font-weight | 400 | same |
| root `<ol>` | color | rgb(0, 0, 0) | same |
| root `<ol>` | background | rgba(0, 0, 0, 0) | same |
| root `<ol>` | border | none | same |
| root `<ol>` | border-radius | 0px | same |
| root `<ol>` | padding | 0px 0px 0px 40px | **0px** |
| root `<ol>` | margin | 16px 0px 16px 0px | same |
| root `<ol>` | width | 650px | same |
| root `<ol>` | height | 128px | **180.812px** |
| root `<ol>` | text-decoration | none | same |
| root `<ol>` | list-style | decimal outside | same |
| root `<ol>` | box | 650x128 | 650x180.8 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | **28.8px** |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | **0px 0px 16px 0px** |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 64px | **80.6094px** |
| li `<li>` | min-height | — | **36px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | decimal outside | **none outside** |
| li `<li>` | box | 610x64 | 650x80.6 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x3 |  |
| meta `<footer>` | display | block | same |
| meta `<footer>` | font-family | "Times New Roman" | same |
| meta `<footer>` | font-size | 16px | same |
| meta `<footer>` | line-height | 24px | **28.8px** |
| meta `<footer>` | font-weight | 400 | same |
| meta `<footer>` | color | rgb(0, 0, 0) | same |
| meta `<footer>` | background | rgba(0, 0, 0, 0) | same |
| meta `<footer>` | border | none | same |
| meta `<footer>` | border-radius | 0px | same |
| meta `<footer>` | padding | 0px | same |
| meta `<footer>` | margin | 0px | **0px 0px 0px 52px** |
| meta `<footer>` | width | 610px | **598px** |
| meta `<footer>` | height | 24px | **50.3906px** |
| meta `<footer>` | text-decoration | none | same |
| meta `<footer>` | box | 610x24 | 598x50.4 |
| meta `<footer>` | renderedFont | Liberation Serif (LiberationSerif) x59 |  |
| author `<span>` | display | inline | same |
| author `<span>` | font-family | "Times New Roman" | same |
| author `<span>` | font-size | 16px | same |
| author `<span>` | line-height | 24px | **28.8px** |
| author `<span>` | font-weight | 400 | same |
| author `<span>` | color | rgb(0, 0, 0) | same |
| author `<span>` | background | rgba(0, 0, 0, 0) | same |
| author `<span>` | border | none | same |
| author `<span>` | border-radius | 0px | same |
| author `<span>` | padding | 0px | same |
| author `<span>` | margin | 0px | same |
| author `<span>` | text-decoration | none | same |
| author `<span>` | box | 88.4x17 |  |
| author `<span>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | **28.8px** |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 179.1x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x26 |  |
| date `<time>` | display | inline | **block** |
| date `<time>` | font-family | "Times New Roman" | same |
| date `<time>` | font-size | 16px | **12px** |
| date `<time>` | line-height | 24px | **21.6px** |
| date `<time>` | font-weight | 400 | same |
| date `<time>` | color | rgb(0, 0, 0) | same |
| date `<time>` | background | rgba(0, 0, 0, 0) | same |
| date `<time>` | border | none | same |
| date `<time>` | border-radius | 0px | same |
| date `<time>` | padding | 0px | same |
| date `<time>` | margin | 0px | same |
| date `<time>` | text-decoration | none | same |
| date `<time>` | box | 109.8x17 | 598x21.6 |
| date `<time>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| excerptP `<p>` | display | block | same |
| excerptP `<p>` | font-family | "Times New Roman" | same |
| excerptP `<p>` | font-size | 16px | **14px** |
| excerptP `<p>` | line-height | 24px | **25.2px** |
| excerptP `<p>` | font-weight | 400 | same |
| excerptP `<p>` | color | rgb(0, 0, 0) | same |
| excerptP `<p>` | background | rgba(0, 0, 0, 0) | same |
| excerptP `<p>` | border | none | same |
| excerptP `<p>` | border-radius | 0px | same |
| excerptP `<p>` | padding | 0px | same |
| excerptP `<p>` | margin | 16px 0px 0px 0px | **5.04px 0px 19.6px 0px** |
| excerptP `<p>` | width | 610px | **598px** |
| excerptP `<p>` | height | 24px | **25.1875px** |
| excerptP `<p>` | text-decoration | none | same |
| excerptP `<p>` | box | 610x24 | 598x25.2 |
| excerptP `<p>` | renderedFont | Liberation Serif (LiberationSerif) x46 |  |

### Query loop / Post template

#### query-loop

Page `/kitchen-sink/`, selector `main .entry-content .wp-block-query, main .wp-block-post-content .wp-block-query`.  
Screenshot: `shots/query-loop.png` (before: `shots-before/query-loop.png`)  

> Post template is a real <ul>: disc bullets, 40px indent, margin 16px 0; post title links underlined (black: links without a link class inherit currentColor).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 382.172px | **267.172px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x382.2 | 650x267.2 |
| postTemplate `<ul>` | display | block | same |
| postTemplate `<ul>` | font-family | "Times New Roman" | same |
| postTemplate `<ul>` | font-size | 16px | same |
| postTemplate `<ul>` | line-height | 24px | same |
| postTemplate `<ul>` | font-weight | 400 | same |
| postTemplate `<ul>` | color | rgb(0, 0, 0) | same |
| postTemplate `<ul>` | background | rgba(0, 0, 0, 0) | same |
| postTemplate `<ul>` | border | none | same |
| postTemplate `<ul>` | border-radius | 0px | same |
| postTemplate `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| postTemplate `<ul>` | margin | 16px 0px 16px 0px | **0px** |
| postTemplate `<ul>` | width | 650px | same |
| postTemplate `<ul>` | height | 342.172px | **243.172px** |
| postTemplate `<ul>` | max-width | 100% | same |
| postTemplate `<ul>` | text-decoration | none | same |
| postTemplate `<ul>` | list-style | disc outside | **none outside** |
| postTemplate `<ul>` | box | 650x342.2 | 650x243.2 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 85.5781px | **68.5781px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x85.6 | 650x68.6 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| title `<h3>` | display | block | same |
| title `<h3>` | font-family | "Times New Roman" | same |
| title `<h3>` | font-size | 18.72px | same |
| title `<h3>` | line-height | 20.592px | same |
| title `<h3>` | font-weight | 700 | same |
| title `<h3>` | color | rgb(0, 0, 0) | same |
| title `<h3>` | background | rgba(0, 0, 0, 0) | same |
| title `<h3>` | border | none | same |
| title `<h3>` | border-radius | 0px | same |
| title `<h3>` | padding | 0px | same |
| title `<h3>` | margin | 18.72px 0px 0px 0px | same |
| title `<h3>` | width | 610px | **650px** |
| title `<h3>` | height | 20.5781px | same |
| title `<h3>` | text-decoration | none | same |
| title `<h3>` | box | 610x20.6 | 650x20.6 |
| title `<h3>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |
| titleLink `<a>` | display | inline | same |
| titleLink `<a>` | font-family | "Times New Roman" | same |
| titleLink `<a>` | font-size | 18.72px | same |
| titleLink `<a>` | line-height | 20.592px | same |
| titleLink `<a>` | font-weight | 700 | same |
| titleLink `<a>` | color | rgb(0, 0, 0) | same |
| titleLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| titleLink `<a>` | border | none | same |
| titleLink `<a>` | border-radius | 0px | same |
| titleLink `<a>` | padding | 0px | same |
| titleLink `<a>` | margin | 0px | same |
| titleLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| titleLink `<a>` | cursor | pointer | same |
| titleLink `<a>` | box | 222.5x21 |  |
| titleLink `<a>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |
| date `<div>` | display | block | same |
| date `<div>` | font-family | "Times New Roman" | same |
| date `<div>` | font-size | 16px | same |
| date `<div>` | line-height | 24px | same |
| date `<div>` | font-weight | 400 | same |
| date `<div>` | color | rgb(0, 0, 0) | same |
| date `<div>` | background | rgba(0, 0, 0, 0) | same |
| date `<div>` | border | none | same |
| date `<div>` | border-radius | 0px | same |
| date `<div>` | padding | 0px | same |
| date `<div>` | margin | 0px | same |
| date `<div>` | width | 610px | **650px** |
| date `<div>` | height | 24px | same |
| date `<div>` | text-decoration | none | same |
| date `<div>` | box | 610x24 | 650x24 |
| date `<div>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| excerpt `<div>` | display | block | same |
| excerpt `<div>` | font-family | "Times New Roman" | same |
| excerpt `<div>` | font-size | 16px | same |
| excerpt `<div>` | line-height | 24px | same |
| excerpt `<div>` | font-weight | 400 | same |
| excerpt `<div>` | color | rgb(0, 0, 0) | same |
| excerpt `<div>` | background | rgba(0, 0, 0, 0) | same |
| excerpt `<div>` | border | none | same |
| excerpt `<div>` | border-radius | 0px | same |
| excerpt `<div>` | padding | 0px | same |
| excerpt `<div>` | margin | 0px | same |
| excerpt `<div>` | width | 610px | **650px** |
| excerpt `<div>` | height | 24px | same |
| excerpt `<div>` | text-decoration | none | same |
| excerpt `<div>` | box | 610x24 | 650x24 |
| excerpt `<div>` | renderedFont | Liberation Serif (LiberationSerif) x93 |  |
| excerptP `<p>` | display | block | same |
| excerptP `<p>` | font-family | "Times New Roman" | same |
| excerptP `<p>` | font-size | 16px | same |
| excerptP `<p>` | line-height | 24px | same |
| excerptP `<p>` | font-weight | 400 | same |
| excerptP `<p>` | color | rgb(0, 0, 0) | same |
| excerptP `<p>` | background | rgba(0, 0, 0, 0) | same |
| excerptP `<p>` | border | none | same |
| excerptP `<p>` | border-radius | 0px | same |
| excerptP `<p>` | padding | 0px | same |
| excerptP `<p>` | margin | 16px 0px 0px 0px | **0px** |
| excerptP `<p>` | width | 610px | **650px** |
| excerptP `<p>` | height | 24px | same |
| excerptP `<p>` | text-decoration | none | same |
| excerptP `<p>` | box | 610x24 | 650x24 |
| excerptP `<p>` | renderedFont | Liberation Serif (LiberationSerif) x93 |  |
| pagination `<nav>` | display | flex | same |
| pagination `<nav>` | font-family | "Times New Roman" | same |
| pagination `<nav>` | font-size | 16px | same |
| pagination `<nav>` | line-height | 24px | same |
| pagination `<nav>` | font-weight | 400 | same |
| pagination `<nav>` | color | rgb(0, 0, 0) | same |
| pagination `<nav>` | background | rgba(0, 0, 0, 0) | same |
| pagination `<nav>` | border | none | same |
| pagination `<nav>` | border-radius | 0px | same |
| pagination `<nav>` | padding | 0px | same |
| pagination `<nav>` | margin | 0px | same |
| pagination `<nav>` | gap | 8px | same |
| pagination `<nav>` | width | 650px | same |
| pagination `<nav>` | height | 24px | same |
| pagination `<nav>` | text-decoration | none | same |
| pagination `<nav>` | flex-direction | row | same |
| pagination `<nav>` | align-items | center | same |
| pagination `<nav>` | justify-content | normal | same |
| pagination `<nav>` | flex-wrap | wrap | same |
| pagination `<nav>` | box | 650x24 |  |
| pagination `<nav>` | renderedFont | Liberation Serif (LiberationSerif) x12 |  |
| pageNumbers `<div>` | display | block | same |
| pageNumbers `<div>` | font-family | "Times New Roman" | same |
| pageNumbers `<div>` | font-size | 16px | same |
| pageNumbers `<div>` | line-height | 24px | same |
| pageNumbers `<div>` | font-weight | 400 | same |
| pageNumbers `<div>` | color | rgb(0, 0, 0) | same |
| pageNumbers `<div>` | background | rgba(0, 0, 0, 0) | same |
| pageNumbers `<div>` | border | none | same |
| pageNumbers `<div>` | border-radius | 0px | same |
| pageNumbers `<div>` | padding | 0px | same |
| pageNumbers `<div>` | margin | 0px | same |
| pageNumbers `<div>` | width | 44px | same |
| pageNumbers `<div>` | height | 24px | same |
| pageNumbers `<div>` | text-decoration | none | same |
| pageNumbers `<div>` | box | 44x24 |  |
| pageNumbers `<div>` | renderedFont | Liberation Serif (LiberationSerif) x7 |  |
| pageNumber `<span>` | display | inline | same |
| pageNumber `<span>` | font-family | "Times New Roman" | same |
| pageNumber `<span>` | font-size | 16px | same |
| pageNumber `<span>` | line-height | 24px | same |
| pageNumber `<span>` | font-weight | 400 | same |
| pageNumber `<span>` | color | rgb(0, 0, 0) | same |
| pageNumber `<span>` | background | rgba(0, 0, 0, 0) | same |
| pageNumber `<span>` | border | none | same |
| pageNumber `<span>` | border-radius | 0px | same |
| pageNumber `<span>` | padding | 0px | same |
| pageNumber `<span>` | margin | 0px | same |
| pageNumber `<span>` | text-decoration | none | same |
| pageNumber `<span>` | box | 8x17 |  |
| pageNumber `<span>` | renderedFont | Liberation Serif (LiberationSerif) x1 |  |
| next `<a>` | display | block | same |
| next `<a>` | font-family | "Times New Roman" | same |
| next `<a>` | font-size | 16px | same |
| next `<a>` | line-height | 24px | same |
| next `<a>` | font-weight | 400 | same |
| next `<a>` | color | rgb(0, 0, 238) | same |
| next `<a>` | background | rgba(0, 0, 0, 0) | same |
| next `<a>` | border | none | same |
| next `<a>` | border-radius | 0px | same |
| next `<a>` | padding | 0px | same |
| next `<a>` | margin | 0px | same |
| next `<a>` | width | 66.2031px | same |
| next `<a>` | height | 24px | same |
| next `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| next `<a>` | cursor | pointer | same |
| next `<a>` | box | 66.2x24 |  |
| next `<a>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |

#### query-loop-scratch

Page `/neutrality-scratch/`, selector `.wp-block-query`.  
Screenshot: `shots/query-loop-scratch.png` (before: `shots-before/query-loop-scratch.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 184.688px | **168.688px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x184.7 | 650x168.7 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 50.3906px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x50.4 | 650x50.4 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x11 | Liberation Serif (LiberationSerif) x9 |
| titleLink `<a>` | display | inline | same |
| titleLink `<a>` | font-family | "Times New Roman" | same |
| titleLink `<a>` | font-size | 24px | same |
| titleLink `<a>` | line-height | 26.4px | same |
| titleLink `<a>` | font-weight | 700 | same |
| titleLink `<a>` | color | rgb(0, 0, 0) | same |
| titleLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| titleLink `<a>` | border | none | same |
| titleLink `<a>` | border-radius | 0px | same |
| titleLink `<a>` | padding | 0px | same |
| titleLink `<a>` | margin | 0px | same |
| titleLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| titleLink `<a>` | cursor | pointer | same |
| titleLink `<a>` | box | 285.5x26 |  |
| titleLink `<a>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |
| image | — | not present | |
| terms `<div>` | display | block | same |
| terms `<div>` | font-family | "Times New Roman" | same |
| terms `<div>` | font-size | 16px | same |
| terms `<div>` | line-height | 24px | same |
| terms `<div>` | font-weight | 400 | same |
| terms `<div>` | color | rgb(0, 0, 0) | same |
| terms `<div>` | background | rgba(0, 0, 0, 0) | same |
| terms `<div>` | border | none | same |
| terms `<div>` | border-radius | 0px | same |
| terms `<div>` | padding | 0px | same |
| terms `<div>` | margin | 0px | same |
| terms `<div>` | width | 610px | **650px** |
| terms `<div>` | height | 24px | same |
| terms `<div>` | text-decoration | none | same |
| terms `<div>` | box | 610x24 | 650x24 |
| terms `<div>` | renderedFont | Liberation Serif (LiberationSerif) x14 |  |
| termsLink `<a>` | display | inline | same |
| termsLink `<a>` | font-family | "Times New Roman" | same |
| termsLink `<a>` | font-size | 16px | same |
| termsLink `<a>` | line-height | 24px | same |
| termsLink `<a>` | font-weight | 400 | same |
| termsLink `<a>` | color | rgb(0, 0, 0) | same |
| termsLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| termsLink `<a>` | border | none | same |
| termsLink `<a>` | border-radius | 0px | same |
| termsLink `<a>` | padding | 0px | same |
| termsLink `<a>` | margin | 0px | same |
| termsLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| termsLink `<a>` | cursor | pointer | same |
| termsLink `<a>` | box | 34.7x17 |  |
| termsLink `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| readMore `<a>` | display | inline | **block** |
| readMore `<a>` | font-family | "Times New Roman" | same |
| readMore `<a>` | font-size | 16px | same |
| readMore `<a>` | line-height | 24px | same |
| readMore `<a>` | font-weight | 400 | same |
| readMore `<a>` | color | rgb(0, 0, 238) | same |
| readMore `<a>` | background | rgba(0, 0, 0, 0) | same |
| readMore `<a>` | border | none | same |
| readMore `<a>` | border-radius | 0px | same |
| readMore `<a>` | padding | 0px | same |
| readMore `<a>` | margin | 0px | same |
| readMore `<a>` | width | fit-content | **69.75px** |
| readMore `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | **none** |
| readMore `<a>` | cursor | pointer | same |
| readMore `<a>` | box | 69.8x17 | 69.8x24 |
| readMore `<a>` | renderedFont | Liberation Serif (LiberationSerif) x33 |  |

#### blog-index-post-template

Page `/blog/`, selector `main .wp-block-query`.  
Screenshot: `shots/blog-index-post-template.png` (before: `shots-before/blog-index-post-template.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px 315px 0px 315px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 619.578px | **475.578px** |
| root `<div>` | max-width | 650px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x619.6 | 650x475.6 |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 90.3906px | **74.3906px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x90.4 | 650x74.4 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| title `<h2>` | display | block | same |
| title `<h2>` | font-family | "Times New Roman" | same |
| title `<h2>` | font-size | 24px | same |
| title `<h2>` | line-height | 26.4px | same |
| title `<h2>` | font-weight | 700 | same |
| title `<h2>` | color | rgb(0, 0, 0) | same |
| title `<h2>` | background | rgba(0, 0, 0, 0) | same |
| title `<h2>` | border | none | same |
| title `<h2>` | border-radius | 0px | same |
| title `<h2>` | padding | 0px | same |
| title `<h2>` | margin | 19.92px 0px 0px 0px | same |
| title `<h2>` | width | 610px | **650px** |
| title `<h2>` | height | 26.3906px | same |
| title `<h2>` | text-decoration | none | same |
| title `<h2>` | box | 610x26.4 | 650x26.4 |
| title `<h2>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |
| titleLink `<a>` | display | inline | same |
| titleLink `<a>` | font-family | "Times New Roman" | same |
| titleLink `<a>` | font-size | 24px | same |
| titleLink `<a>` | line-height | 26.4px | same |
| titleLink `<a>` | font-weight | 700 | same |
| titleLink `<a>` | color | rgb(0, 0, 0) | same |
| titleLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| titleLink `<a>` | border | none | same |
| titleLink `<a>` | border-radius | 0px | same |
| titleLink `<a>` | padding | 0px | same |
| titleLink `<a>` | margin | 0px | same |
| titleLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| titleLink `<a>` | cursor | pointer | same |
| titleLink `<a>` | box | 285.5x26 |  |
| titleLink `<a>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |
| date `<div>` | display | block | same |
| date `<div>` | font-family | "Times New Roman" | same |
| date `<div>` | font-size | 16px | same |
| date `<div>` | line-height | 24px | same |
| date `<div>` | font-weight | 400 | same |
| date `<div>` | color | rgb(0, 0, 0) | same |
| date `<div>` | background | rgba(0, 0, 0, 0) | same |
| date `<div>` | border | none | same |
| date `<div>` | border-radius | 0px | same |
| date `<div>` | padding | 0px | same |
| date `<div>` | margin | 0px | same |
| date `<div>` | width | 610px | **650px** |
| date `<div>` | height | 24px | same |
| date `<div>` | text-decoration | none | same |
| date `<div>` | box | 610x24 | 650x24 |
| date `<div>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| pagination `<nav>` | display | flex | same |
| pagination `<nav>` | font-family | "Times New Roman" | same |
| pagination `<nav>` | font-size | 16px | same |
| pagination `<nav>` | line-height | 24px | same |
| pagination `<nav>` | font-weight | 400 | same |
| pagination `<nav>` | color | rgb(0, 0, 0) | same |
| pagination `<nav>` | background | rgba(0, 0, 0, 0) | same |
| pagination `<nav>` | border | none | same |
| pagination `<nav>` | border-radius | 0px | same |
| pagination `<nav>` | padding | 0px | same |
| pagination `<nav>` | margin | 0px | same |
| pagination `<nav>` | gap | 8px | same |
| pagination `<nav>` | width | 650px | same |
| pagination `<nav>` | height | 24px | same |
| pagination `<nav>` | text-decoration | none | same |
| pagination `<nav>` | flex-direction | row | same |
| pagination `<nav>` | align-items | center | same |
| pagination `<nav>` | justify-content | normal | same |
| pagination `<nav>` | flex-wrap | wrap | same |
| pagination `<nav>` | box | 650x24 |  |
| pagination `<nav>` | renderedFont | Liberation Serif (LiberationSerif) x11 |  |

#### search-results

Page `/?s=fixture`, selector `main`.  
Screenshot: `shots/search-results.png` (before: `shots-before/search-results.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<main>` | display | block | same |
| root `<main>` | position | relative | same |
| root `<main>` | font-family | "Times New Roman" | same |
| root `<main>` | font-size | 16px | same |
| root `<main>` | line-height | 24px | same |
| root `<main>` | font-weight | 400 | same |
| root `<main>` | color | rgb(0, 0, 0) | same |
| root `<main>` | background | rgba(0, 0, 0, 0) | same |
| root `<main>` | border | none | same |
| root `<main>` | border-radius | 0px | same |
| root `<main>` | padding | 0px | same |
| root `<main>` | margin | 0px | same |
| root `<main>` | width | 1280px | same |
| root `<main>` | height | 722.266px | **604.016px** |
| root `<main>` | text-decoration | none | same |
| root `<main>` | box | 1280x722.3 | 1280x604 |
| root `<main>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x29 |  |
| title `<h1>` | display | block | same |
| title `<h1>` | font-family | "Times New Roman" | same |
| title `<h1>` | font-size | 32px | same |
| title `<h1>` | line-height | 35.2px | same |
| title `<h1>` | font-weight | 700 | same |
| title `<h1>` | color | rgb(0, 0, 0) | same |
| title `<h1>` | background | rgba(0, 0, 0, 0) | same |
| title `<h1>` | border | none | same |
| title `<h1>` | border-radius | 0px | same |
| title `<h1>` | padding | 0px | same |
| title `<h1>` | margin | 21.44px 315px 0px 315px | same |
| title `<h1>` | width | 650px | same |
| title `<h1>` | height | 35.1875px | same |
| title `<h1>` | max-width | 650px | same |
| title `<h1>` | text-decoration | none | same |
| title `<h1>` | box | 650x35.2 |  |
| title `<h1>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x29 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 90.3906px | **74.3906px** |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x90.4 | 650x74.4 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| titleLink `<a>` | display | inline | same |
| titleLink `<a>` | font-family | "Times New Roman" | same |
| titleLink `<a>` | font-size | 24px | same |
| titleLink `<a>` | line-height | 26.4px | same |
| titleLink `<a>` | font-weight | 700 | same |
| titleLink `<a>` | color | rgb(0, 0, 0) | same |
| titleLink `<a>` | background | rgba(0, 0, 0, 0) | same |
| titleLink `<a>` | border | none | same |
| titleLink `<a>` | border-radius | 0px | same |
| titleLink `<a>` | padding | 0px | same |
| titleLink `<a>` | margin | 0px | same |
| titleLink `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | **none** |
| titleLink `<a>` | cursor | pointer | same |
| titleLink `<a>` | box | 285.5x26 |  |
| titleLink `<a>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x26 |  |

### Media & Text

#### media-text

Page `/kitchen-sink/`, selector `.wp-block-media-text`.  
Screenshot: `shots/media-text.png` (before: `shots-before/media-text.png`)  

> Grid kept (media 245px / content). Media figure keeps the browser figure margins 16px 40px 0 (pushes image in); content has no 8% padding.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | grid | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 322.25px | **406.25px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x322.3 | 650x406.3 |
| media `<figure>` | display | block | same |
| media `<figure>` | font-family | "Times New Roman" | same |
| media `<figure>` | font-size | 16px | same |
| media `<figure>` | line-height | 24px | same |
| media `<figure>` | font-weight | 400 | same |
| media `<figure>` | color | rgb(0, 0, 0) | same |
| media `<figure>` | background | rgba(0, 0, 0, 0) | same |
| media `<figure>` | border | none | same |
| media `<figure>` | border-radius | 0px | same |
| media `<figure>` | padding | 0px | same |
| media `<figure>` | margin | 16px 40px 0px 40px | **0px** |
| media `<figure>` | width | 245px | **325px** |
| media `<figure>` | height | 306.25px | **406.25px** |
| media `<figure>` | text-decoration | none | same |
| media `<figure>` | box | 245x306.3 | 325x406.3 |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 0) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 0px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 245px | **325px** |
| img `<img>` | height | 306.25px | **406.25px** |
| img `<img>` | max-width | 100% | **—** |
| img `<img>` | vertical-align | — | **middle** |
| img `<img>` | box | 245x306.3 | 325x406.3 |
| content `<div>` | display | block | same |
| content `<div>` | font-family | "Times New Roman" | same |
| content `<div>` | font-size | 16px | same |
| content `<div>` | line-height | 24px | same |
| content `<div>` | font-weight | 400 | same |
| content `<div>` | color | rgb(0, 0, 0) | same |
| content `<div>` | background | rgba(0, 0, 0, 0) | same |
| content `<div>` | border | none | same |
| content `<div>` | border-radius | 0px | same |
| content `<div>` | padding | 0px | **0px 26px 0px 26px** |
| content `<div>` | margin | 0px | same |
| content `<div>` | width | 325px | same |
| content `<div>` | height | 103.297px | **127.297px** |
| content `<div>` | text-decoration | none | same |
| content `<div>` | box | 325x103.3 | 325x127.3 |
| content `<div>` | renderedFont | Liberation Serif (LiberationSerif) x90, Liberation Serif (LiberationSerif-Bold) x14 | Liberation Serif (LiberationSerif) x89, Liberation Serif (LiberationSerif-Bold) x14 |
| heading `<h3>` | display | block | same |
| heading `<h3>` | font-family | "Times New Roman" | same |
| heading `<h3>` | font-size | 18.72px | same |
| heading `<h3>` | line-height | 20.592px | same |
| heading `<h3>` | font-weight | 700 | same |
| heading `<h3>` | color | rgb(0, 0, 0) | same |
| heading `<h3>` | background | rgba(0, 0, 0, 0) | same |
| heading `<h3>` | border | none | same |
| heading `<h3>` | border-radius | 0px | same |
| heading `<h3>` | padding | 0px | same |
| heading `<h3>` | margin | 18.72px 0px 0px 0px | same |
| heading `<h3>` | width | 325px | **273px** |
| heading `<h3>` | height | 20.5781px | same |
| heading `<h3>` | text-decoration | none | same |
| heading `<h3>` | box | 325x20.6 | 273x20.6 |
| heading `<h3>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x14 |  |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | same |
| p `<p>` | line-height | 24px | same |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | same |
| p `<p>` | width | 325px | **273px** |
| p `<p>` | height | 48px | **72px** |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 325x48 | 273x72 |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x90 | Liberation Serif (LiberationSerif) x89 |

### Image / Gallery captions

#### image-caption

Page `/kitchen-sink/`, selector `.wp-block-image:has(figcaption):not(.alignwide)`.  
Screenshot: `shots/image-caption.png` (before: `shots-before/image-caption.png`)  

> Figure has browser margins 16px 40px 0 (indented 40px each side); caption plain 16px black, left, no margin. Before: 13px grey centred caption, figure margin 0 0 1em.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 16px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 404px | **459.328px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | box | 570x404 | 650x459.3 |
| root `<figure>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 0) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 0px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 570px | **649.984px** |
| img `<img>` | height | 380px | **433.328px** |
| img `<img>` | max-width | 100% | same |
| img `<img>` | vertical-align | — | **bottom** |
| img `<img>` | box | 570x380 | 650x433.3 |
| caption `<figcaption>` | display | block | same |
| caption `<figcaption>` | font-family | "Times New Roman" | same |
| caption `<figcaption>` | font-size | 16px | **13px** |
| caption `<figcaption>` | line-height | 24px | **19.5px** |
| caption `<figcaption>` | font-weight | 400 | same |
| caption `<figcaption>` | color | rgb(0, 0, 0) | **rgb(85, 85, 85)** |
| caption `<figcaption>` | background | rgba(0, 0, 0, 0) | same |
| caption `<figcaption>` | border | none | same |
| caption `<figcaption>` | border-radius | 0px | same |
| caption `<figcaption>` | padding | 0px | same |
| caption `<figcaption>` | margin | 0px | **6.5px 0px 13px 0px** |
| caption `<figcaption>` | width | 570px | **650px** |
| caption `<figcaption>` | height | 24px | **19.5px** |
| caption `<figcaption>` | text-decoration | none | same |
| caption `<figcaption>` | text-align | — | **center** |
| caption `<figcaption>` | box | 570x24 | 650x19.5 |
| caption `<figcaption>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |

#### image-rounded-legacy-class

Page `/figspec-extra/`, selector `.wp-block-image.is-style-rounded`.  
Screenshot: `shots/image-rounded-legacy-class.png` (before: `shots-before/image-rounded-legacy-class.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | block | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px 0px 16px 0px** |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 120px | same |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | box | 570x120 | 650x120 |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 0) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 9999px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 120px | same |
| img `<img>` | height | 120px | same |
| img `<img>` | max-width | 100% | same |
| img `<img>` | vertical-align | — | **bottom** |
| img `<img>` | box | 120x120 |  |

#### gallery

Page `/kitchen-sink/`, selector `.wp-block-gallery`.  
Screenshot: `shots/gallery.png` (before: `shots-before/gallery.png`)  

> Gallery grid kept (layout); the gallery figure now has browser figure margins 16px 40px 0.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | flex | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px** |
| root `<figure>` | gap | 8px | same |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 184.672px | **211.344px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | flex-direction | row | same |
| root `<figure>` | align-items | normal | same |
| root `<figure>` | justify-content | normal | same |
| root `<figure>` | flex-wrap | wrap | same |
| root `<figure>` | box | 570x184.7 | 650x211.3 |
| item `<figure>` | display | flex | same |
| item `<figure>` | position | relative | same |
| item `<figure>` | font-family | "Times New Roman" | same |
| item `<figure>` | font-size | 16px | same |
| item `<figure>` | line-height | 24px | same |
| item `<figure>` | font-weight | 400 | same |
| item `<figure>` | color | rgb(0, 0, 0) | same |
| item `<figure>` | background | rgba(0, 0, 0, 0) | same |
| item `<figure>` | border | none | same |
| item `<figure>` | border-radius | 0px | same |
| item `<figure>` | padding | 0px | same |
| item `<figure>` | margin | 0px | same |
| item `<figure>` | width | 184.656px | **211.328px** |
| item `<figure>` | height | 184.672px | **211.344px** |
| item `<figure>` | max-width | 100% | same |
| item `<figure>` | text-decoration | none | same |
| item `<figure>` | flex-direction | column | same |
| item `<figure>` | align-items | normal | same |
| item `<figure>` | justify-content | center | same |
| item `<figure>` | flex-wrap | nowrap | same |
| item `<figure>` | box | 184.7x184.7 | 211.3x211.3 |
| img `<img>` | display | block | same |
| img `<img>` | color | rgb(0, 0, 0) | same |
| img `<img>` | background | rgba(0, 0, 0, 0) | same |
| img `<img>` | border | none | same |
| img `<img>` | border-radius | 0px | same |
| img `<img>` | padding | 0px | same |
| img `<img>` | margin | 0px | same |
| img `<img>` | width | 184.656px | **211.328px** |
| img `<img>` | height | 184.672px | **211.344px** |
| img `<img>` | max-width | 100% | same |
| img `<img>` | object-fit | cover | same |
| img `<img>` | vertical-align | — | **bottom** |
| img `<img>` | box | 184.7x184.7 | 211.3x211.3 |

#### gallery-captions

Page `/figspec-extra/`, selector `.wp-block-gallery`.  
Screenshot: `shots/gallery-captions.png` (before: `shots-before/gallery-captions.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<figure>` | display | flex | same |
| root `<figure>` | font-family | "Times New Roman" | same |
| root `<figure>` | font-size | 16px | same |
| root `<figure>` | line-height | 24px | same |
| root `<figure>` | font-weight | 400 | same |
| root `<figure>` | color | rgb(0, 0, 0) | same |
| root `<figure>` | background | rgba(0, 0, 0, 0) | same |
| root `<figure>` | border | none | same |
| root `<figure>` | border-radius | 0px | same |
| root `<figure>` | padding | 0px | same |
| root `<figure>` | margin | 16px 40px 0px 40px | **0px** |
| root `<figure>` | gap | 8px | same |
| root `<figure>` | width | 570px | **650px** |
| root `<figure>` | height | 313px | **348.5px** |
| root `<figure>` | text-decoration | none | same |
| root `<figure>` | flex-direction | row | same |
| root `<figure>` | align-items | normal | same |
| root `<figure>` | justify-content | normal | same |
| root `<figure>` | flex-wrap | wrap | same |
| root `<figure>` | box | 570x313 | 650x348.5 |
| root `<figure>` | renderedFont | Liberation Serif (LiberationSerif) x15 |  |
| item `<figure>` | display | flex | same |
| item `<figure>` | position | relative | same |
| item `<figure>` | font-family | "Times New Roman" | same |
| item `<figure>` | font-size | 16px | same |
| item `<figure>` | line-height | 24px | same |
| item `<figure>` | font-weight | 400 | same |
| item `<figure>` | color | rgb(0, 0, 0) | same |
| item `<figure>` | background | rgba(0, 0, 0, 0) | same |
| item `<figure>` | border | none | same |
| item `<figure>` | border-radius | 0px | same |
| item `<figure>` | padding | 0px | same |
| item `<figure>` | margin | 0px | same |
| item `<figure>` | width | 281px | **321px** |
| item `<figure>` | height | 281px | **321px** |
| item `<figure>` | max-width | 100% | same |
| item `<figure>` | text-decoration | none | same |
| item `<figure>` | flex-direction | column | same |
| item `<figure>` | align-items | normal | same |
| item `<figure>` | justify-content | center | same |
| item `<figure>` | flex-wrap | nowrap | same |
| item `<figure>` | box | 281x281 | 321x321 |
| item `<figure>` | renderedFont | Liberation Serif (LiberationSerif) x12 |  |
| itemCaption `<figcaption>` | display | block | same |
| itemCaption `<figcaption>` | position | absolute | same |
| itemCaption `<figcaption>` | font-family | "Times New Roman" | same |
| itemCaption `<figcaption>` | font-size | 13px | same |
| itemCaption `<figcaption>` | line-height | 19.5px | same |
| itemCaption `<figcaption>` | font-weight | 400 | same |
| itemCaption `<figcaption>` | color | rgb(255, 255, 255) | same |
| itemCaption `<figcaption>` | background | rgba(0, 0, 0, 0) + linear-gradient(0deg, rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0)) | same |
| itemCaption `<figcaption>` | border | none | same |
| itemCaption `<figcaption>` | border-radius | 0px | same |
| itemCaption `<figcaption>` | padding | 13px | same |
| itemCaption `<figcaption>` | margin | 0px | same |
| itemCaption `<figcaption>` | width | 281px | **321px** |
| itemCaption `<figcaption>` | height | 45.5px | same |
| itemCaption `<figcaption>` | text-decoration | none | same |
| itemCaption `<figcaption>` | text-align | center | same |
| itemCaption `<figcaption>` | box | 281x45.5 | 321x45.5 |
| itemCaption `<figcaption>` | renderedFont | Liberation Serif (LiberationSerif) x12 |  |
| galleryCaption `<figcaption>` | display | block | same |
| galleryCaption `<figcaption>` | font-family | "Times New Roman" | same |
| galleryCaption `<figcaption>` | font-size | 16px | **13px** |
| galleryCaption `<figcaption>` | line-height | 24px | **19.5px** |
| galleryCaption `<figcaption>` | font-weight | 400 | same |
| galleryCaption `<figcaption>` | color | rgb(0, 0, 0) | **rgb(85, 85, 85)** |
| galleryCaption `<figcaption>` | background | rgba(0, 0, 0, 0) | same |
| galleryCaption `<figcaption>` | border | none | same |
| galleryCaption `<figcaption>` | border-radius | 0px | same |
| galleryCaption `<figcaption>` | padding | 0px | same |
| galleryCaption `<figcaption>` | margin | 0px | same |
| galleryCaption `<figcaption>` | width | 570px | **650px** |
| galleryCaption `<figcaption>` | height | 24px | **19.5px** |
| galleryCaption `<figcaption>` | text-decoration | none | same |
| galleryCaption `<figcaption>` | text-align | center | same |
| galleryCaption `<figcaption>` | box | 570x24 | 650x19.5 |
| galleryCaption `<figcaption>` | renderedFont | Liberation Serif (LiberationSerif) x15 |  |

### Details / Accordion / Tabs

#### details-open

Page `/kitchen-sink/`, selector `details.wp-block-details[open]`.  
Screenshot: `shots/details-open.png` (before: `shots-before/details-open.png`)  

> Browser <details>: summary with disclosure triangle (list-item, inside marker), no styling. Unchanged.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<details>` | display | block | same |
| root `<details>` | font-family | "Times New Roman" | same |
| root `<details>` | font-size | 16px | same |
| root `<details>` | line-height | 24px | same |
| root `<details>` | font-weight | 400 | same |
| root `<details>` | color | rgb(0, 0, 0) | same |
| root `<details>` | background | rgba(0, 0, 0, 0) | same |
| root `<details>` | border | none | same |
| root `<details>` | border-radius | 0px | same |
| root `<details>` | padding | 0px | same |
| root `<details>` | margin | 0px | same |
| root `<details>` | width | 650px | same |
| root `<details>` | height | 64px | same |
| root `<details>` | text-decoration | none | same |
| root `<details>` | box | 650x64 |  |
| root `<details>` | renderedFont | Liberation Serif (LiberationSerif) x22 |  |
| summary `<summary>` | display | list-item | same |
| summary `<summary>` | font-family | "Times New Roman" | same |
| summary `<summary>` | font-size | 16px | same |
| summary `<summary>` | line-height | 24px | same |
| summary `<summary>` | font-weight | 400 | same |
| summary `<summary>` | color | rgb(0, 0, 0) | same |
| summary `<summary>` | background | rgba(0, 0, 0, 0) | same |
| summary `<summary>` | border | none | same |
| summary `<summary>` | border-radius | 0px | same |
| summary `<summary>` | padding | 0px | same |
| summary `<summary>` | margin | 0px | same |
| summary `<summary>` | width | 650px | same |
| summary `<summary>` | height | 24px | same |
| summary `<summary>` | text-decoration | none | same |
| summary `<summary>` | list-style | disclosure-open inside | same |
| summary `<summary>` | cursor | pointer | same |
| summary `<summary>` | box | 650x24 |  |
| summary `<summary>` | renderedFont | Liberation Serif (LiberationSerif) x24 |  |
| p `<p>` | display | block | same |
| p `<p>` | font-family | "Times New Roman" | same |
| p `<p>` | font-size | 16px | same |
| p `<p>` | line-height | 24px | same |
| p `<p>` | font-weight | 400 | same |
| p `<p>` | color | rgb(0, 0, 0) | same |
| p `<p>` | background | rgba(0, 0, 0, 0) | same |
| p `<p>` | border | none | same |
| p `<p>` | border-radius | 0px | same |
| p `<p>` | padding | 0px | same |
| p `<p>` | margin | 16px 0px 0px 0px | same |
| p `<p>` | width | 650px | same |
| p `<p>` | height | 24px | same |
| p `<p>` | text-decoration | none | same |
| p `<p>` | box | 650x24 |  |
| p `<p>` | renderedFont | Liberation Serif (LiberationSerif) x24 |  |

#### details-closed

Page `/kitchen-sink/`, selector `details.wp-block-details:not([open])`.  
Screenshot: `shots/details-closed.png` (before: `shots-before/details-closed.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<details>` | display | block | same |
| root `<details>` | font-family | "Times New Roman" | same |
| root `<details>` | font-size | 16px | same |
| root `<details>` | line-height | 24px | same |
| root `<details>` | font-weight | 400 | same |
| root `<details>` | color | rgb(0, 0, 0) | same |
| root `<details>` | background | rgba(0, 0, 0, 0) | same |
| root `<details>` | border | none | same |
| root `<details>` | border-radius | 0px | same |
| root `<details>` | padding | 0px | same |
| root `<details>` | margin | 0px | same |
| root `<details>` | width | 650px | same |
| root `<details>` | height | 24px | same |
| root `<details>` | text-decoration | none | same |
| root `<details>` | box | 650x24 |  |
| root `<details>` | renderedFont | Liberation Serif (LiberationSerif) x24 |  |
| summary `<summary>` | display | list-item | same |
| summary `<summary>` | font-family | "Times New Roman" | same |
| summary `<summary>` | font-size | 16px | same |
| summary `<summary>` | line-height | 24px | same |
| summary `<summary>` | font-weight | 400 | same |
| summary `<summary>` | color | rgb(0, 0, 0) | same |
| summary `<summary>` | background | rgba(0, 0, 0, 0) | same |
| summary `<summary>` | border | none | same |
| summary `<summary>` | border-radius | 0px | same |
| summary `<summary>` | padding | 0px | same |
| summary `<summary>` | margin | 0px | same |
| summary `<summary>` | width | 650px | same |
| summary `<summary>` | height | 24px | same |
| summary `<summary>` | text-decoration | none | same |
| summary `<summary>` | list-style | disclosure-closed inside | same |
| summary `<summary>` | cursor | pointer | same |
| summary `<summary>` | box | 650x24 |  |
| summary `<summary>` | renderedFont | Liberation Serif (LiberationSerif) x26 |  |

#### accordion

Page `/neutrality-scratch/`, selector `.wp-block-accordion`.  
Screenshot: `shots/accordion.png` (before: `shots-before/accordion.png`)  

> Accordion (7.0+): heading is h3 at UA size; toggle button is flex row with title and "+" icon pushed right; button padding 7.04px 0 from core (kept as functional). Unchanged by the 7.2 work.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 36.5156px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x36.5 |  |
| item `<div>` | display | block | same |
| item `<div>` | font-family | "Times New Roman" | same |
| item `<div>` | font-size | 16px | same |
| item `<div>` | line-height | 24px | same |
| item `<div>` | font-weight | 400 | same |
| item `<div>` | color | rgb(0, 0, 0) | same |
| item `<div>` | background | rgba(0, 0, 0, 0) | same |
| item `<div>` | border | none | same |
| item `<div>` | border-radius | 0px | same |
| item `<div>` | padding | 0px | same |
| item `<div>` | margin | 0px | same |
| item `<div>` | width | 650px | same |
| item `<div>` | height | 36.5156px | same |
| item `<div>` | text-decoration | none | same |
| item `<div>` | box | 650x36.5 |  |
| heading `<h3>` | display | block | same |
| heading `<h3>` | font-family | "Times New Roman" | same |
| heading `<h3>` | font-size | 18.72px | same |
| heading `<h3>` | line-height | 20.592px | same |
| heading `<h3>` | font-weight | 700 | same |
| heading `<h3>` | color | rgb(0, 0, 0) | same |
| heading `<h3>` | background | rgba(0, 0, 0, 0) | same |
| heading `<h3>` | border | none | same |
| heading `<h3>` | border-radius | 0px | same |
| heading `<h3>` | padding | 0px | same |
| heading `<h3>` | margin | 18.72px 0px 0px 0px | same |
| heading `<h3>` | width | 650px | same |
| heading `<h3>` | height | 36.5156px | same |
| heading `<h3>` | text-decoration | none | same |
| heading `<h3>` | box | 650x36.5 |  |
| toggle `<button>` | display | flex | same |
| toggle `<button>` | font-family | "Times New Roman" | same |
| toggle `<button>` | font-size | 18.72px | same |
| toggle `<button>` | line-height | 20.592px | same |
| toggle `<button>` | font-weight | 700 | same |
| toggle `<button>` | color | rgb(0, 0, 0) | same |
| toggle `<button>` | background | rgba(0, 0, 0, 0) | same |
| toggle `<button>` | border | none | same |
| toggle `<button>` | border-radius | 0px | same |
| toggle `<button>` | padding | 7.04px 0px 7.04px 0px | same |
| toggle `<button>` | margin | 0px | same |
| toggle `<button>` | width | 650px | same |
| toggle `<button>` | height | 36.5156px | same |
| toggle `<button>` | text-decoration | none | same |
| toggle `<button>` | flex-direction | row | same |
| toggle `<button>` | align-items | center | same |
| toggle `<button>` | justify-content | normal | same |
| toggle `<button>` | flex-wrap | nowrap | same |
| toggle `<button>` | cursor | pointer | same |
| toggle `<button>` | box | 650x36.5 |  |
| toggle `<button>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x12 |  |
| toggleTitle `<span>` | display | block | same |
| toggleTitle `<span>` | font-family | "Times New Roman" | same |
| toggleTitle `<span>` | font-size | 18.72px | same |
| toggleTitle `<span>` | line-height | 20.592px | same |
| toggleTitle `<span>` | font-weight | 700 | same |
| toggleTitle `<span>` | color | rgb(0, 0, 0) | same |
| toggleTitle `<span>` | background | rgba(0, 0, 0, 0) | same |
| toggleTitle `<span>` | border | none | same |
| toggleTitle `<span>` | border-radius | 0px | same |
| toggleTitle `<span>` | padding | 0px | same |
| toggleTitle `<span>` | margin | 0px | same |
| toggleTitle `<span>` | width | 627.547px | same |
| toggleTitle `<span>` | height | 20.5781px | same |
| toggleTitle `<span>` | text-decoration | none | same |
| toggleTitle `<span>` | cursor | pointer | same |
| toggleTitle `<span>` | box | 627.5x20.6 |  |
| toggleTitle `<span>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x12 |  |
| toggleIcon `<span>` | display | flex | same |
| toggleIcon `<span>` | font-family | "Times New Roman" | same |
| toggleIcon `<span>` | font-size | 18.72px | same |
| toggleIcon `<span>` | line-height | 20.592px | same |
| toggleIcon `<span>` | font-weight | 700 | same |
| toggleIcon `<span>` | color | rgb(0, 0, 0) | same |
| toggleIcon `<span>` | background | rgba(0, 0, 0, 0) | same |
| toggleIcon `<span>` | border | none | same |
| toggleIcon `<span>` | border-radius | 0px | same |
| toggleIcon `<span>` | padding | 0px | same |
| toggleIcon `<span>` | margin | 0px | same |
| toggleIcon `<span>` | width | 22.4531px | same |
| toggleIcon `<span>` | height | 22.4531px | same |
| toggleIcon `<span>` | text-decoration | none | same |
| toggleIcon `<span>` | flex-direction | row | same |
| toggleIcon `<span>` | align-items | center | same |
| toggleIcon `<span>` | justify-content | center | same |
| toggleIcon `<span>` | flex-wrap | nowrap | same |
| toggleIcon `<span>` | cursor | pointer | same |
| toggleIcon `<span>` | box | 22.5x22.5 |  |
| toggleIcon `<span>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x1 |  |
| panel `<div>` | display | block | same |
| panel `<div>` | font-family | "Times New Roman" | same |
| panel `<div>` | font-size | 16px | same |
| panel `<div>` | line-height | 24px | same |
| panel `<div>` | font-weight | 400 | same |
| panel `<div>` | color | rgb(0, 0, 0) | same |
| panel `<div>` | background | rgba(0, 0, 0, 0) | same |
| panel `<div>` | border | none | same |
| panel `<div>` | border-radius | 0px | same |
| panel `<div>` | padding | 0px | same |
| panel `<div>` | margin | 0px | same |
| panel `<div>` | width | 650px | same |
| panel `<div>` | height | 0px | same |
| panel `<div>` | text-decoration | none | same |
| panel `<div>` | box | 650x0 |  |

#### tabs

Page `/neutrality-scratch/`, selector `.wp-block-tabs`.  
Screenshot: `shots/tabs.png` (before: `shots-before/tabs.png`)  

> Tabs block: on this fixture only the panels render as plain divs (no tab list output for static content). Treat as ambiguous.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x24 |  |
| tabList | — | not present | |
| tab | — | not present | |
| panel `<div>` | display | block | same |
| panel `<div>` | font-family | "Times New Roman" | same |
| panel `<div>` | font-size | 16px | same |
| panel `<div>` | line-height | 24px | same |
| panel `<div>` | font-weight | 400 | same |
| panel `<div>` | color | rgb(0, 0, 0) | same |
| panel `<div>` | background | rgba(0, 0, 0, 0) | same |
| panel `<div>` | border | none | same |
| panel `<div>` | border-radius | 0px | same |
| panel `<div>` | padding | 0px | same |
| panel `<div>` | margin | 0px | same |
| panel `<div>` | width | 650px | same |
| panel `<div>` | height | 24px | same |
| panel `<div>` | text-decoration | none | same |
| panel `<div>` | box | 650x24 |  |
| panel `<div>` | renderedFont | Liberation Serif (LiberationSerif) x12 |  |

### WordPress 7.x blocks (Icon, Breadcrumbs, Math, Playlist, Time to read, Query total, Terms query)

#### icon

Page `/neutrality-scratch/`, selector `.wp-block-icon`.  
Screenshot: `shots/icon.png` (before: `shots-before/icon.png`)  

> Icon block: 24px inline SVG, currentColor; line-height now 24px (core's line-height:0 reverted), so the block is 31px tall rather than 24px.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | **0px** |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 31px | **24px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x31 | 650x24 |
| svg `<svg>` | display | inline | same |
| svg `<svg>` | color | rgb(0, 0, 0) | same |
| svg `<svg>` | background | rgba(0, 0, 0, 0) | same |
| svg `<svg>` | border | none | same |
| svg `<svg>` | border-radius | 0px | same |
| svg `<svg>` | padding | 0px | same |
| svg `<svg>` | margin | 0px | same |
| svg `<svg>` | width | 24px | same |
| svg `<svg>` | height | 24px | same |
| svg `<svg>` | fill | none | same |
| svg `<svg>` | box | 24x24 |  |

#### breadcrumbs

Page `/neutrality-scratch/`, selector `.wp-block-breadcrumbs`.  
Screenshot: `shots/breadcrumbs.png` (before: `shots-before/breadcrumbs.png`)  

> Breadcrumbs: one flex row (core layout kept), separator glyphs from core; links have no class so they are black (currentColor) and underlined. Unchanged by the 7.2 work.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<nav>` | display | block | same |
| root `<nav>` | font-family | "Times New Roman" | same |
| root `<nav>` | font-size | 16px | same |
| root `<nav>` | line-height | 24px | same |
| root `<nav>` | font-weight | 400 | same |
| root `<nav>` | color | rgb(0, 0, 0) | same |
| root `<nav>` | background | rgba(0, 0, 0, 0) | same |
| root `<nav>` | border | none | same |
| root `<nav>` | border-radius | 0px | same |
| root `<nav>` | padding | 0px | same |
| root `<nav>` | margin | 0px | same |
| root `<nav>` | width | 650px | same |
| root `<nav>` | height | 24px | same |
| root `<nav>` | text-decoration | none | same |
| root `<nav>` | box | 650x24 |  |
| list `<ol>` | display | flex | same |
| list `<ol>` | font-family | "Times New Roman" | same |
| list `<ol>` | font-size | 16px | same |
| list `<ol>` | line-height | 24px | same |
| list `<ol>` | font-weight | 400 | same |
| list `<ol>` | color | rgb(0, 0, 0) | same |
| list `<ol>` | background | rgba(0, 0, 0, 0) | same |
| list `<ol>` | border | none | same |
| list `<ol>` | border-radius | 0px | same |
| list `<ol>` | padding | 0px | same |
| list `<ol>` | margin | 0px | same |
| list `<ol>` | width | 650px | same |
| list `<ol>` | height | 24px | same |
| list `<ol>` | text-decoration | none | same |
| list `<ol>` | list-style | none outside | same |
| list `<ol>` | flex-direction | row | same |
| list `<ol>` | align-items | center | same |
| list `<ol>` | justify-content | normal | same |
| list `<ol>` | flex-wrap | wrap | same |
| list `<ol>` | box | 650x24 |  |
| item `<li>` | display | flex | same |
| item `<li>` | font-family | "Times New Roman" | same |
| item `<li>` | font-size | 16px | same |
| item `<li>` | line-height | 24px | same |
| item `<li>` | font-weight | 400 | same |
| item `<li>` | color | rgb(0, 0, 0) | same |
| item `<li>` | background | rgba(0, 0, 0, 0) | same |
| item `<li>` | border | none | same |
| item `<li>` | border-radius | 0px | same |
| item `<li>` | padding | 0px | same |
| item `<li>` | margin | 0px | same |
| item `<li>` | width | 59.5625px | same |
| item `<li>` | height | 24px | same |
| item `<li>` | text-decoration | none | same |
| item `<li>` | flex-direction | row | same |
| item `<li>` | align-items | center | same |
| item `<li>` | justify-content | normal | same |
| item `<li>` | flex-wrap | nowrap | same |
| item `<li>` | box | 59.6x24 |  |
| item `<li>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| link `<a>` | display | block | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 39.1094px | same |
| link `<a>` | height | 24px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 39.1x24 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |

#### math

Page `/neutrality-scratch/`, selector `.wp-block-math`.  
Screenshot: `shots/math.png` (before: `shots-before/math.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 19.3438px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x19.3 |  |
| math `<math>` | display | block math | same |
| math `<math>` | color | rgb(0, 0, 0) | same |
| math `<math>` | background | rgba(0, 0, 0, 0) | same |
| math `<math>` | border | none | same |
| math `<math>` | border-radius | 0px | same |
| math `<math>` | padding | 0px | same |
| math `<math>` | margin | 0px | same |
| math `<math>` | width | 650px | same |
| math `<math>` | height | 19.3438px | same |
| math `<math>` | box | 650x19.3 |  |

#### playlist

Page `/neutrality-scratch/`, selector `.wp-block-playlist`.  
**Not rendered on the fixture** (block outputs nothing for this content).

#### post-time-to-read

Page `/neutrality-scratch/`, selector `.wp-block-post-time-to-read`.  
Screenshot: `shots/post-time-to-read.png` (before: `shots-before/post-time-to-read.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x24 |  |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x11 |  |

#### query-total

Page `/neutrality-scratch/`, selector `.wp-block-query-total`.  
Screenshot: `shots/query-total.png` (before: `shots-before/query-total.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x24 |  |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |

#### terms-query

Page `/neutrality-scratch/`, selector `.wp-block-terms-query`.  
Screenshot: `shots/terms-query.png` (before: `shots-before/terms-query.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 112px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x112 |  |
| list `<ul>` | display | block | same |
| list `<ul>` | font-family | "Times New Roman" | same |
| list `<ul>` | font-size | 16px | same |
| list `<ul>` | line-height | 24px | same |
| list `<ul>` | font-weight | 400 | same |
| list `<ul>` | color | rgb(0, 0, 0) | same |
| list `<ul>` | background | rgba(0, 0, 0, 0) | same |
| list `<ul>` | border | none | same |
| list `<ul>` | border-radius | 0px | same |
| list `<ul>` | padding | 0px 0px 0px 40px | **0px** |
| list `<ul>` | margin | 16px 0px 16px 0px | **0px** |
| list `<ul>` | width | 650px | same |
| list `<ul>` | height | 112px | same |
| list `<ul>` | max-width | — | **100%** |
| list `<ul>` | text-decoration | none | same |
| list `<ul>` | list-style | disc outside | **none outside** |
| list `<ul>` | box | 650x112 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | **650px** |
| li `<li>` | height | 48px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | **none outside** |
| li `<li>` | box | 610x48 | 650x48 |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x9 | Liberation Serif (LiberationSerif) x7 |
| name `<p>` | display | block | same |
| name `<p>` | font-family | "Times New Roman" | same |
| name `<p>` | font-size | 16px | same |
| name `<p>` | line-height | 24px | same |
| name `<p>` | font-weight | 400 | same |
| name `<p>` | color | rgb(0, 0, 0) | same |
| name `<p>` | background | rgba(0, 0, 0, 0) | same |
| name `<p>` | border | none | same |
| name `<p>` | border-radius | 0px | same |
| name `<p>` | padding | 0px | same |
| name `<p>` | margin | 16px 0px 0px 0px | same |
| name `<p>` | width | 610px | **650px** |
| name `<p>` | height | 24px | same |
| name `<p>` | text-decoration | none | same |
| name `<p>` | box | 610x24 | 650x24 |
| name `<p>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |
| count `<div>` | display | block | same |
| count `<div>` | font-family | "Times New Roman" | same |
| count `<div>` | font-size | 16px | same |
| count `<div>` | line-height | 24px | same |
| count `<div>` | font-weight | 400 | same |
| count `<div>` | color | rgb(0, 0, 0) | same |
| count `<div>` | background | rgba(0, 0, 0, 0) | same |
| count `<div>` | border | none | same |
| count `<div>` | border-radius | 0px | same |
| count `<div>` | padding | 0px | same |
| count `<div>` | margin | 0px | same |
| count `<div>` | width | 610px | **650px** |
| count `<div>` | height | 24px | same |
| count `<div>` | text-decoration | none | same |
| count `<div>` | box | 610x24 | 650x24 |
| count `<div>` | renderedFont | Liberation Serif (LiberationSerif) x3 |  |

### Widgets (Tag cloud, Calendar, Categories, Archives, Avatar, Login/out, Footnotes, Post terms)

#### tag-cloud

Page `/neutrality-scratch/`, selector `.wp-block-tag-cloud`.  
Screenshot: `shots/tag-cloud.png` (before: `shots-before/tag-cloud.png`)  

> Tag links inline with no right margin (were inline-block with 5px margin), sizes from the tag weight (inline font-size).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<p>` | display | block | same |
| root `<p>` | font-family | "Times New Roman" | same |
| root `<p>` | font-size | 16px | same |
| root `<p>` | line-height | 24px | same |
| root `<p>` | font-weight | 400 | same |
| root `<p>` | color | rgb(0, 0, 0) | same |
| root `<p>` | background | rgba(0, 0, 0, 0) | same |
| root `<p>` | border | none | same |
| root `<p>` | border-radius | 0px | same |
| root `<p>` | padding | 0px | same |
| root `<p>` | margin | 16px 0px 0px 0px | same |
| root `<p>` | width | 650px | same |
| root `<p>` | height | 43.9844px | same |
| root `<p>` | text-decoration | none | same |
| root `<p>` | box | 650x44 |  |
| root `<p>` | renderedFont | Liberation Serif (LiberationSerif) x18 |  |
| link `<a>` | display | inline | **inline-block** |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 24.2778px | same |
| link `<a>` | line-height | 36.4167px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | **0px 5px 0px 0px** |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 238), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 52.6x27 | 52.6x36.4 |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |

#### tag-cloud-outline-legacy-class

Page `/figspec-extra/`, selector `.wp-block-tag-cloud.is-style-outline`.  
Screenshot: `shots/tag-cloud-outline-legacy-class.png` (before: `shots-before/tag-cloud-outline-legacy-class.png`)  

> Legacy `is-style-outline` content keeps core's 1px solid border and 8px 16px padding.


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<p>` | display | flex | same |
| root `<p>` | font-family | "Times New Roman" | same |
| root `<p>` | font-size | 16px | same |
| root `<p>` | line-height | 24px | same |
| root `<p>` | font-weight | 400 | same |
| root `<p>` | color | rgb(0, 0, 0) | same |
| root `<p>` | background | rgba(0, 0, 0, 0) | same |
| root `<p>` | border | none | same |
| root `<p>` | border-radius | 0px | same |
| root `<p>` | padding | 0px | same |
| root `<p>` | margin | 16px 0px 0px 0px | same |
| root `<p>` | gap | 8px | same |
| root `<p>` | width | 650px | same |
| root `<p>` | height | 42px | same |
| root `<p>` | text-decoration | none | same |
| root `<p>` | flex-direction | row | same |
| root `<p>` | align-items | normal | same |
| root `<p>` | justify-content | normal | same |
| root `<p>` | flex-wrap | wrap | same |
| root `<p>` | box | 650x42 |  |
| root `<p>` | renderedFont | Liberation Serif (LiberationSerif) x16 |  |
| link `<a>` | display | block | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 238) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border-width | 1px | same |
| link `<a>` | border-style | solid | same |
| link `<a>` | border-color | rgb(0, 0, 238) | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 8px 16px 8px 16px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | width | 68.6562px | same |
| link `<a>` | height | 42px | same |
| link `<a>` | text-decoration | none | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 68.7x42 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |

#### calendar

Page `/neutrality-scratch/`, selector `.wp-block-calendar`.  
Screenshot: `shots/calendar.png` (before: `shots-before/calendar.png`)  

> Browser table: th bold, no borders, 1px padding, left aligned (was centred, #ddd borders and grey th background).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 218px | **247px** |
| root `<div>` | text-decoration | none | same |
| root `<div>` | text-align | — | **center** |
| root `<div>` | box | 650x218 | 650x247 |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x2 |  |
| table `<table>` | display | table | same |
| table `<table>` | font-family | "Times New Roman" | same |
| table `<table>` | font-size | 16px | same |
| table `<table>` | line-height | 24px | same |
| table `<table>` | font-weight | 400 | same |
| table `<table>` | color | rgb(0, 0, 0) | **rgb(64, 70, 77)** |
| table `<table>` | background | rgba(0, 0, 0, 0) | same |
| table `<table>` | border | none | same |
| table `<table>` | border-radius | 0px | same |
| table `<table>` | padding | 0px | same |
| table `<table>` | margin | 0px | same |
| table `<table>` | width | 650px | same |
| table `<table>` | height | 194px | **223px** |
| table `<table>` | text-decoration | none | same |
| table `<table>` | text-align | — | **center** |
| table `<table>` | box | 650x194 | 650x223 |
| table `<table>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| caption `<caption>` | display | table-caption | same |
| caption `<caption>` | font-family | "Times New Roman" | same |
| caption `<caption>` | font-size | 16px | same |
| caption `<caption>` | line-height | 24px | same |
| caption `<caption>` | font-weight | 400 | same |
| caption `<caption>` | color | rgb(0, 0, 0) | **rgb(64, 70, 77)** |
| caption `<caption>` | background | rgba(0, 0, 0, 0) | same |
| caption `<caption>` | border | none | same |
| caption `<caption>` | border-radius | 0px | same |
| caption `<caption>` | padding | 0px | same |
| caption `<caption>` | margin | 0px | same |
| caption `<caption>` | width | 650px | same |
| caption `<caption>` | height | 24px | same |
| caption `<caption>` | text-decoration | none | same |
| caption `<caption>` | text-align | -webkit-center | same |
| caption `<caption>` | box | 650x24 |  |
| caption `<caption>` | renderedFont | Liberation Serif (LiberationSerif) x13 |  |
| th `<th>` | display | table-cell | same |
| th `<th>` | font-family | "Times New Roman" | same |
| th `<th>` | font-size | 16px | same |
| th `<th>` | line-height | 24px | same |
| th `<th>` | font-weight | 700 | **400** |
| th `<th>` | color | rgb(0, 0, 0) | **rgb(64, 70, 77)** |
| th `<th>` | background | rgba(0, 0, 0, 0) | **rgb(221, 221, 221)** |
| th `<th>` | border | none | **—** |
| th `<th>` | border-width | — | **1px** |
| th `<th>` | border-style | — | **solid** |
| th `<th>` | border-color | — | **rgb(221, 221, 221)** |
| th `<th>` | border-radius | 0px | same |
| th `<th>` | padding | 1px | **4px** |
| th `<th>` | margin | 0px | same |
| th `<th>` | width | 90.5625px | **92.7031px** |
| th `<th>` | height | 26px | **33px** |
| th `<th>` | text-decoration | none | same |
| th `<th>` | text-align | center | same |
| th `<th>` | vertical-align | middle | same |
| th `<th>` | box | 90.6x26 | 92.7x33 |
| th `<th>` | renderedFont | Liberation Serif (LiberationSerif-Bold) x1 | Liberation Serif (LiberationSerif) x1 |
| td `<td>` | display | table-cell | same |
| td `<td>` | font-family | "Times New Roman" | same |
| td `<td>` | font-size | 16px | same |
| td `<td>` | line-height | 24px | same |
| td `<td>` | font-weight | 400 | same |
| td `<td>` | color | rgb(0, 0, 0) | **rgb(64, 70, 77)** |
| td `<td>` | background | rgba(0, 0, 0, 0) | same |
| td `<td>` | border | none | **—** |
| td `<td>` | border-width | — | **1px** |
| td `<td>` | border-style | — | **solid** |
| td `<td>` | border-color | — | **rgb(221, 221, 221)** |
| td `<td>` | border-radius | 0px | same |
| td `<td>` | padding | 1px | **4px** |
| td `<td>` | margin | 0px | same |
| td `<td>` | width | 90.5625px | **92.7031px** |
| td `<td>` | height | 26px | **33px** |
| td `<td>` | text-decoration | none | same |
| td `<td>` | text-align | — | **center** |
| td `<td>` | vertical-align | middle | same |
| td `<td>` | box | 90.6x26 | 92.7x33 |
| td `<td>` | renderedFont | Liberation Serif (LiberationSerif) x1 |  |
| nav `<nav>` | display | block | same |
| nav `<nav>` | font-family | "Times New Roman" | same |
| nav `<nav>` | font-size | 16px | same |
| nav `<nav>` | line-height | 24px | same |
| nav `<nav>` | font-weight | 400 | same |
| nav `<nav>` | color | rgb(0, 0, 0) | same |
| nav `<nav>` | background | rgba(0, 0, 0, 0) | same |
| nav `<nav>` | border | none | same |
| nav `<nav>` | border-radius | 0px | same |
| nav `<nav>` | padding | 0px | same |
| nav `<nav>` | margin | 0px | same |
| nav `<nav>` | width | 650px | same |
| nav `<nav>` | height | 24px | same |
| nav `<nav>` | text-decoration | none | same |
| nav `<nav>` | text-align | — | **center** |
| nav `<nav>` | box | 650x24 |  |
| nav `<nav>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |

#### categories-list

Page `/neutrality-scratch/`, selector `ul.wp-block-categories`.  
Screenshot: `shots/categories-list.png` (before: `shots-before/categories-list.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | same |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 48px | same |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | box | 650x48 |  |
| root `<ul>` | renderedFont | Liberation Serif (LiberationSerif) x8 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | same |
| li `<li>` | height | 24px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | same |
| li `<li>` | box | 610x24 |  |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 36.4x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x4 |  |

#### categories-dropdown

Page `/neutrality-scratch/`, selector `.wp-block-categories-dropdown, div.wp-block-categories`.  
Screenshot: `shots/categories-dropdown.png` (before: `shots-before/categories-dropdown.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 41.5938px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x41.6 |  |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |
| label `<label>` | display | block | same |
| label `<label>` | font-family | "Times New Roman" | same |
| label `<label>` | font-size | 16px | same |
| label `<label>` | line-height | 17.6px | same |
| label `<label>` | font-weight | 400 | same |
| label `<label>` | color | rgb(0, 0, 0) | same |
| label `<label>` | background | rgba(0, 0, 0, 0) | same |
| label `<label>` | border | none | same |
| label `<label>` | border-radius | 0px | same |
| label `<label>` | padding | 0px | same |
| label `<label>` | margin | 0px | same |
| label `<label>` | width | 650px | same |
| label `<label>` | height | 17.5938px | same |
| label `<label>` | text-decoration | none | same |
| label `<label>` | cursor | default | same |
| label `<label>` | box | 650x17.6 |  |
| label `<label>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |
| select `<select>` | display | inline-block | same |
| select `<select>` | font-family | "Times New Roman" | same |
| select `<select>` | font-size | 16px | same |
| select `<select>` | line-height | normal | same |
| select `<select>` | font-weight | 400 | same |
| select `<select>` | color | rgb(0, 0, 0) | same |
| select `<select>` | background | rgb(239, 239, 239) | same |
| select `<select>` | border-width | 1px | same |
| select `<select>` | border-style | solid | same |
| select `<select>` | border-color | rgb(118, 118, 118) | same |
| select `<select>` | border-radius | 0px | same |
| select `<select>` | padding | 0px | same |
| select `<select>` | margin | 0px | same |
| select `<select>` | width | 124px | same |
| select `<select>` | height | 21px | same |
| select `<select>` | text-decoration | none | same |
| select `<select>` | white-space | pre | same |
| select `<select>` | cursor | default | same |
| select `<select>` | box | 124x21 |  |

#### archives

Page `/neutrality-scratch/`, selector `.wp-block-archives`.  
Screenshot: `shots/archives.png` (before: `shots-before/archives.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<ul>` | display | block | same |
| root `<ul>` | font-family | "Times New Roman" | same |
| root `<ul>` | font-size | 16px | same |
| root `<ul>` | line-height | 24px | same |
| root `<ul>` | font-weight | 400 | same |
| root `<ul>` | color | rgb(0, 0, 0) | same |
| root `<ul>` | background | rgba(0, 0, 0, 0) | same |
| root `<ul>` | border | none | same |
| root `<ul>` | border-radius | 0px | same |
| root `<ul>` | padding | 0px 0px 0px 40px | same |
| root `<ul>` | margin | 16px 0px 16px 0px | same |
| root `<ul>` | width | 650px | same |
| root `<ul>` | height | 24px | same |
| root `<ul>` | text-decoration | none | same |
| root `<ul>` | list-style | disc outside | same |
| root `<ul>` | box | 650x24 |  |
| root `<ul>` | renderedFont | Liberation Serif (LiberationSerif) x5 |  |
| li `<li>` | display | list-item | same |
| li `<li>` | font-family | "Times New Roman" | same |
| li `<li>` | font-size | 16px | same |
| li `<li>` | line-height | 24px | same |
| li `<li>` | font-weight | 400 | same |
| li `<li>` | color | rgb(0, 0, 0) | same |
| li `<li>` | background | rgba(0, 0, 0, 0) | same |
| li `<li>` | border | none | same |
| li `<li>` | border-radius | 0px | same |
| li `<li>` | padding | 0px | same |
| li `<li>` | margin | 0px | same |
| li `<li>` | width | 610px | same |
| li `<li>` | height | 24px | same |
| li `<li>` | text-decoration | none | same |
| li `<li>` | list-style | disc outside | same |
| li `<li>` | box | 610x24 |  |
| li `<li>` | renderedFont | Liberation Serif (LiberationSerif) x19 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 85.8x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x12 |  |

#### avatar

Page `/neutrality-scratch/`, selector `.wp-block-avatar`.  
No screenshot (element has zero size).  

> line-height reverted (no visible change when avatars are off).


| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | **0px** |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 0px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x0 |  |
| img | — | not present | |

#### loginout

Page `/neutrality-scratch/`, selector `.wp-block-loginout`.  
Screenshot: `shots/loginout.png` (before: `shots-before/loginout.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<div>` | display | block | same |
| root `<div>` | font-family | "Times New Roman" | same |
| root `<div>` | font-size | 16px | same |
| root `<div>` | line-height | 24px | same |
| root `<div>` | font-weight | 400 | same |
| root `<div>` | color | rgb(0, 0, 0) | same |
| root `<div>` | background | rgba(0, 0, 0, 0) | same |
| root `<div>` | border | none | same |
| root `<div>` | border-radius | 0px | same |
| root `<div>` | padding | 0px | same |
| root `<div>` | margin | 0px | same |
| root `<div>` | width | 650px | same |
| root `<div>` | height | 24px | same |
| root `<div>` | text-decoration | none | same |
| root `<div>` | box | 650x24 |  |
| root `<div>` | renderedFont | Liberation Serif (LiberationSerif) x6 |  |
| link `<a>` | display | inline | same |
| link `<a>` | font-family | "Times New Roman" | same |
| link `<a>` | font-size | 16px | same |
| link `<a>` | line-height | 24px | same |
| link `<a>` | font-weight | 400 | same |
| link `<a>` | color | rgb(0, 0, 0) | same |
| link `<a>` | background | rgba(0, 0, 0, 0) | same |
| link `<a>` | border | none | same |
| link `<a>` | border-radius | 0px | same |
| link `<a>` | padding | 0px | same |
| link `<a>` | margin | 0px | same |
| link `<a>` | text-decoration | underline (color rgb(0, 0, 0), thickness auto, offset auto) | same |
| link `<a>` | cursor | pointer | same |
| link `<a>` | box | 42.2x17 |  |
| link `<a>` | renderedFont | Liberation Serif (LiberationSerif) x6 |  |

#### footnotes

Page `/neutrality-scratch/`, selector `.wp-block-footnotes`.  
**Not rendered on the fixture** (block outputs nothing for this content).

#### post-terms

Page `/neutrality-scratch/`, selector `main .wp-block-post-content > .wp-block-post-terms, main .entry-content > .wp-block-post-terms`.  
**Not rendered on the fixture** (block outputs nothing for this content).

### Raw HTML form controls (Custom HTML block; UA defaults)

#### html-button

Page `/neutrality-scratch/`, selector `.wp-block-post-content > button, main button:not([class])`.  
Screenshot: `shots/html-button.png` (before: `shots-before/html-button.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<button>` | display | inline-block | same |
| root `<button>` | font-family | "Times New Roman" | same |
| root `<button>` | font-size | 16px | same |
| root `<button>` | line-height | 17.6px | same |
| root `<button>` | font-weight | 400 | same |
| root `<button>` | color | rgb(0, 0, 0) | same |
| root `<button>` | background | rgb(239, 239, 239) | same |
| root `<button>` | border-width | 2px | same |
| root `<button>` | border-style | outset | same |
| root `<button>` | border-color | rgb(0, 0, 0) | same |
| root `<button>` | border-radius | 0px | same |
| root `<button>` | padding | 1px 6px 1px 6px | same |
| root `<button>` | margin | 0px | same |
| root `<button>` | width | 90.2188px | same |
| root `<button>` | height | 23.5938px | same |
| root `<button>` | text-decoration | none | same |
| root `<button>` | text-align | center | same |
| root `<button>` | cursor | default | same |
| root `<button>` | box | 90.2x23.6 |  |
| root `<button>` | renderedFont | Liberation Serif (LiberationSerif) x10 |  |

#### html-input-text

Page `/neutrality-scratch/`, selector `main input[type=text][value="raw input"]`.  
Screenshot: `shots/html-input-text.png` (before: `shots-before/html-input-text.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<input>` | display | inline-block | same |
| root `<input>` | font-family | "Times New Roman" | same |
| root `<input>` | font-size | 16px | same |
| root `<input>` | line-height | 17.6px | same |
| root `<input>` | font-weight | 400 | same |
| root `<input>` | color | rgb(0, 0, 0) | same |
| root `<input>` | background | rgb(255, 255, 255) | same |
| root `<input>` | border-width | 2px | same |
| root `<input>` | border-style | inset | same |
| root `<input>` | border-color | rgb(118, 118, 118) | same |
| root `<input>` | border-radius | 0px | same |
| root `<input>` | padding | 1px 2px 1px 2px | same |
| root `<input>` | margin | 0px | same |
| root `<input>` | width | 208px | same |
| root `<input>` | height | 23.5938px | same |
| root `<input>` | text-decoration | none | same |
| root `<input>` | cursor | text | same |
| root `<input>` | box | 208x23.6 |  |
| root `<input>` | renderedFont | Liberation Serif (LiberationSerif) x9 |  |

#### html-select

Page `/neutrality-scratch/`, selector `main select:not([class]):not([id])`.  
Screenshot: `shots/html-select.png` (before: `shots-before/html-select.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<select>` | display | inline-block | same |
| root `<select>` | font-family | "Times New Roman" | same |
| root `<select>` | font-size | 16px | same |
| root `<select>` | line-height | normal | same |
| root `<select>` | font-weight | 400 | same |
| root `<select>` | color | rgb(0, 0, 0) | same |
| root `<select>` | background | rgb(239, 239, 239) | same |
| root `<select>` | border-width | 1px | same |
| root `<select>` | border-style | solid | same |
| root `<select>` | border-color | rgb(118, 118, 118) | same |
| root `<select>` | border-radius | 0px | same |
| root `<select>` | padding | 0px | same |
| root `<select>` | margin | 0px | same |
| root `<select>` | width | 49px | same |
| root `<select>` | height | 21px | same |
| root `<select>` | text-decoration | none | same |
| root `<select>` | white-space | pre | same |
| root `<select>` | cursor | default | same |
| root `<select>` | box | 49x21 |  |
| root `<select>` | renderedFont | Liberation Serif (LiberationSerif) x3 |  |

#### html-textarea

Page `/neutrality-scratch/`, selector `main textarea:not([id])`.  
Screenshot: `shots/html-textarea.png` (before: `shots-before/html-textarea.png`)  

| Element | Property | WP 7.2 now | Before |
|---|---|---|---|
| root `<textarea>` | display | inline-block | same |
| root `<textarea>` | font-family | "Times New Roman" | same |
| root `<textarea>` | font-size | 16px | same |
| root `<textarea>` | line-height | normal | same |
| root `<textarea>` | font-weight | 400 | same |
| root `<textarea>` | color | rgb(0, 0, 0) | same |
| root `<textarea>` | background | rgb(255, 255, 255) | same |
| root `<textarea>` | border-width | 1px | same |
| root `<textarea>` | border-style | solid | same |
| root `<textarea>` | border-color | rgb(118, 118, 118) | same |
| root `<textarea>` | border-radius | 0px | same |
| root `<textarea>` | padding | 2px | same |
| root `<textarea>` | margin | 0px | same |
| root `<textarea>` | width | 201px | same |
| root `<textarea>` | height | 160px | same |
| root `<textarea>` | min-height | 160px | same |
| root `<textarea>` | text-decoration | none | same |
| root `<textarea>` | white-space | pre-wrap | same |
| root `<textarea>` | cursor | text | same |
| root `<textarea>` | box | 201x160 |  |

## 4. Ambiguities / notes for the Figma agent

1. **Native form controls.** Chromium paints `<button>`, `<input>`, `<textarea>`, `<select>` with `appearance: auto`; computed values ("2px outset/inset") do not match what is drawn (thin #767676 border, ~2px radius, #EFEFEF button fill). Use the screenshots as the reference for those. Exception: the Search input has `appearance: none` from core (not reverted), so it really draws a 2px inset bevel (dark top/left, light bottom/right) - visibly different from the comment-form fields.
2. **Fonts are platform-dependent.** Measurements are from Linux Chromium (Liberation Serif / DejaVu Sans Mono). The kit should name the CSS-level fonts: Times New Roman 16px for text, the browser monospace at 13px for code.
3. **Legacy `is-style-*` classes** keep part of core's look (Button Outline border/padding, Site Logo Rounded radius, Table Stripes, Separator Dots, Tag Cloud Outline). They are measured here only so the kit can document "old content may look like this"; they should not be kit variants.
4. **Cover** settings (overlay colour/opacity, focal point, content position) are saved but invisible; only min-height has an effect (empty space below the content). DESIGN.md has an opt-in "Restore Cover's overlay" snippet - the kit could show that as an optional recipe, not the default.
5. **Social icons** show list bullets next to the icons in a flex row (the reset reverts list-style but the row stays flex). It looks odd but it is the real neutral rendering on 7.2.
6. **Tabs** (7.x): on the fixture only panels render; no tab list output from static content, so the tab strip could not be measured. **Playlist** rendered nothing (no media attachment) and **Footnotes** / single **Post terms** rendered nothing on the scratch page.
7. **Before values** come from the pre-neutralisation theme (21c216d) running on WP 7.2 (not from WP 6.x); they include `wp-block-styles` theme CSS, which that theme opted into.
8. The 1px dark line at the top of `shots/cover.png` is the bottom border of the preceding Group block bleeding into the crop, not part of Cover.
9. Viewport 1280px, content width 650px, wide 1000px; widths in tables are at that size.
10. Breadcrumbs/accordion/details/math measured identical before and after (layout rules kept on purpose).
