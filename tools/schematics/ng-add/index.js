'use strict';
/**
 * `ng add @styloviz/core` — make a fresh Angular app render Styloviz (FL-B7).
 *
 *   1. dependencies   @styloviz/core, @styloviz/icons, @styloviz/button (the demo)
 *                     and Tailwind 4 (tailwindcss, @tailwindcss/postcss, postcss).
 *                     Only what is MISSING is added: a version the app already
 *                     pins — or a local tarball it installed from — is kept.
 *   2. .postcssrc.json  the Tailwind 4 PostCSS plugin, when the app has no PostCSS config.
 *   3. global styles  `@import "tailwindcss"`, the kit stylesheet (tokens, the
 *                     class-based dark variant, component CSS) and an `@source`
 *                     for the kit's templates (`@styloviz-pro` too, when Pro is
 *                     installed), prepended once.
 *   4. app.config.ts  `provideStyloviz()` in the providers.
 *   5. demo page      /styloviz, a standalone page with a few buttons, routed
 *                     lazily — the proof the setup works, and a thing to delete.
 *   6. angular.json   `allowedCommonJsDependencies` gains the CommonJS modules
 *                     jspdf pulls in (the kit's PDF/PNG export loads it lazily).
 *                     Without them the first production build after adding an
 *                     export feature prints ~18 warnings the app cannot act on
 *                     (FL-L2). The templates ship the same list.
 *   7. .npmrc         under pnpm only: hoist the two Styloviz scopes, so the
 *                     packages the install bundles bring in resolve by name.
 *   8. sources        `ng g @styloviz/core:sources` (M-1 A4): the broad `@source`
 *                     lines become one line per kit file the app uses, and the
 *                     kit stylesheet only the parts it uses — so the first build
 *                     of a new app fits Angular's default budgets. It reads the
 *                     installed packages, so it runs after the install task;
 *                     when nothing is to be installed, in this run. Where it
 *                     cannot run (packages not installed yet, `--skip-install`)
 *                     or cannot be exact (a source root that holds
 *                     node_modules), the broad lines stay and it says what to run.
 *                     `--sources=false` keeps the broad lines.
 *
 * Every step is idempotent: running it twice changes nothing the second time.
 */
const { SchematicsException } = require('@angular-devkit/schematics');
const { NodePackageInstallTask, RunSchematicTask } = require('@angular-devkit/schematics/tasks');
const { posix } = require('node:path');
const { readJson, resolveProject } = require('../lib/workspace');
const { hasSourcesBlock, hasPartsBlock } = require('../lib/sources-block');
const { sources } = require('../sources/index');

const KIT_VERSION = require('../package.json').version;

const DEPENDENCIES = {
  '@styloviz/core': `^${KIT_VERSION}`,
  '@styloviz/icons': `^${KIT_VERSION}`,
  '@styloviz/button': `^${KIT_VERSION}`,
};
const DEV_DEPENDENCIES = {
  tailwindcss: '^4.1.0',
  '@tailwindcss/postcss': '^4.1.0',
  postcss: '^8.5.0',
};

/**
 * Scopes pnpm must hoist for the install bundles to work (live-user test M-2).
 *
 * pnpm links only a project's DIRECT dependencies into node_modules.
 * `@styloviz/all` and `@styloviz-pro/all` are bundles: they depend on every
 * package, and the app imports those packages by name — so under pnpm's
 * defaults not one resolves, and the build fails with a "Could not resolve"
 * per import. Hoisting the two scopes is pnpm's own answer, and with it
 * Tailwind's `@source` scan reads the same files as under npm (the same
 * stylesheet, byte for byte, measured on a real app).
 *
 * Written only for pnpm: npm warns about `.npmrc` keys it does not know.
 * Keep in step with PNPM_HOIST_NPMRC in src/app/shared/registry.config.ts —
 * scripts/schematics.node.spec.ts compares the two.
 */
const PNPM_HOIST_PATTERNS = ['@styloviz/*', '@styloviz-pro/*'];

/** jspdf's CommonJS modules — the same list scripts/lib/template-project.mjs gives the templates. */
const EXPORT_COMMONJS = ['html2canvas', 'canvg', 'raf', 'rgbcolor', 'core-js'];

