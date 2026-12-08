<picture>
  <source media="(prefers-color-scheme: dark)" srcset="/.github/abra_logo_light.svg">
  <source media="(prefers-color-scheme: light)" srcset="/.github/abra_logo_dark.svg">
  <img alt="Abra" src="/.github/abra_logo_dark.svg" width="120">
</picture>

# What's Abra?
Abra is a starter WordPress block theme reset button for the Gutenberg era. Zero design opinions, built for creators of custom-rolled, bespoke experiences. Every WordPress default design decision has been explicitly _\*poofed\*_ away, [Andy Bell's Modern CSS Reset](https://andy-bell.co.uk/a-more-modern-css-reset/) disappears the browser-injected junk — you get a clean slate.

Only necessary templates and patterns to get started are provided, everything else is up to you.

---

## Getting started

The easiest way to get started is to have your favorite LLM clone this repo into your project and activate it for you. 

If you want to do it manually, paste this into your terminal (cd = "change directory"... make sure you are pointing to the right folder on your machine. dragging-and-dropping the folder directly into the terminal will make this easy) —

```bash
cd wp-content/themes
git clone https://github.com/adamtrabold/abra
```

Then activate the theme inside of WP-Admin at **Appearance → Themes**. 

From there, Abra walks you through a one-time setup to configure your pages, install ACF, and optionally create a child theme — all in one place, nothing happens without you saying so.

------

## Starting a project

Once Abra is activated, you'll see the following minimal set of Patterns and Templates to get started. Duplicate a pattern file and give it a new `Slug` in its header to create a new one — it registers automatically.

| | Name | Description |
|---|---|---|
| Pattern | `example-hero` | Minimal hero section starter |
| Template | `index.html` | Blog/home feed |
| Template | `single.html` | Single post |
| Template | `page.html` | Static page |
| Template | `archive.html` | Category, tag, and date archives |
| Template | `404.html` | Not found |
| Template | `search.html` | Search results |
| Template | `design-system.html` | Used by the private `/abra-design-system` page the setup creates — HTML elements at browser defaults. Not offered in the template picker |
| Part | `header.html` | Shared header |
| Part | `footer.html` | Shared footer |

You can build directly in Abra, or create a child theme for your project to keep your work separate from future Abra updates.

If a child theme is not active, Abra offers to create one: on its setup page, and after setup in a notice on the Dashboard and Themes screens. Type your project name, hit **Create Child Theme** — Abra generates a ready-to-edit theme and activates it automatically. Changes you made in the Site Editor (templates, template parts, Global Styles, Additional CSS) are copied to the child, so the site looks the same after the switch.

The child theme gets these files:

| | What |
|---|---|
| `style.css` | Theme header pointing back to Abra as the parent |
| `theme.json` | Empty settings (`"settings": {}`): everything comes from Abra until you add your tokens here |
| `theme-json-reference.json` | A copy of the settings Abra sets, with Abra's values, to copy from (WordPress doesn't read it) |
| `functions.php` | ACF JSON sync, ACF PRO block registration (`blocks/*/block.json`), and loading of the child's CSS on the front end and in the editor |
| `assets/css/global.css`, `assets/css/blocks.css` | Empty apart from a comment, for your site-wide and per-block CSS. They load after Abra's CSS and before Global Styles, on the front end and in the editor |
| `CLAUDE.md` / `DESIGN.md` | Context stubs scoped to the child project |
| `acf-json/` | Empty directory for ACF field group sync |
| `/templates/` | Copies of all templates except `design-system.html` (parent dev tool) |
| `/parts/` | Copies of all template parts |

