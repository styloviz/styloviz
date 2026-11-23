'use strict';
/**
 * `sources --from-build` — the kit files a production build actually ships
 * (live-user test M-1, step A2).
 *
 * The import walk is a safe superset: it keeps a component the app imports but
 * never puts in a template. Angular drops such an import at compile time (it
 * warns NG8113), so the build never ships it — measured on 2.0.2: an unused
 * `SvCheckboxComponent` import is not even among the build's inputs. The build
 * stats (`ng build --stats-json`) are esbuild's metafile; a kit file ships when
 * some output chunk, lazy ones included, holds bytes of it. A file esbuild
 * parsed and then tree-shook to nothing does not ship, so `inputs` alone is
 * the wrong list: 25 parsed against 9 shipped for the `ng add` demo app.
 */
const fs = require('node:fs');
const nodePath = require('node:path');
const { posix } = require('node:path');
const { SchematicsException } = require('@angular-devkit/schematics');
const { buildTarget } = require('../lib/workspace');

const STATS_FILES = ['browser-stats.json', 'server-stats.json', 'stats.json'];
const KIT_FILE = /\/node_modules\/(@styloviz(?:-pro)?\/.+)$/;
/** pnpm's real path for a hoisted package: node_modules/.pnpm/<id>/node_modules/@scope/name/… */
const PNPM_STORE = /\/node_modules\/\.pnpm\/[^/]+\/node_modules\/(@styloviz(?:-pro)?\/.+)$/;
const LOCKFILES = ['/package.json', '/package-lock.json', '/pnpm-lock.yaml', '/yarn.lock', '/bun.lock', '/bun.lockb'];

function toTreePath(path) {
  return posix.join('/', path.replace(/\\/g, '/'));
}

/** The folder a project's build writes to (angular.json `outputPath`, string or `{ base }`). */
function outputBase(workspace, name) {
  const outputPath = buildTarget(workspace.projects[name])?.options?.outputPath;
  const base = typeof outputPath === 'string' ? outputPath : outputPath?.base;
  return toTreePath(base || `dist/${name}`);
}

/** The stats files to read: the one named with --stats, else each app's under its output folder. */
function statsFiles(tree, workspace, appNames, statsOption) {
  if (statsOption) {
    const path = toTreePath(statsOption);
    if (!tree.exists(path)) throw new SchematicsException(`No build stats at ${statsOption}.`);
    return [path];
  }
  const found = [];
  for (const name of appNames) {
    const base = outputBase(workspace, name);
    const files = STATS_FILES.map((f) => `${base}/${f}`).filter((p) => tree.exists(p));
    if (!files.length) {
      throw new SchematicsException(
        `No build stats for "${name}" in ${base.slice(1)}. Build it first with: ng build ${name} --stats-json — then run this again.`,
      );
    }
    // The application builder writes browser- and server-stats; the old browser builder, stats.json alone.
    found.push(...files.filter((p) => !p.endsWith('/stats.json') || files.length === 1));
  }
  return found;
}

/**
 * The kit files that hold bytes in some output of these builds, as workspace
 * paths under node_modules. A pnpm store path is mapped to its hoisted link,
 * which does not change with the installed version.
 */
function shippedKitFiles(tree, statsPaths) {
  const shipped = new Set();
  for (const statsPath of statsPaths) {
    let meta;
    try {
      meta = JSON.parse(tree.read(statsPath).toString('utf8'));
    } catch {
      throw new SchematicsException(`${statsPath.slice(1)} is not build stats (expected the JSON that ng build --stats-json writes).`);
    }
    if (!meta || typeof meta.outputs !== 'object') {
      throw new SchematicsException(`${statsPath.slice(1)} has no "outputs": expected the JSON that ng build --stats-json writes.`);
    }
    for (const output of Object.values(meta.outputs)) {
      for (const [input, info] of Object.entries(output?.inputs ?? {})) {
        if (!(info?.bytesInOutput > 0)) continue;
        const path = toTreePath(input.replace(/^[a-z-]+:/i, '')); // esbuild namespaces, e.g. "angular:…"
        const store = PNPM_STORE.exec(path);
        if (store) {
          const hoisted = `/node_modules/${store[1]}`;
          shipped.add(tree.exists(hoisted) ? hoisted : path);
        } else if (KIT_FILE.test(path)) {
          shipped.add(path);
        }
      }
    }
  }
  return shipped;
}

/** The workspace folder on disk, or null when the tree is not backed by one (tests). */
function workspaceDir(tree) {
  const marker = tree.read('/angular.json')?.toString('utf8');
  for (let dir = process.cwd(); ; dir = nodePath.dirname(dir)) {
    const candidate = nodePath.join(dir, 'angular.json');
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate, 'utf8') === marker ? dir : null;
    if (nodePath.dirname(dir) === dir) return null;
  }
}

/**
 * The first input changed after the build that wrote the stats, or null.
 * `mtime(path)` gives a workspace file's modification time in ms, or null if
 * it has none. Inputs: the app's code and the install (package.json, lockfile).
 */
function newerThanBuild(statsPaths, inputs, mtime) {
  const built = Math.min(...statsPaths.map((p) => mtime(p) ?? Infinity));
  if (!Number.isFinite(built)) return null;
  for (const path of inputs) {
    const changed = mtime(path);
    if (changed !== null && changed > built) return path;
  }
  return null;
}

/** Refuses stats older than the code or the install: their list would leave out what was added since. */
function assertFresh(tree, statsPaths, appFiles) {
  const dir = workspaceDir(tree);
  if (!dir) return;
  const mtime = (path) => {
    try {
      return fs.statSync(nodePath.join(dir, path)).mtimeMs;
    } catch {
      return null;
    }
  };
  const stale = newerThanBuild(statsPaths, [...LOCKFILES, ...appFiles], mtime);
  if (stale) {
    throw new SchematicsException(
      `${stale.slice(1)} changed after the build that wrote ${statsPaths[0].slice(1)}, so its list may miss a component. ` +
        'Build again with --stats-json, then run this again.',
    );
  }
}

module.exports = { statsFiles, shippedKitFiles, assertFresh, newerThanBuild, outputBase };