function addDependencies(tree, context) {
  const pkg = readJson(tree, '/package.json');
  if (!pkg) throw new SchematicsException('No package.json at the workspace root.');
  const added = [];
  for (const [section, wanted] of [['dependencies', DEPENDENCIES], ['devDependencies', DEV_DEPENDENCIES]]) {
    pkg[section] = pkg[section] ?? {};
    for (const [name, range] of Object.entries(wanted)) {
      if (pkg.dependencies?.[name] || pkg.devDependencies?.[name]) continue;
      pkg[section][name] = range;
      added.push(name);
    }
    pkg[section] = Object.fromEntries(Object.entries(pkg[section]).sort(([a], [b]) => a.localeCompare(b)));
  }
  tree.overwrite('/package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  if (added.length) context.logger.info(`✔ Added ${added.join(', ')}`);
  return added.length > 0;
}

function addPostcssConfig(tree, context, root) {
  const has = ['.postcssrc.json', 'postcss.config.js', 'postcss.config.mjs', 'postcss.config.cjs'].some((f) => tree.exists(posix.join('/', root, f)) || tree.exists(`/${f}`));
  if (has) return;
  tree.create(posix.join('/', root, '.postcssrc.json'), `${JSON.stringify({ plugins: { '@tailwindcss/postcss': {} } }, null, 2)}\n`);
  context.logger.info('✔ Created .postcssrc.json (Tailwind 4 PostCSS plugin)');
}

function addStyles(tree, context, stylesPath) {
  const path = `/${stylesPath.replace(/^\/+/, '')}`;
  const current = tree.exists(path) ? tree.read(path).toString('utf8') : '';
  const toNodeModules = posix.relative(posix.dirname(path), '/node_modules') || 'node_modules';
  // Quote-agnostic: the CLI may reformat what this wrote with single quotes.
  const lines = [
    [/@import\s+['"]tailwindcss['"]/, `@import "tailwindcss";`],
    [/@styloviz\/core\/styles\/styloviz\.css/, `@import "@styloviz/core/styles/styloviz.css";`],
    [/@source\s+['"][^'"]*node_modules\/@styloviz['"]/, `@source "${toNodeModules}/@styloviz";`],
    // Root cause 2 of M-1: without this line a Pro buyer's components rendered
    // unstyled, with no error. Only when Pro is installed: an empty scope is noise.
    ...(isInstalledDir(tree, '/node_modules/@styloviz-pro') ? [[/@source\s+['"][^'"]*node_modules\/@styloviz-pro['"]/, `@source "${toNodeModules}/@styloviz-pro";`]] : []),
  ]
    // Once `ng g @styloviz/core:sources` has written its blocks, they say what
    // Tailwind scans and which parts of the kit stylesheet load; the broad
    // line, or the whole stylesheet again, would undo them.
    .filter(([marker, line]) => !marker.test(current) && !(line.startsWith('@source') && hasSourcesBlock(current)) && !(line.includes('styloviz.css') && hasPartsBlock(current)))
    .map(([, line]) => line);
  if (!lines.length) return;
  // A Pro line added to a stylesheet that already has the rest goes after the free one.
  const free = current.split('\n').findIndex((l) => /@source\s+['"][^'"]*node_modules\/@styloviz['"]/.test(l));
  if (free >= 0 && lines.length === 1 && lines[0].includes('@styloviz-pro')) {
    const rows = current.split('\n');
    rows.splice(free + 1, 0, lines[0]);
    tree.overwrite(path, rows.join('\n'));
    context.logger.info(`✔ ${posix.basename(path)}: @source for the installed Pro packages`);
    return;
  }
  const next = `${lines.join('\n')}\n${current ? `\n${current}` : ''}`;
  if (tree.exists(path)) tree.overwrite(path, next);
  else tree.create(path, next);
  context.logger.info(`✔ ${posix.basename(path)}: Tailwind 4, the Styloviz stylesheet and @source`);
}

function isInstalledDir(tree, path) {
  const dir = tree.getDir(path);
  return dir.subdirs.length > 0 || dir.subfiles.length > 0;
}

function addProvider(tree, context, sourceRoot) {
  const path = posix.join('/', sourceRoot, 'app/app.config.ts');
  if (!tree.exists(path)) {
    context.logger.warn(`! No ${path}: add provideStyloviz() from '@styloviz/core' to your application providers.`);
    return;
  }
  let src = tree.read(path).toString('utf8');
  if (src.includes('provideStyloviz(')) return;
  const providers = src.match(/providers\s*:\s*\[/);
  if (!providers) {
    context.logger.warn(`! ${path} has no providers array: add provideStyloviz() from '@styloviz/core' yourself.`);
    return;
  }
  const at = providers.index + providers[0].length;
  src = `${src.slice(0, at)}\n    provideStyloviz(),${src.slice(at)}`;
  src = `import { provideStyloviz } from '@styloviz/core';\n${src}`;
  tree.overwrite(path, src);
  context.logger.info('✔ app.config.ts: provideStyloviz()');
}

const DEMO = `import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { SvButtonComponent } from '@styloviz/button';

/**
 * Added by \`ng add @styloviz/core\` to prove the setup renders. Delete it — and
 * its route in app.routes.ts — once you have your own pages.
 */
@Component({
  selector: 'app-styloviz-demo',
  imports: [SvButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <main class="mx-auto max-w-2xl space-y-6 p-8">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Styloviz is set up</h1>
      <p class="text-gray-600 dark:text-gray-300">
        Tailwind 4, the Styloviz tokens and the kit stylesheet are loaded. Browse the components at
        <a class="font-semibold text-primary-600 underline dark:text-primary-400" href="https://styloviz.dev/components">styloviz.dev</a>.
      </p>
      <div class="flex flex-wrap gap-3">
        <sv-button label="Primary" (clicked)="clicks.set(clicks() + 1)" />
        <sv-button label="Secondary" variant="secondary" />
        <sv-button label="Outline" btnStyle="outline" />
      </div>
      <p class="text-sm text-gray-500 dark:text-gray-400" aria-live="polite">Clicked {{ clicks() }} time(s).</p>
    </main>
  \`,
})
export class StylovizDemoComponent {
  protected readonly clicks = signal(0);
}
`;

function addDemo(tree, context, sourceRoot) {
  const file = posix.join('/', sourceRoot, 'app/styloviz-demo/styloviz-demo.component.ts');
  if (!tree.exists(file)) tree.create(file, DEMO);
  const routes = posix.join('/', sourceRoot, 'app/app.routes.ts');
  if (!tree.exists(routes)) {
    context.logger.warn(`! No ${routes}: route StylovizDemoComponent yourself to see the demo page.`);
    return;
  }
  let src = tree.read(routes).toString('utf8');
  if (src.includes('styloviz-demo')) return;
  const list = src.match(/:\s*Routes\s*=\s*\[/);
  if (!list) {
    context.logger.warn(`! ${routes} has no Routes array: route StylovizDemoComponent yourself.`);
    return;
  }
  const at = list.index + list[0].length;
  src = `${src.slice(0, at)}\n  {\n    path: 'styloviz',\n    loadComponent: () => import('./styloviz-demo/styloviz-demo.component').then((m) => m.StylovizDemoComponent),\n  },${src.slice(at)}`;
  tree.overwrite(routes, src);
  context.logger.info('✔ Demo page at /styloviz');
}

function allowExportCommonJs(tree, context, projectName) {
  const workspace = readJson(tree, '/angular.json');
  const project = workspace?.projects?.[projectName];
  const build = project?.architect?.build ?? project?.targets?.build;
  if (!build) return;
  build.options = build.options ?? {};
  const allowed = build.options.allowedCommonJsDependencies ?? [];
  const missing = EXPORT_COMMONJS.filter((m) => !allowed.includes(m));
  if (!missing.length) return;
  build.options.allowedCommonJsDependencies = [...allowed, ...missing];
  tree.overwrite('/angular.json', `${JSON.stringify(workspace, null, 2)}\n`);
  context.logger.info(`✔ angular.json: allowed jspdf's CommonJS modules (${missing.join(', ')})`);
}

/**
 * Whether the workspace installs with pnpm: its lockfile or workspace file,
 * else the CLI's configured package manager, else the tool that launched us.
 */
function usesPnpm(tree) {
  if (tree.exists('/pnpm-lock.yaml') || tree.exists('/pnpm-workspace.yaml')) return true;
  const packageManager = readJson(tree, '/angular.json')?.cli?.packageManager;
  if (packageManager) return packageManager === 'pnpm';
  return (process.env.npm_config_user_agent ?? '').startsWith('pnpm/');
}

/** Appends the missing hoist lines to the workspace `.npmrc`. True when it wrote any. */
function hoistForPnpm(tree, context) {
  if (!usesPnpm(tree)) return false;
  const current = tree.exists('/.npmrc') ? tree.read('/.npmrc').toString('utf8') : '';
  const present = new Set(current.split(/\r?\n/).map((l) => l.trim()));
  const missing = PNPM_HOIST_PATTERNS.map((p) => `public-hoist-pattern[]=${p}`).filter((l) => !present.has(l));
  if (!missing.length) return false;
  const next = `${current}${current && !current.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`;
  if (tree.exists('/.npmrc')) tree.overwrite('/.npmrc', next);
  else tree.create('/.npmrc', next);
  context.logger.info("✔ .npmrc: pnpm hoists the Styloviz packages, so the bundles' components resolve");
  return true;
}

/** The app's kit dependencies that are not in node_modules yet. */
function uninstalledKitPackages(tree) {
  const pkg = readJson(tree, '/package.json') ?? {};
  return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    .filter((name) => /^@styloviz(?:-pro)?\//.test(name))
    .filter((name) => !tree.exists(`/node_modules/${name}/package.json`))
    .sort();
}

const SOURCES_COMMAND = 'ng g @styloviz/core:sources';

/**
 * Step 8 — `sources`, for `ng add` (the private `ng-add-sources` schematic, run
 * after the install; or in the same run when nothing is to be installed).
 *
 * `ng add` must still succeed when the exact list cannot be written, so the
 * broad lines step 3 wrote stay and the user is told what to run:
 * - a kit package the app depends on is not installed — an exact list made
 *   now would leave its files out, and its components unstyled;
 * - `sources` refuses the workspace (a source root that holds node_modules, a
 *   Tailwind import with its own `source(…)`): its message says why.
 *
 * @param {{ project?: string }} options
 */
function ngAddSources(options = {}) {
  return (tree, context) => {
    const missing = uninstalledKitPackages(tree);
    if (missing.length) {
      context.logger.info(
        `  Tailwind scans every installed kit package for now. Once ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} installed, ` +
          `run \`${SOURCES_COMMAND}\` so it reads only the kit files your app uses.`,
      );
      return tree;
    }
    try {
      return sources({ project: options.project })(tree, context);
    } catch (error) {
      if (!(error instanceof SchematicsException)) throw error;
      context.logger.warn(`! Kept the broad @source lines: ${error.message}`);
      return tree;
    }
  };
}

/** @param {{ project?: string, demo?: boolean, skipInstall?: boolean, sources?: boolean }} options */
function ngAdd(options = {}) {
  return (tree, context) => {
    const project = resolveProject(tree, options);
    const changed = addDependencies(tree, context);
    addPostcssConfig(tree, context, project.root);
    addStyles(tree, context, project.styles);
    addProvider(tree, context, project.sourceRoot);
    if (options.demo !== false) addDemo(tree, context, project.sourceRoot);
    allowExportCommonJs(tree, context, project.name);
    // A new hoist pattern only takes effect on the next install, so it asks for one too.
    const hoisted = hoistForPnpm(tree, context);
    let install;
    if ((changed || hoisted) && !options.skipInstall) {
      // ★ pnpm rebuilds node_modules for a new hoist pattern and ASKS first. The
      //   task's defaults hide its output and give it no terminal, so pnpm
      //   aborted (ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY) — for every user
      //   who ran `pnpm add` before `ng add`. This install runs in their terminal.
      //   Not `confirmModulesPurge=false` in their config: that would change how
      //   pnpm behaves in their project from then on, silently.
      install = context.addTask(hoisted ? new NodePackageInstallTask({ hideOutput: false, quiet: false }) : new NodePackageInstallTask());
      if (hoisted) context.logger.info('  pnpm will ask to rebuild node_modules for the new hoist setting: answer Y.');
    }
    context.logger.info('Styloviz is set up. Docs: https://styloviz.dev/docs — or connect the MCP server: npx -y @styloviz/mcp');
    if (options.sources === false) {
      context.logger.info(`  Tailwind scans every installed kit package. \`${SOURCES_COMMAND}\` makes it read only the kit files your app uses.`);
      return tree;
    }
    if (install !== undefined) {
      context.addTask(new RunSchematicTask('ng-add-sources', { project: project.name }), [install]);
      return tree;
    }
    return ngAddSources({ project: project.name });
  };
}

module.exports = { ngAdd, ngAddSources, PNPM_HOIST_PATTERNS };
