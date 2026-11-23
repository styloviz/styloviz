# @styloviz/anchor

> An "on this page" navigation list that tracks scroll position with an IntersectionObserver and smooth-scrolls to a section on click. Vertical (side-rail) and horizontal (pill-row) layouts, nested and collapsible sections, outline numbers, a sliding marker and reading progress. Pro adds a sticky underline bar and an outline written from the article's headings.

Part of the **Styloviz UI Kit** — an Angular 21 & 22 + Tailwind CSS 4 dashboard component library. Standalone, `OnPush`, strongly typed, dark-mode ready.

> **Free tier — MIT licensed.** Use it in personal and commercial projects at no cost, with no account or key. Styloviz Pro (`@styloviz-pro/*`) is a separate tier under a commercial license, installed from its own registry; nothing in this package requires it. Licensing: https://styloviz.dev/license · Pro: https://styloviz.dev/pricing

## Installation

```bash
npm install @styloviz/core @styloviz/icons @styloviz/anchor
```

Requires `@angular/core` and `@angular/common` 21 or 22 (peer range `>=21.0.0 <23.0.0`). Also needs `@styloviz/core`, `@styloviz/icons` — listed above so no extra step is required on npm (on pnpm/yarn, list them yourself). Prefer everything at once? `@styloviz/all` installs the whole free tier in one command.

## Styles (required)

Styloviz components are Tailwind CSS 4 utilities. If the project does not use
Tailwind yet, add it and its PostCSS plugin (the Angular CLI reads
`.postcssrc.json` from the project root):

```sh
npm i -D tailwindcss @tailwindcss/postcss postcss
echo '{ "plugins": { "@tailwindcss/postcss": {} } }' > .postcssrc.json
```

Then, in your global stylesheet (usually `src/styles.css`), import the kit's
tokens and let Tailwind scan the installed packages — it skips `node_modules`
otherwise:

```css
@import "tailwindcss";
@import "@styloviz/core/styles/styloviz.css";
@source "../node_modules/@styloviz";
@source "../node_modules/@styloviz-pro";   /* Pro only */
```

The stylesheet ships in `@styloviz/core` — add it to your install if it is not
there already. Dark mode is class-based (`class="dark"` on `<html>`). Rebrand by
redeclaring a token after the import: `@theme { --color-primary-600: #0f766e; }`.

Those two `@source` lines scan every installed kit package, used or not. Once
your app imports what it uses, run `ng g @styloviz/core:sources`: it replaces
them with one line per kit file your imports reach, and imports only the parts
of the kit stylesheet you use. Run it again after importing another kit
component — in development, a component missing from the list says so in the
console. `ng add @styloviz/core` sets all of this up for you. More:
https://styloviz.dev/docs/stylesheet-size

## Usage

```ts
import { SvAnchorComponent } from '@styloviz/anchor';

@Component({
  standalone: true,
  imports: [SvAnchorComponent],
  template: `
    <sv-anchor [items]="sections" />
  `,
})
export class DemoComponent {}
```

> **Icons you name are registered once, in the app config.** `icon="plus"` draws only after `provideSvIcons([plusIcon])` (`import { plusIcon } from '@styloviz/icons/glyph/plus'`), or `provideSvIcons(svAllIcons)` from `@styloviz/icons` to start with every free glyph. In an app with `@styloviz-pro/icons`, a Pro glyph you register draws here too (`provideSvIcons([folderPlusProIcon])`). The same goes for a name inside the items you pass. An unregistered name warns in the console with the line to add.

## Inputs

| Input | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `readonly AnchorItem[]` | `—` | The sections to list and track, in document order. |
| `root` | `HTMLElement \| null` | `null` | Scroll container the sections live in. `null` = the window/viewport. |
| `orientation` | `AnchorOrientation` | `'vertical'` | Layout axis. |
| `ariaLabel` | `string` | `'On this page'` | Accessible name of the `<nav>` landmark. Two rails on one page need two names, or a screen reader's landmark list shows "On this page" twice. |
| `offset` | `number` | `0` | Extra pixels kept between a jumped-to section and the top of the scroll container — room for a sticky header the section would otherwise land underneath. |
| `offsetFrom` | `HTMLElement \| null` | `null` | A sticky header to measure instead of using a fixed `offset` — its current height becomes the offset, and follows it as it changes. |
| `activation` | `AnchorActivation` | `'last-passed'` | Which reading of "current" to highlight: `'last-passed'` (the last heading scrolled past), `'first-visible'`, `'most-visible'`, or `'nearest-offset'` (the heading closest to the sticky-header line). |
| `urlKey` | `string \| null` | `null` | Reflect the section being read into the URL under this key — pair it with `svHashNavLocation('section')` for `#installation`. Needs `provideSvNavLocation()` at the app root. |
| `urlWriteMode` | `SvNavWriteMode` | `'replace'` | What a CLICK on a nav link does to history — `'push'` makes back return to the section the reader came from. Scrolling always replaces, whatever this says. |
| `appearance` | `AnchorAppearance` | `'rail'` | The list's look. Vertical: `'rail'`, `'compact'`, `'minimal'`, `'card'`. Horizontal: `'minimal'` draws plain text tabs instead of pills. |
| `marker` | `AnchorMarker` | `'slide'` | How the rail marks the active item. |
| `numbered` | `boolean` | `false` | Prefix each item with its outline number — 1, 1.1, 1.2, 2. |
| `collapsible` | `boolean` | `false` | Show sub-sections only under the section being read, plus any the reader opened with the toggle. |
| `expandedIds` | `readonly string[] (two-way)` | `[]` | With `collapsible`, the parents the reader opened. The active trail is always open on top of these. |
| `progress` | `boolean` | `false` | A reading-progress bar above the list. |
| `activationOffset` | `number \| null` | `null` | Where a section counts as being read, in px from the top of the scroll container — the activation line, set apart from the jump's `offset`. Null uses the same number as the jump. |
| `hashSync` | `AnchorHashSync` | `'off'` | `'auto'` reflects the section being read into `location.hash`, and jumps to the hash on load, with no `provideSvNavLocation()` — `urlKey` wins when both are set. |
| `wrap` | `boolean` | `true` | Horizontal only: wrap the items onto more lines. `false` keeps one line, for a bar that scrolls sideways. |
| `labels` | `Partial<SvAnchorLabels>` | `{}` | Every string the anchor renders. |

## Outputs

| Output | Type | Description |
| --- | --- | --- |
| `progressChange` | `number` | How far the container has scrolled, 0–1, whenever it changes. |
| `activeIdChange` | `string \| null` | Emits whenever the active section changes, including on click-to-jump. |
| `unresolved` | `SvUnresolvedValue<string>` | Emitted when an item points at a section this page does not have exactly one of. `'unknown'` for no element, `'blocked'` for several with the same id. |
| `expandedIdsChange` | `readonly string[]` | Emits the new `expandedIds` whenever it changes — the output half of `[(expandedIds)]`. |

## Documentation

Full API reference and live demos: https://styloviz.dev/docs/anchor

## License

MIT — see https://styloviz.dev/license. Styloviz Pro (`@styloviz-pro/*`) is licensed separately.