Templates and parts are copies, so later fixes to Abra's templates don't reach the child (the child's `DESIGN.md` says how to take one). Patterns are not copied: the child inherits Abra's.

---

## Style tokens

Since you can edit your site's theme in code or in the WordPress admin, Design tokens live in two places inside `theme.json`, depending on whether the block editor inside of WP-Admin needs to expose them as controls:

**Editor controls** (color swatches, font pickers, size presets) → named arrays in `settings`:
- Colors → `settings.color.palette`
- Fonts → `settings.typography.fontFamilies`
- Sizes → `settings.typography.fontSizes`
- Spacing → `settings.spacing.spacingSizes`
- Shadows → `settings.shadow.presets`

**Arbitrary CSS values** (border radius, transitions, z-index — anything the editor doesn't need to surface) → `settings.custom.{group}.{key}`, which WordPress then auto-generates as `--wp--custom--{group}--{key}` CSS custom properties:

```json
"custom": {
    "borderRadius": { "sm": "4px", "md": "8px", "lg": "16px" }
}
```

```css
.card { border-radius: var(--wp--custom--border-radius--md); }
```

Abra ships no tokens of either kind: nothing exists until you add it. Your child theme's `theme-json-reference.json` is a copy of the `settings` Abra sets, with Abra's values — copy a section into the child's `theme.json` and change what you need (or have an agent do it). For every option WordPress supports, see the [theme.json schema](https://schemas.wp.org/wp/7.2/theme.json).

If you let the setup page create it, visit `/abra-design-system` on your site (it is private, so log in first) to see HTML elements in their reset state.


> **Note:** Style changes made in the WordPress Appearance panel (Site Editor) are saved to the database, not to `theme.json`. They won't carry between environments unless the database travels with the files. Push your database when making changes via the WordPress Admin Editor, or use a plugin like [Create Block Theme](https://wordpress.org/plugins/create-block-theme/) to write Appearance panel changes back to a file that can be pushed.

---

## Working with an LLM

Abra ships with a context layer for AI coding assistants:

- `CLAUDE.md` — maps the theme's file structure and documents the most common FSE failure modes
- `DESIGN.md` — explains the token architecture and how to translate Figma decisions to WordPress constructs
- `/abra-build` and `/abra-review` — Claude Code slash commands for building WP constructs and auditing FSE compliance, in `_dev/claude/commands/`

The slash commands don't load from `_dev/`. Claude Code reads commands from `.claude/commands/` in the folder you open it in, so copy them there (from the theme folder, or into the child theme if you work there):

```bash
mkdir -p .claude/commands
cp _dev/claude/commands/*.md .claude/commands/
```

`_dev/` is only in the git repository, not in the theme zip. Child themes generated by Abra get their own `CLAUDE.md` and `DESIGN.md`, scoped to the child.

---

## Tests

`tests/wp-compat/` checks Abra against real WordPress installs: that the canvas stays blank (no WordPress CSS beyond what `DESIGN.md` lists as kept), that edits made in the admin show on the front end and in the editor, the child theme generator, the theme.json schema and more. [`tests/wp-compat/README.md`](tests/wp-compat/README.md) lists each suite, its command and what it needs.

---

## Content design via ACF

[Advanced Custom Fields](https://www.advancedcustomfields.com/) is a WordPress plugin that makes it easy to customize the content of your site — things like a hero image, a testimonial, or a team member card. You can install ACF directly from the Abra setup wizard when you first activate the theme. Free ACF adds fields; building custom ACF blocks needs ACF PRO.

---

## Figma kit

If Abra is a reset WordPress theme, the [Abra Figma Kit](https://www.figma.com/community/file/1669854326293587407) is the corresponding reset Figma file. It maps 1:1 with every HTML element and WordPress core block that comes with Abra, with zero theme styling applied. You'll need to access it separately, but it's perfect for starting your new design, and easy for LLMs to understand and translate forward...some may say it's magical?

- **HTML Elements** — every element at browser UA defaults (no Abra styling applied)
- **WP Blocks** — all core blocks in their reset state, named `core/block-name`
- **Templates** — FSE template skeletons (Single, Page, Archive, 404, Search) as skeleton + visual pairs
- **Variables** — token collections mapped to WP `theme.json` categories (spacing, shadows, color, typography)
