# @styloviz/schematics

Angular schematics for the [Styloviz](https://styloviz.dev) Angular + Tailwind CSS 4
component kit.

## `ng add @styloviz/core`

Sets up an Angular app (21 or 22) to render Styloviz, in one command:

```sh
ng add @styloviz/core
```

- adds `@styloviz/core`, `@styloviz/icons`, `@styloviz/button` and Tailwind 4
  (`tailwindcss`, `@tailwindcss/postcss`, `postcss`), keeping any version you
  already have;
- creates `.postcssrc.json` for the Tailwind 4 PostCSS plugin, unless you have a
  PostCSS config;
- prepends `@import "tailwindcss"`, the kit stylesheet and an `@source` for the
  kit's templates to your global stylesheet (`@styloviz-pro` too, when Pro is
  installed);
- adds `provideStyloviz()` to `app.config.ts`;
- adds a demo page at `/styloviz` (pass `--demo=false` to skip it);
- under pnpm, adds two lines to `.npmrc` that hoist the `@styloviz/*` and
  `@styloviz-pro/*` packages. pnpm links only your direct dependencies, so
  without them nothing that `@styloviz/all` or `@styloviz-pro/all` brings in
  resolves. pnpm then asks to rebuild `node_modules` once: answer Y;
- runs `sources` (below), after the install: Tailwind then reads only the kit
  files your app uses, and the first build of a new app fits Angular's default
  budgets. Where that cannot work yet — a kit package in `package.json` that
  is not installed (`--skip-install`), or a source root that contains
  `node_modules` — the broad `@source` lines stay and `ng add` says what to do.
  `--sources=false` keeps the broad lines.

Running it again changes nothing. The same schematic is `ng add @styloviz/schematics`.

## `ng g @styloviz/core:sources`

Makes an app pay, in stylesheet size, only for the kit components it uses:

```sh
ng g @styloviz/core:sources            # write the list
ng g @styloviz/core:sources --check    # in CI: fail when the list is out of date
ng g @styloviz/core:sources --all      # go back to scanning every kit package

ng build --stats-json                  # exact: what the production build ships
ng g @styloviz/core:sources --from-build
```

`--check` reads what the lines say, not how they are written. The Angular CLI
runs your formatter (Prettier, oxfmt) on the stylesheet as soon as the schematic
has written it, so the quotes or the spacing on disk may differ from what was
written; the list is still up to date.

A broad `@source` for `node_modules/@styloviz` scans every installed package. With an install
bundle that is every package, so even an empty app builds a 434 kB stylesheet
and an initial bundle over Angular's 500 kB budget warning. `ng add` runs this
schematic for you; run it yourself after you change your kit imports. It follows the app's
imports into the installed packages — by name through each package's barrel, so
one checkbox from `@styloviz/forms` reaches the checkbox file and nothing else —
and writes one `@source` per kit file reached into a marked block of the global
stylesheet. The `ng add` demo app goes from 434 kB to 86 kB of CSS.

It also adds `source(none)` to `@import "tailwindcss"`. That is needed: Tailwind
widens a file `@source` inside `node_modules` to its whole package whenever
another source contains `node_modules`, and the default import scans the whole
workspace. So the block also lists what the automatic scan used to find: the
app's source root, every library project's source root, the build's asset
folders, and any app file imported from outside them.

It also imports the kit stylesheet in parts. `@styloviz/core/styles/styloviz.css`
is shipped cut into `styles/parts/*.css` too: the tokens and the bare-border
default every app needs, and the rest — the glow, each preset theme, each
component's animations — as parts of their own. The single import becomes a
second marked block of `@import`s for the parts your code and the listed kit
files mention, in styloviz.css's order, so the cascade is unchanged. The `ng
add` demo app goes from 86 kB to 47 kB of CSS this way. A preset whose class
name your code builds at run time (`'sv-theme-' + name`) brings all four.

By default the list is every kit file the imports reach, which is a safe
superset: a component you import but never put in a template is still listed.
`--from-build` reads the kit files a production build actually shipped from its
`--stats-json` output instead (lazy chunks and the server build included), and
refuses stats older than your code or your install. `--stats <file>` names the
stats file when it is not in the app's output folder.

Run it again whenever you import another kit component; `--check` catches a
forgotten run (with `--from-build`, after a fresh `ng build --stats-json`). In a
development build, a component whose file is missing from the list says so in
the console, with this command. A class name built at run time from pieces (`'bg-' + tone`)
was never found by any scan; list it with `@source inline("…")`.

## `ng g @styloviz/schematics:migrate-primeng`

Moves a PrimeNG 21 app onto Styloviz, applying the selector map that
[styloviz.dev/primeng-alternative](https://styloviz.dev/primeng-alternative)
shows:

```sh
npm i -D @styloviz/schematics
ng g @styloviz/schematics:migrate-primeng            # the whole workspace
ng g @styloviz/schematics:migrate-primeng --path src/app/admin
```

- renames every mapped PrimeNG element (`<p-table>` → `<sv-data-table>`) in
  `.html` files and inline templates;
- in each component that now uses Styloviz, imports the Styloviz classes and
  removes the PrimeNG modules it no longer needs;
- adds the Styloviz packages now in use to `package.json`.

It does not translate inputs — PrimeNG's `[value]` on a table is Styloviz's
`[rows]` — so it lists every migrated selector with its docs page, and reports
everything it left alone: attribute directives such as `pTooltip`, and the
PrimeNG components Styloviz has no equivalent for, with the reason.

## `ng update`

Every Styloviz package names the whole kit as its `packageGroup`, so
`ng update @styloviz/core` moves every installed Styloviz package together and
runs the kit's migrations once:

- **2.0.0** — icons are registered per glyph. An upgraded app is opted into the
  full glyph set (`provideSvIcons(svAllIcons)`, plus `svAllProIcons` with the Pro
  icons), so every icon keeps rendering. Trim it to the glyphs you use
  afterwards.
- **2.0.0** — one pie family. `sv-default-pie-chart(-pro)` becomes
  `sv-pie-chart(-pro)` and `sv-donut-chart` becomes
  `sv-pie-chart-pro variant="donut"` (keeping its 1.x size), with the classes and
  the option and slice types renamed.
- **2.0.0** — the data table's phone layout is one input: `[cardOnMobile]="true"`
  becomes `responsive="cards"`. Each file that uses `sv-record-grid` is listed for
  you to fold into the table's `responsive="records"` by hand.

## License

MIT
