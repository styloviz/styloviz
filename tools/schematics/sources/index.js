'use strict';
/**
 * `ng g @styloviz/core:sources` — Tailwind scans only the kit files the app
 * uses (live-user test M-1, step A1).
 *
 * `ng add` points Tailwind at the whole of node_modules/@styloviz. With an
 * install bundle that is every package, used or not, and a real app then fails
 * Angular's default 1 MB budget on stylesheet size alone. This schematic
 * replaces that broad line with one `@source` per kit file the app's imports
 * reach (see walk.js), plus the app's own code, inside one marked block of the
 * global stylesheet:
 *
 *     @import "tailwindcss" source(none);
 *     @import "@styloviz/core/styles/styloviz.css";
 *     / * styloviz:sources start … * /
 *     @source "./";
 *     @source "../node_modules/@styloviz/forms/fesm2022/styloviz-forms-checkbox.mjs";
 *     / * styloviz:sources end * /
 *
 * `source(none)` is required, not tidy-up: measured on Tailwind 4.3, a file
 * `@source` inside node_modules is widened to its WHOLE package whenever any
 * other source is an ancestor of node_modules — and the default
 * `@import "tailwindcss"` scans from the workspace root. With `source(none)`
 * nothing is scanned implicitly, so the block lists what used to be found
 * automatically: the app's source root, every library project's source root,
 * the build's asset folders, and any app file reached outside them.
 *
 * The kit stylesheet's single import becomes a second block of `@import`s:
 * only the parts of it (styles/parts, see parts.js) that the app's code and
 * the listed kit files mention — the glow, a preset theme or a chart's
 * animations are not paid for by an app that never draws them.
 *
 *   --from-build  list the kit files the last production build shipped
 *                 (`ng build --stats-json`) instead of every file the imports
 *                 reach: exact, where the walk is a superset (build-stats.js).
 *   --check       write nothing; fail when the block is out of date (for CI).
 *   --all         write the broad lines back (every installed kit package).
 *
 * Running it twice changes nothing the second time — also when a formatter has
 * been over the stylesheet in between (live-user test M-7). The Angular CLI
 * runs Prettier (or oxfmt) on every file a schematic writes, and a default
 * `ng new` workspace sets `singleQuote`: the `@import "…"` lines written here
 * are `@import '…'` on disk a moment later. So "is it up to date" compares the
 * two stylesheets with their formatting taken out (`canonical`), never byte
 * for byte. Byte for byte, `--check` failed in every default app, for ever.
 */
const { SchematicsException } = require('@angular-devkit/schematics');
const { posix } = require('node:path');
const { readWorkspace, buildTarget, projectPaths, globalCss } = require('../lib/workspace');
const { BLOCK_START, BLOCK_END, START_MARK, END_MARK, PARTS_START, PARTS_END, PARTS_START_MARK, PARTS_END_MARK } = require('../lib/sources-block');
const { loadTypeScript, createWalker, codeFilesUnder, packageName } = require('./walk');
const { statsFiles, shippedKitFiles, assertFresh } = require('./build-stats');
const { readPartsManifest, chooseParts, BINARY } = require('./parts');

