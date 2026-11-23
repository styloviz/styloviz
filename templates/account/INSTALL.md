# Adding the Styloviz Account Template to an existing app

Version: **2.1.0**

> **Just want to run it?** You don't need this file. This download is a complete
> Angular project — see **README.md** (`npm install && npm start`).

Use this guide when you already have an Angular app and want the template inside
it. The template is **editable source**: copy it in and make it yours.

## 1. Requirements

- Angular **21 or 22** (this download was built with ^22.2.0), standalone
  APIs, TypeScript strict mode.
- Node.js your Angular version accepts: Angular 21 on Node.js 20 (20.19 or later), 22 (22.12 or later) or 24 and later; Angular 22 on Node.js 22 (22.22.3 or later), 24 (24.15 or later) or 26 and later.
- Tailwind CSS **4** set up in the app (`@tailwindcss/postcss` + a
  `.postcssrc.json`, as in this project).

## 2. Install the Styloviz packages

The template needs these packages (derived from its source, including their
Styloviz peer dependencies):

**Free** — from public npm:
```bash
npm i \
  @styloviz/avatar \
  @styloviz/badge \
  @styloviz/button \
  @styloviz/core \
  @styloviz/data \
  @styloviz/forms \
  @styloviz/icons \
  @styloviz/input-field \
  @styloviz/kbd \
  @styloviz/layout \
  @styloviz/modal \
  @styloviz/overlays \
  @styloviz/password-strength \
  @styloviz/tabs \
  @styloviz/toggle-switch
```

## 3. Copy the files

| From this download | To your app |
|---|---|
| `src/app/templates/account/` | `src/app/templates/account/` (any folder works; keep it together) |
| `public/demo/`, `public/favicon.ico`, `public/fonts/`, `public/logo-icon-sm.svg` | your `public/` folder (skip `fonts/` if you use your own font) |

## 4. Register the route

```ts
// app.routes.ts
export const routes: Routes = [
  {
    path: 'templates/account',
    loadChildren: () =>
      import('./templates/account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
];
```

`ACCOUNT_BASE` in `src/app/templates/account/account.config.ts` must match that path —
every internal link is built from it:

```ts
export const ACCOUNT_BASE = '/templates/account';   // mount it anywhere; keep this in step
```

## 5. Wire up the styles

In your global Tailwind stylesheet (usually `src/styles.css`):

1. **The kit stylesheet** — its design tokens (primary and semantic colours,
   radius, shadows), the class-based dark mode and the component animations.
   `ng add @styloviz/core` writes this line; add it if your app does not
   have it yet:

   ```css
   @import "@styloviz/core/styles/styloviz.css";
   ```

2. **Let Tailwind see the Styloviz components.** Tailwind v4 skips
   `node_modules`, so without this every component renders unstyled.

   - **App set up with `ng add @styloviz/core`:** run
     `ng g @styloviz/core:sources` once the template is copied in. The
     template sits under your source root, so its kit imports are picked up and
     the exact `@source` list grows by what it uses.
   - **Otherwise**, the broad lines scan every installed Styloviz package:

     ```css
     @source "../node_modules/@styloviz";
     @source "../node_modules/@styloviz-pro";
     ```

     They are simple and cost stylesheet size; https://styloviz.dev/docs/stylesheet-size
     has the exact list and the numbers.

3. **The template's colours** — paste both blocks from
   `styles.account-tokens.css`.

That is all the template needs. This download's `src/styles.css` is the whole
stylesheet the demo runs on, kit stylesheet included; compare against it if a
page looks different from the demo.

## 6. Providers (recommended)

Copy the `provideSvLinkAdapter(...)` and `provideSvOverlayRouteClose(...)`
providers from `src/app/app.config.ts`. Without them, Styloviz breadcrumbs and
menus fall back to full page loads, and open dialogs stay open across navigation.

## 7. Run it

Start your app and visit `/templates/account`.

## Make it yours

See `src/app/templates/account/CUSTOMIZING.md` for rebranding (name, logo, colours),
navigation, adding pages, wiring real data, and theming.

---

_Package manifest: `template.manifest.json`. License: `LICENSE.txt`._
