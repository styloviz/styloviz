# @styloviz/commerce

> Storefront basics — price, pricing table, address card, file display and QR codes.

Part of the **Styloviz UI Kit** — an Angular 21 & 22 + Tailwind CSS 4 dashboard component library. Standalone, `OnPush`, strongly typed, dark-mode ready.

> **Free tier — MIT licensed.** Use it in personal and commercial projects at no cost, with no account or key. Styloviz Pro (`@styloviz-pro/*`) is a separate tier under a commercial license, installed from its own registry; nothing in this package requires it. Licensing: https://styloviz.dev/license · Pro: https://styloviz.dev/pricing

## Installation

```bash
npm install @styloviz/core @styloviz/icons @styloviz/commerce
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

Every component in `@styloviz/commerce` has its own entry point, like `@styloviz/commerce/address-card`. Import from the entry point, not from `@styloviz/commerce`: bundlers put everything an import reaches in the same chunk, and the package entry reaches every component in it. Both work, but only the entry point keeps your bundle to the components you use.

```ts
import { SvAddressCardComponent } from '@styloviz/commerce/address-card';

@Component({
  standalone: true,
  imports: [SvAddressCardComponent],
  template: `
    <sv-address-card [address]="address" (edit)="edit($event)" (remove)="remove($event)" />
  `,
})
export class DemoComponent {}
```

## Inputs

| Input | Type | Default | Description |
| --- | --- | --- | --- |
| `address` | `Address` | `—` | The address to display. |
| `selectable` | `boolean` | `false` | Radio-style selection mode (checkout address picker). |
| `selected` | `boolean` | `false` | Selected state (parent-controlled in a radio group). |
| `showActions` | `boolean` | `true` | Show the action row. |
| `canEdit` | `boolean` | `true` | Show the edit action. |
| `canRemove` | `boolean` | `true` | Show the remove action. |
| `canSetDefault` | `boolean` | `true` | Show the "Set as default" action (hidden when already default). |
| `maskLevel` | `AddressMaskLevel` | `'none'` | Print the address in full, or with its identifying parts masked — house and flat numbers, the inward half of the postcode and all but the last four phone digits. |
| `confirmRemove` | `boolean` | `true` | Ask before deleting. On by default. A saved address is not something the component can put back — see AddressActionEvent — and the trash button is a 32px icon sitting next to an edit button of the same size in a grid of near-identical cards. Turn it off only where the host runs its own confirmation dialog. |
| `saving` | `boolean` | `false` | True while a write against this address is being sent. Freezes the actions, so a slow round-trip cannot be turned into two deletes. |
| `actionError` | `SvDataError \| string \| null` | `null` | The last write failed. Reported on the card, because the card is still here — the host never took it out, and the badge never moved. |
| `defaultCandidates` | `readonly Address[]` | `[]` | The other addresses that could take over as default, offered as a choice in the confirmation when THIS address is the default one being removed. The card cannot see the address book, so it cannot pick — but given the candidates it can ask, and the answer rides back on `nextDefaultId`. Left empty, the confirmation says plainly that there will be no default afterwards, which is the outcome the host then has to handle. Ignored entirely when this address is not the default. |

## Outputs

| Output | Type | Description |
| --- | --- | --- |
| `addressSelected` | `Address` | Emitted when the card is chosen in selectable mode. Named `addressSelected`, not `select`: `select` is a native DOM event name (@angular-eslint/no-output-native), so an `(select)` binding is ambiguous with the native one, and `selected` is already taken by the input above. Matches the kit's `<thing>Selected` pattern (see search-bar's `suggestionSelected`). |
| `edit` | `Address` | Emitted when the edit action is pressed. |
| `remove` | `AddressActionEvent` | The user confirmed deleting this address. Bind this or nothing happens: the component only asks, it never deletes. |
| `setDefault` | `AddressActionEvent` | "Set as default" was pressed. Persist it — the badge follows `address()`. |

## Forms integration

A **ControlValueAccessor** works with `[formControl]`, `formControlName`, `[(ngModel)]` and Signal Forms `[formField]`. An **output-driven** component is bound through its own inputs and outputs instead — the reason is given for each.

| Component | Forms integration |
| --- | --- |
| `sv-address-card` | Output-driven — It shows saved addresses and emits actions — `(addressSelected)`, `(edit)`, `(remove)`, `(setDefault)`; there is no editable value to bind. |
| `sv-address-form` | Output-driven — A whole form with its own fields, verification and submit — persist on `(save)`. Embed it as a sub-form; it is not one field of yours. |

## Documentation

Full API reference and live demos: https://styloviz.dev/docs/address-card

## License

MIT — see https://styloviz.dev/license. Styloviz Pro (`@styloviz-pro/*`) is licensed separately.
