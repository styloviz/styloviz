# @styloviz/layout

> App-shell and layout primitives — sidebar, topbar, page header, dashboard shell, footers, divider, toolbar, a macOS-style dock, expand, plus copy-to-clipboard, scroll-to-top and pull-to-refresh.

Part of the **Styloviz UI Kit** — an Angular 21 & 22 + Tailwind CSS 4 dashboard component library. Standalone, `OnPush`, strongly typed, dark-mode ready.

> **Free tier — MIT licensed.** Use it in personal and commercial projects at no cost, with no account or key. Styloviz Pro (`@styloviz-pro/*`) is a separate tier under a commercial license, installed from its own registry; nothing in this package requires it. Licensing: https://styloviz.dev/license · Pro: https://styloviz.dev/pricing

## Installation

```bash
npm install @styloviz/icons @styloviz/core @styloviz/kbd @styloviz/overlays @styloviz/layout
```

Requires `@angular/core` and `@angular/common` 21 or 22 (peer range `>=21.0.0 <23.0.0`). Also needs `@styloviz/icons`, `@styloviz/core`, `@styloviz/kbd`, `@styloviz/overlays` — listed above so no extra step is required on npm (on pnpm/yarn, list them yourself). Prefer everything at once? `@styloviz/all` installs the whole free tier in one command.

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

Every component in `@styloviz/layout` has its own entry point, like `@styloviz/layout/copy-to-clipboard`. Import from the entry point, not from `@styloviz/layout`: bundlers put everything an import reaches in the same chunk, and the package entry reaches every component in it. Both work, but only the entry point keeps your bundle to the components you use.

```ts
import { SvCopyToClipboardComponent } from '@styloviz/layout/copy-to-clipboard';

@Component({
  standalone: true,
  imports: [SvCopyToClipboardComponent],
  template: `
    <sv-copy-to-clipboard text="npm i @styloviz/core" variant="inline" (copied)="onCopied()" />
  `,
})
export class DemoComponent {}
```

> **Icons you name are registered once, in the app config.** `icon="plus"` draws only after `provideSvIcons([plusIcon])` (`import { plusIcon } from '@styloviz/icons/glyph/plus'`), or `provideSvIcons(svAllIcons)` from `@styloviz/icons` to start with every free glyph. In an app with `@styloviz-pro/icons`, a Pro glyph you register draws here too (`provideSvIcons([folderPlusProIcon])`). The same goes for a name inside the items you pass. An unregistered name warns in the console with the line to add.

## Inputs

| Input | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | `''` | Text to copy to clipboard. |
| `successLabel` | `string` | `'Copied!'` | Label shown after successful copy. |
| `successDuration` | `number` | `2000` | Duration in ms before reverting to default state. |
| `variant` | `CopyVariant` | `'inline'` | Display variant. |
| `size` | `CopySize` | `'md'` | Component size. |
| `label` | `string` | `''` | Placeholder shown when no text content is provided via ng-content. |
| `ariaLabel` | `string` | `'Copy to clipboard'` | Accessible name of the copy button — the only name `icon-only` has. Name WHAT is copied ("Copy API key"), and localise it here. Never derived from `label`, which may be the (sensitive) value itself. |
| `sensitive` | `boolean` | `false` | Treat the value as a secret — an API key, a recovery code, a token. A copied secret leaves no trace and gets no warning from a generic copy button. On: the `label` is masked, the success announcement becomes `sensitiveWarning`, and every copy emits `copyAudited`. Off by default — the common use is a command or an id, and masking those would break them. |
| `sensitiveReveal` | `CopySensitiveReveal` | `'masked'` | How a `sensitive` label is shown: `masked`, `revealable` (toggle) or `visible`. |
| `sensitiveField` | `string` | `'value'` | Which field was copied, for the audit event's `field`. |
| `sensitiveWarning` | `string` | `'Copied. This value is secret` | Announced (and shown in the block variant) after a sensitive copy. |
| `requireAuthorization` | `boolean` | `true` | Whether revealing a `sensitiveReveal="revealable"` value needs the host's authorization first. While on and `revealAuthorized` is off, the toggle emits `revealRequest` instead of revealing — step up, then set `revealAuthorized`. |
| `revealAuthorized` | `boolean` | `false` | The host has re-authenticated the user; the reveal toggle may reveal. |
| `copyTimeout` | `number` | `10000` | How long (ms) a clipboard write may stay pending before it is abandoned as `failed` and `busy` clears. A write that never settles — a permission prompt left open, a native bridge that never answers — would otherwise leave the button busy forever. A late answer after the timeout is ignored. An invalid value (`0`, negative, `NaN`, `Infinity`) uses the default. |

## Outputs

| Output | Type | Description |
| --- | --- | --- |
| `copied` | `void` | Emitted after text is successfully copied. |
| `copyError` | `unknown` | Emitted when copying fails (both the Clipboard API and the fallback), or when the write did not settle within `copyTimeout`. The payload is an `SvClipboardError`: `reason` classifies it — `denied`, `insecure-context`, `unavailable` or `failed` (also used for a timeout). When both paths ran and failed, `cause` (and so `message`) is the FALLBACK's error — the last one thrown — while `reason` is derived from the Clipboard API's rejection. Typed `unknown` for compatibility; narrow with `instanceof SvClipboardError`. |
| `copyAudited` | `SvSensitiveCopyEvent` | A `sensitive` value reached the clipboard. The event says who, which field and when — never the value itself. Log it. |
| `revealRequest` | `void` | The user asked to reveal while `requireAuthorization` was on and `revealAuthorized` off. |

## Documentation

Full API reference and live demos: https://styloviz.dev/docs/copy-to-clipboard

## License

MIT — see https://styloviz.dev/license. Styloviz Pro (`@styloviz-pro/*`) is licensed separately.