const KIT_STYLESHEET = /@styloviz\/core\/styles\/styloviz\.css/;
/** The kit stylesheet imported whole, with nothing after the URL (a `layer(…)` or media list is left as it is). */
const KIT_IMPORT = /^\s*@import\s+(['"])@styloviz\/core\/styles\/styloviz\.css\1\s*;\s*$/;
const KIT_IMPORT_LINE = '@import "@styloviz/core/styles/styloviz.css";';
const TAILWIND_IMPORT = /^(\s*@import\s+(['"])tailwindcss(\/utilities(?:\.css)?)?\2)([^;]*)(;.*)$/;
const BROAD_KIT_SOURCE = /^\s*@source\s+(['"])[^'"]*node_modules\/@styloviz(?:-pro)?\/?\1\s*;\s*$/;
const SOURCE_LINE = /^\s*@source\s+(['"])([^'"]+)\1/;
const NODE_MODULES = '/node_modules';
const AT_RULE_WITH_PATH = /^@(?:import|source)\b/;

/** A workspace path in the tree's form: leading slash, no trailing one. */
function normalize(path) {
  const p = posix.join('/', path);
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
}

/** Whether `dir` is `path` itself or one of its parent folders. */
function contains(dir, path) {
  return dir === '/' || path === dir || path.startsWith(`${dir}/`);
}

/** `@source` wants a path relative to the stylesheet. */
function relativeTo(dir, target) {
  const r = posix.relative(dir, target);
  if (!r) return './';
  return r.startsWith('.') ? r : `./${r}`;
}

/**
 * A stylesheet with its formatting taken out: indentation, runs of spaces,
 * blank lines, the last newline, and which quote an `@import` or `@source`
 * path sits in. Two stylesheets that differ only in what a formatter decides
 * have the same canonical text — the test for "nothing to write" and for
 * `--check` (M-7). Only ever compared, never written.
 */
function canonical(css) {
  return css
    .split('\n')
    .map((row) => canonicalRow(row))
    .filter(Boolean)
    .join('\n');
}

function canonicalRow(row) {
  const r = row.trim().replace(/\s+/g, ' ');
  return AT_RULE_WITH_PATH.test(r) ? r.replace(/'/g, '"') : r;
}

function isDir(tree, path) {
  const dir = tree.getDir(path);
  return dir.subfiles.length > 0 || dir.subdirs.length > 0;
}

/** The tsconfig `paths` the app builds with, following `extends` within the workspace. */
function tsPaths(tree, ts, tsConfig) {
  let entries = null;
  let base = '/';
  let baseUrl = null;
  const visited = new Set();
  for (let file = tsConfig && normalize(tsConfig); file && tree.exists(file) && !visited.has(file); ) {
    visited.add(file);
    const { config } = ts.parseConfigFileTextToJson(file, tree.read(file).toString('utf8'));
    const options = config?.compilerOptions ?? {};
    if (entries === null && options.paths) {
      entries = Object.entries(options.paths);
      base = posix.dirname(file);
    }
    if (baseUrl === null && typeof options.baseUrl === 'string') baseUrl = normalize(posix.join(posix.dirname(file), options.baseUrl));
    const parent = typeof config?.extends === 'string' && config.extends.startsWith('.') ? config.extends : null;
    file = parent && normalize(posix.join(posix.dirname(file), parent.endsWith('.json') ? parent : `${parent}.json`));
  }
  return { base: baseUrl ?? base, entries: entries ?? [] };
}

/** Global stylesheet → the application projects that build with it. */
function stylesheetsToUpdate(tree, workspace, options) {
  const apps = Object.entries(workspace.projects).filter(([, p]) => p.projectType === 'application');
  if (options.project) {
    const project = workspace.projects[options.project];
    if (!project || project.projectType !== 'application') throw new SchematicsException(`No application project "${options.project}" in angular.json.`);
  }
  const groups = new Map();
  for (const [name, project] of apps) {
    if (options.project && name !== options.project) continue;
    const css = globalCss(project);
    const path = css && normalize(css);
    if (!path || !tree.exists(path)) {
      if (options.project) throw new SchematicsException(`"${name}" has no global .css stylesheet. Run ng add @styloviz/core first.`);
      continue;
    }
    const text = tree.read(path).toString('utf8');
    const usesKit =
      KIT_STYLESHEET.test(text) || text.includes(START_MARK) || text.includes(PARTS_START_MARK) || text.split('\n').some((l) => BROAD_KIT_SOURCE.test(l));
    if (!usesKit) {
      if (options.project) throw new SchematicsException(`${path} does not import @styloviz/core/styles/styloviz.css. Run ng add @styloviz/core first.`);
      continue;
    }
    if (!groups.has(path)) groups.set(path, []);
    groups.get(path).push(name);
  }
  if (!groups.size) throw new SchematicsException('No application stylesheet imports @styloviz/core/styles/styloviz.css. Run ng add @styloviz/core first.');
  return groups;
}

/** The folders Tailwind must scan whole once `source(none)` turns the automatic scan off. */
function scanRoots(tree, workspace, appNames, context) {
  const roots = [];
  const add = (path, what) => {
    if (contains(path, NODE_MODULES)) {
      throw new SchematicsException(
        `${what} is ${path === '/' ? 'the workspace root' : path}, which contains node_modules. Tailwind would then read each kit ` +
          'package whole, so an exact list cannot work. Move that code into a folder of its own, or keep the broad scan with --all.',
      );
    }
    if (!roots.some((r) => contains(r, path))) {
      for (let i = roots.length - 1; i >= 0; i--) if (contains(path, roots[i])) roots.splice(i, 1);
      roots.push(path);
    }
  };
  const extraFiles = [];
  for (const name of appNames) {
    const project = workspace.projects[name];
    add(normalize(projectPaths(project).sourceRoot), `The source root of "${name}"`);
  }
  for (const [name, project] of Object.entries(workspace.projects)) {
    if (project.projectType !== 'library') continue;
    const sourceRoot = normalize(projectPaths(project).sourceRoot);
    if (isDir(tree, sourceRoot)) add(sourceRoot, `The source root of library "${name}"`);
  }
  for (const name of appNames) {
    const options = buildTarget(workspace.projects[name])?.options ?? {};
    for (const asset of options.assets ?? []) {
      const input = normalize(typeof asset === 'string' ? asset : asset.input ?? '');
      if (!isDir(tree, input)) continue;
      if (contains(input, NODE_MODULES)) {
        context.logger.warn(`! Asset folder ${input} contains node_modules; it is left out of the scan. List what it needs with an @source line of your own.`);
        continue;
      }
      if (!roots.some((r) => contains(r, input))) roots.push(input);
    }
    const index = typeof options.index === 'string' ? options.index : options.index?.input;
    if (index) {
      const file = normalize(index);
      if (tree.exists(file) && !roots.some((r) => contains(r, file))) extraFiles.push(file);
    }
  }
  return { roots, extraFiles };
}

/** What the block should hold for this stylesheet, exact or broad. */
function plannedLines(tree, workspace, appNames, stylesPath, options, context) {
  const stylesDir = posix.dirname(stylesPath);
  if (options.all) {
    const scopes = ['@styloviz', ...(isDir(tree, `${NODE_MODULES}/@styloviz-pro`) ? ['@styloviz-pro'] : [])];
    return { lines: scopes.map((s) => `@source "${relativeTo(stylesDir, `${NODE_MODULES}/${s}`)}";`), kitFiles: null, parts: null };
  }
  const ts = loadTypeScript();
  const { roots, extraFiles } = scanRoots(tree, workspace, appNames, context);
  const firstBuild = buildTarget(workspace.projects[appNames[0]])?.options ?? {};
  const unresolved = new Map();
  const walker = createWalker({
    ts,
    read: (path) => tree.read(path)?.toString('utf8') ?? null,
    roots,
    paths: tsPaths(tree, ts, firstBuild.tsConfig),
    onUnresolved: (spec, from, reason) => {
      const key = reason === 'missing' ? packageName(spec) : spec;
      if (!unresolved.has(key)) unresolved.set(key, { reason, from });
    },
  });
  const appFiles = roots.flatMap((root) => codeFilesUnder(tree, root));
  for (const file of appFiles) walker.addAppFile(file);
  for (const [spec, { reason, from }] of unresolved) {
    context.logger.warn(
      reason === 'missing'
        ? `! ${spec} is imported (${from.slice(1)}) but not installed; its styles are left out until it is.`
        : `! ${spec} (imported in ${from.slice(1)}) is not an entry point of its package; left out.`,
    );
  }
  const walked = walker.result();
  const { localFiles } = walked;
  let kitFiles = walked.kitFiles;
  let note = '';
  if (options.fromBuild) {
    const stats = statsFiles(tree, workspace, appNames, options.stats);
    assertFresh(tree, stats, [...appFiles, ...localFiles]);
    // A barrel ships a few bytes of re-export glue and no classes: the walk
    // already knows those files, and neither list needs them.
    const barrels = new Set(walked.barrels);
    const shipped = new Set([...shippedKitFiles(tree, stats)].filter((f) => !barrels.has(f)));
    // The build is the truth; a shipped file the walk missed means the walk has a
    // gap. Keep the file (it ships) and say so, rather than lose its styles.
    const reached = new Set(kitFiles);
    const missed = [...shipped].filter((f) => !reached.has(f));
    if (missed.length) {
      context.logger.warn(
        `! The build ships ${missed.length} kit file(s) the import walk did not reach (${missed.slice(0, 2).map((f) => f.slice(14)).join(', ')}${missed.length > 2 ? ', …' : ''}). ` +
          'They are listed; please report this at https://github.com/styloviz/community/discussions.',
      );
    }
    note = ` (${reached.size - (shipped.size - missed.length)} imported but not shipped, left out)`;
    kitFiles = [...shipped].sort();
  }
  const paths = [...roots, ...[...new Set([...extraFiles, ...localFiles])].sort(), ...kitFiles];
  return { lines: paths.map((p) => `@source "${relativeTo(stylesDir, p)}";`), kitFiles, note, parts: neededParts(tree, stylesDir, roots, [...extraFiles, ...localFiles, ...kitFiles]) };
}

/**
 * The kit stylesheet parts the app needs, or null when the installed core has
 * none (an older core: the whole stylesheet stays). Everything Tailwind will
 * read is searched: every text file under the roots, the app files reached
 * outside them, and the listed kit files.
 */
function neededParts(tree, stylesDir, roots, files) {
  const read = (path) => tree.read(path)?.toString('utf8') ?? null;
  const manifest = readPartsManifest(read, stylesDir);
  if (!manifest) return null;
  function* texts() {
    for (const root of roots) {
      const under = [];
      tree.getDir(root).visit((path) => {
        if (!/\/(?:node_modules|\.angular|\.git|dist)\//.test(path) && !BINARY.test(path)) under.push(path);
      });
      for (const path of under) yield read(path) ?? '';
    }
    for (const path of files) yield read(path) ?? '';
  }
  return chooseParts(manifest, texts());
}

/**
 * The stylesheet with the block in place: `source(none)` on the Tailwind import
 * (or taken off, with --all), the broad kit lines gone, the block where the
 * first of them — or the block itself — stood, else after the kit stylesheet.
 */
function rewrite(css, stylesPath, lines, exact) {
  const rows = css.split('\n');
  let importRow = rows.findIndex((r) => TAILWIND_IMPORT.test(r) && !TAILWIND_IMPORT.exec(r)[3]);
  if (importRow < 0) importRow = rows.findIndex((r) => TAILWIND_IMPORT.test(r));
  if (importRow < 0) throw new SchematicsException(`${stylesPath} has no @import "tailwindcss". Run ng add @styloviz/core first.`);

  const [, head, , , params, tail] = TAILWIND_IMPORT.exec(rows[importRow]);
  let nextParams = params;
  if (exact && !/\bsource\(\s*none\s*\)/.test(params)) {
    if (/\bsource\(/.test(params)) {
      throw new SchematicsException(
        `${stylesPath}: the Tailwind import sets its own source(…). The exact list needs source(none): replace yours with ` +
          'source(none), add an @source line for the folder it named, and run this again.',
      );
    }
    nextParams = `${params.replace(/\s+$/, '')} source(none)`;
  } else if (!exact) {
    nextParams = params.replace(/\s*\bsource\(\s*none\s*\)/, '');
  }
  rows[importRow] = `${head}${nextParams}${tail}`;

  const drop = new Set();
  const start = rows.findIndex((r) => r.includes(START_MARK));
  if (start >= 0) {
    const end = rows.findIndex((r, i) => i > start && r.includes(END_MARK));
    if (end < 0) throw new SchematicsException(`${stylesPath}: the styloviz:sources block has no end marker. Restore "${BLOCK_END}" after its last line.`);
    for (let i = start; i <= end; i++) drop.add(i);
  }
  rows.forEach((r, i) => {
    if (!drop.has(i) && BROAD_KIT_SOURCE.test(r)) drop.add(i);
  });
  // After the kit stylesheet — its single import, or the end of its parts block.
  const partsEnd = rows.findIndex((r) => r.includes(PARTS_END_MARK));
  const kitImport = partsEnd >= 0 ? partsEnd : rows.findIndex((r) => KIT_STYLESHEET.test(r));
  const anchor = drop.size ? Math.min(...drop) : (kitImport >= 0 ? kitImport : importRow) + 1;

  const out = [];
  for (let i = 0; i <= rows.length; i++) {
    if (i === anchor) out.push(BLOCK_START, ...lines, BLOCK_END);
    if (i < rows.length && !drop.has(i)) out.push(rows[i]);
  }
  return out.join('\n');
}

/**
 * The kit stylesheet import: the parts block for `parts` (in place of the
 * single import, or of the block already there), or the single import back
 * when `parts` is null. Returns the stylesheet unchanged when it imports the
 * kit stylesheet some other way (a relative path, a `layer(…)`).
 */
function rewriteParts(css, stylesPath, parts) {
  const rows = css.split('\n');
  const start = rows.findIndex((r) => r.includes(PARTS_START_MARK));
  let from;
  let to;
  if (start >= 0) {
    const end = rows.findIndex((r, i) => i > start && r.includes(PARTS_END_MARK));
    if (end < 0) throw new SchematicsException(`${stylesPath}: the styloviz:parts block has no end marker. Restore "${PARTS_END}" after its last line.`);
    [from, to] = [start, end];
  } else {
    const single = rows.findIndex((r) => KIT_IMPORT.test(r));
    if (single < 0) return css;
    [from, to] = [single, single];
  }
  const replacement = parts
    ? [PARTS_START, ...parts.map((p) => `@import "@styloviz/core/styles/${p.file}";`), PARTS_END]
    : [KIT_IMPORT_LINE];
  return [...rows.slice(0, from), ...replacement, ...rows.slice(to + 1)].join('\n');
}

/** Other `@source` lines that would widen every kit file back to its whole package. */
function wideningLines(css, stylesPath) {
  const stylesDir = posix.dirname(stylesPath);
  const rows = css.split('\n');
  const start = rows.findIndex((r) => r.includes(START_MARK));
  const end = rows.findIndex((r, i) => i > start && r.includes(END_MARK));
  return rows.filter((r, i) => {
    if (start >= 0 && i >= start && i <= end) return false;
    const m = SOURCE_LINE.exec(r);
    return m && contains(normalize(posix.join(stylesDir, m[2])), NODE_MODULES);
  });
}

function blockLines(css) {
  const rows = css.split('\n');
  const start = rows.findIndex((r) => r.includes(START_MARK));
  if (start < 0) return [];
  const end = rows.findIndex((r, i) => i > start && r.includes(END_MARK));
  return rows.slice(start + 1, end < 0 ? rows.length : end);
}

/** @param {{ project?: string, check?: boolean, all?: boolean, fromBuild?: boolean, stats?: string }} options */
function sources(options = {}) {
  return (tree, context) => {
    if (options.all && options.fromBuild) throw new SchematicsException('--all and --from-build ask for opposite lists; pick one.');
    if (options.stats && !options.fromBuild) throw new SchematicsException('--stats names the build stats for --from-build; add --from-build.');
    const workspace = readWorkspace(tree);
    const stale = [];
    for (const [stylesPath, appNames] of stylesheetsToUpdate(tree, workspace, options)) {
      const css = tree.read(stylesPath).toString('utf8');
      const { lines, kitFiles, note = '', parts } = plannedLines(tree, workspace, appNames, stylesPath, options, context);
      const withParts = rewriteParts(css, stylesPath, parts);
      const next = rewrite(withParts, stylesPath, lines, !options.all);
      const name = stylesPath.slice(1);
      for (const line of wideningLines(next, stylesPath)) {
        context.logger.warn(`! ${name}: ${line.trim()} covers node_modules, so Tailwind still reads each kit package whole. Point it at a narrower folder.`);
      }
      // Formatting is not a difference (see `canonical`): a stylesheet only a
      // formatter has touched is left exactly as the formatter left it.
      if (canonical(next) === canonical(css)) {
        context.logger.info(`✔ ${name} is up to date`);
        continue;
      }
      if (options.check) {
        const before = new Set(blockLines(css).map(canonicalRow).filter(Boolean));
        const after = new Set(lines.map(canonicalRow));
        const added = lines.filter((l) => !before.has(canonicalRow(l)));
        const removed = [...before].filter((l) => !after.has(l));
        const detail = [
          canonical(withParts) !== canonical(css) ? 'the kit stylesheet parts change' : '',
          added.length ? `${added.length} to add (${added.slice(0, 3).map((l) => l.replace(/^@source\s+|;$/g, '')).join(', ')}${added.length > 3 ? ', …' : ''})` : '',
          removed.length ? `${removed.length} to drop` : '',
        ].filter(Boolean);
        stale.push(`${name}: ${detail.length ? detail.join(', ') : 'the Tailwind import or the block differs'}`);
        continue;
      }
      tree.overwrite(stylesPath, next);
      if (kitFiles) {
        const packages = new Set(kitFiles.map((f) => f.slice(f.lastIndexOf('/node_modules/') + 14).split('/').slice(0, 2).join('/')));
        context.logger.info(`✔ ${name}: Tailwind now reads ${kitFiles.length} kit file(s) from ${packages.size} package(s), and your own code — not every installed kit package${note}`);
        if (parts) context.logger.info(`  and imports ${parts.length} part(s) of the kit stylesheet: ${parts.map((p) => p.name).join(', ')}`);
      } else {
        context.logger.info(`✔ ${name}: Tailwind reads every installed kit package again`);
      }
    }
    if (stale.length) {
      throw new SchematicsException(
        `The kit's @source list is out of date:\n  ${stale.join('\n  ')}\nRun: ng g @styloviz/core:sources${options.all ? ' --all' : options.fromBuild ? ' --from-build' : ''}`,
      );
    }
    return tree;
  };
}

module.exports = { sources };
