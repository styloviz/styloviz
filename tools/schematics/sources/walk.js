'use strict';
/**
 * Which shipped kit files an app's imports reach (live-user test M-1, step A1).
 *
 * Starts from the app's own files, follows each import into the installed kit
 * packages and on through the files those import, and returns every kit file
 * reached. Tailwind is then pointed at exactly those files.
 *
 * Why per file works: a multi-component package ships one fesm2022 file per
 * component, and its barrel only imports and re-exports by name. A barrel is
 * therefore followed NAME BY NAME — `import { SvCheckboxComponent } from
 * '@styloviz/forms'` reaches the checkbox file, not the 20 others. Any other
 * kit file is taken whole, with everything it imports: per file it is a
 * superset, never a guess. Type-only imports reach nothing (types are erased),
 * and a namespace or dynamic import takes the whole entry point.
 */
const { posix } = require('node:path');
const { SchematicsException } = require('@angular-devkit/schematics');

const KIT_SCOPES = ['@styloviz/', '@styloviz-pro/'];
/** Every export of a module. */
const ALL = Symbol('all');
const CODE_FILE = /\.(?:[mc]?ts|tsx|[mc]?js|jsx)$/;
const NOT_APP_CODE = /\.spec\.[mc]?[tj]sx?$|\.d\.[mc]?ts$/;

/**
 * The workspace's own TypeScript compiler — every Angular workspace has one,
 * and parsing with it is what makes the import list exact. Looked up from the
 * workspace first: under pnpm this package does not see the app's devDependencies.
 */
function loadTypeScript() {
  for (const from of [process.cwd(), __dirname]) {
    try {
      return require(require.resolve('typescript', { paths: [from] }));
    } catch {
      // try the next place
    }
  }
  throw new SchematicsException('`sources` needs the workspace\'s TypeScript compiler. Run it from the workspace root, after npm install.');
}

const isKitSpecifier = (spec) => KIT_SCOPES.some((scope) => spec.startsWith(scope));
const isInNodeModules = (path) => path.includes('/node_modules/');
/** `@styloviz/forms/checkbox` → `@styloviz/forms`. */
const packageName = (spec) => spec.split('/').slice(0, 2).join('/');

function modifiers(ts, node) {
  return ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : [];
}

/** Interfaces, type aliases and `declare` statements: erased, so they import and export nothing at runtime. */
function isTypeOnlyStatement(ts, st) {
  return (
    ts.isInterfaceDeclaration(st) ||
    ts.isTypeAliasDeclaration(st) ||
    ts.isEmptyStatement(st) ||
    modifiers(ts, st).some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)
  );
}

function addLocalExports(ts, st, locals) {
  if (ts.isExportAssignment(st)) {
    locals.add('default');
    return;
  }
  const mods = modifiers(ts, st);
  if (!mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
  if (mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
    locals.add('default');
  } else if ((ts.isClassDeclaration(st) || ts.isFunctionDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) {
    locals.add(st.name.text);
  } else if (ts.isVariableStatement(st)) {
    for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) locals.add(d.name.text);
  }
}

/**
 * One module's import and export surface.
 *
 * `pure` is true for a barrel: nothing but imports and re-exports. Only a pure
 * module may be followed by name; anything with code of its own is taken whole.
 */
function parseModule(ts, path, text) {
  const kind = /\.[mc]?jsx?$/.test(path) ? ts.ScriptKind.JS : /\.tsx$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  /** @type {{ spec: string, names: Set<string> | symbol, sideEffect: boolean }[]} */
  const imports = [];
  const bindings = new Map(); // local name → { spec, imported }
  const reexports = new Map(); // exported name → { spec, imported }
  const stars = [];
  const locals = new Set();
  const localExportLists = [];
  let pure = true;

  for (const st of source.statements) {
    if (ts.isImportDeclaration(st)) {
      const spec = st.moduleSpecifier.text;
      const clause = st.importClause;
      if (!clause) {
        imports.push({ spec, names: new Set(), sideEffect: true });
        continue;
      }
      if (clause.isTypeOnly) continue;
      const names = new Set();
      let all = false;
      if (clause.name) {
        names.add('default');
        bindings.set(clause.name.text, { spec, imported: 'default' });
      }
      const named = clause.namedBindings;
      if (named && ts.isNamespaceImport(named)) {
        all = true;
        bindings.set(named.name.text, { spec, imported: ALL });
      } else if (named) {
        for (const el of named.elements) {
          if (el.isTypeOnly) continue;
          const imported = (el.propertyName ?? el.name).text;
          names.add(imported);
          bindings.set(el.name.text, { spec, imported });
        }
      }
      // `import { type A, type B } from 'x'` keeps nothing at runtime.
      if (all || names.size) imports.push({ spec, names: all ? ALL : names, sideEffect: false });
    } else if (ts.isExportDeclaration(st)) {
      if (st.isTypeOnly) continue;
      const spec = st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null;
      const clause = st.exportClause;
      if (!clause) {
        if (spec) stars.push(spec);
      } else if (ts.isNamespaceExport(clause)) {
        reexports.set(clause.name.text, { spec, imported: ALL });
      } else {
        for (const el of clause.elements) {
          if (el.isTypeOnly) continue;
          const local = (el.propertyName ?? el.name).text;
          if (spec) reexports.set(el.name.text, { spec, imported: local });
          else localExportLists.push([local, el.name.text]);
        }
      }
    } else if (!isTypeOnlyStatement(ts, st)) {
      pure = false;
      addLocalExports(ts, st, locals);
    }
  }
  // `import { X } from './x'; export { X };` is a re-export, the shape of every kit barrel.
  for (const [local, exported] of localExportLists) {
    const binding = bindings.get(local);
    if (binding) reexports.set(exported, binding);
    else locals.add(exported);
  }

  const dynamic = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      dynamic.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  return { pure, imports, reexports, stars, locals, dynamic };
}

/** The file a package.json condition object points at. */
function pickTarget(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    for (const v of value) {
      const target = pickTarget(v);
      if (target) return target;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const condition of ['browser', 'module', 'import', 'default']) {
      if (condition in value) {
        const target = pickTarget(value[condition]);
        if (target) return target;
      }
    }
  }
  return null;
}

/** A package's file for `.` or `./sub`, by its `exports` map (patterns included). */
function packageEntry(pkg, subpath) {
  const exportsField = pkg.exports;
  if (exportsField === undefined) {
    if (subpath === '.') return pkg.module ?? pkg.main ?? 'index.js';
    return subpath;
  }
  const map =
    typeof exportsField === 'string' || Array.isArray(exportsField) || !Object.keys(exportsField).some((k) => k.startsWith('.'))
      ? { '.': exportsField }
      : exportsField;
  if (map[subpath] !== undefined) return pickTarget(map[subpath]);
  for (const [key, value] of Object.entries(map)) {
    const star = key.indexOf('*');
    if (star < 0) continue;
    const before = key.slice(0, star);
    const after = key.slice(star + 1);
    if (subpath.length >= before.length + after.length && subpath.startsWith(before) && subpath.endsWith(after)) {
      const target = pickTarget(value);
      return target && target.replace('*', subpath.slice(before.length, subpath.length - after.length));
    }
  }
  return null;
}

/**
 * @param {object} o
 * @param {typeof import('typescript')} o.ts
 * @param {(path: string) => string | null} o.read  file text by workspace path, null if absent
 * @param {string[]} o.roots  folders Tailwind already scans whole (the app's and libraries' source roots)
 * @param {{ base: string, entries: [string, string[]][] }} o.paths  tsconfig path mapping
 * @param {(spec: string, from: string, reason: 'missing' | 'unresolved') => void} o.onUnresolved
 */
function createWalker({ ts, read, roots, paths, onUnresolved }) {
  const parsed = new Map();
  const exportNames = new Map();
  const seen = new Map(); // kit file → Set of names already followed, or ALL
  const kitFiles = new Set();
  const barrels = new Set(); // kit files reached that only import and re-export: no classes to scan
  const localFiles = new Set(); // app code outside the roots, reached by import
  const visitedLocal = new Set();

  const inRoots = (path) => roots.some((r) => r === '/' || path === r || path.startsWith(`${r}/`));
  const exists = (path) => read(path) !== null;

  function parse(file) {
    if (!parsed.has(file)) {
      const text = read(file);
      parsed.set(file, text === null ? null : parseModule(ts, file, text));
    }
    return parsed.get(file);
  }

  /** A kit specifier to its installed file: undefined when the package is not installed, null when it has no such entry. */
  function resolveKit(spec, fromDir) {
    const name = packageName(spec);
    const rest = spec.slice(name.length);
    const subpath = rest ? `.${rest}` : '.';
    for (let dir = fromDir; ; dir = posix.dirname(dir)) {
      if (posix.basename(dir) !== 'node_modules') {
        const pkgDir = posix.join(dir, 'node_modules', name);
        const text = read(`${pkgDir}/package.json`);
        if (text !== null) {
          let pkg;
          try {
            pkg = JSON.parse(text);
          } catch {
            return null;
          }
          const target = packageEntry(pkg, subpath);
          const file = target && posix.join(pkgDir, target);
          return file && exists(file) ? file : null;
        }
      }
      if (dir === '/') return undefined;
    }
  }

  function firstExisting(base, suffixes) {
    for (const suffix of suffixes) {
      const candidate = `${base}${suffix}`;
      if (exists(candidate)) return candidate;
    }
    return null;
  }

  const LOCAL_SUFFIXES = ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js', '/index.mjs'];

  /** An app-side specifier to a workspace file: relative, or through the tsconfig `paths`. */
  function resolveLocal(spec, fromDir) {
    if (spec.startsWith('.') || spec.startsWith('/')) return firstExisting(posix.join(fromDir, spec), LOCAL_SUFFIXES);
    for (const [pattern, targets] of paths.entries) {
      const star = pattern.indexOf('*');
      let captured;
      if (star < 0) {
        if (spec !== pattern) continue;
        captured = '';
      } else {
        const before = pattern.slice(0, star);
        const after = pattern.slice(star + 1);
        if (!(spec.length >= before.length + after.length && spec.startsWith(before) && spec.endsWith(after))) continue;
        captured = spec.slice(before.length, spec.length - after.length);
      }
      for (const target of targets) {
        const found = firstExisting(posix.join(paths.base, target.replace('*', captured)), LOCAL_SUFFIXES);
        if (found) return found;
      }
    }
    return null;
  }

  /** Every name a module exports, `export *` included (for following a star by name). */
  function namesOf(file, stack = new Set()) {
    if (exportNames.has(file)) return exportNames.get(file);
    const names = new Set();
    const mod = parse(file);
    if (!mod || stack.has(file)) return names;
    stack.add(file);
    for (const n of mod.locals) names.add(n);
    for (const n of mod.reexports.keys()) names.add(n);
    for (const spec of mod.stars) {
      const target = resolveFromKit(spec, file);
      if (target) for (const n of namesOf(target, stack)) if (n !== 'default') names.add(n);
    }
    stack.delete(file);
    exportNames.set(file, names);
    return names;
  }

  function resolveFromKit(spec, fromFile) {
    const fromDir = posix.dirname(fromFile);
    if (spec.startsWith('.')) return firstExisting(posix.join(fromDir, spec), ['', '.mjs', '.js']);
    if (isKitSpecifier(spec)) {
      const file = resolveKit(spec, fromDir);
      if (!file) onUnresolved(spec, fromFile, file === undefined ? 'missing' : 'unresolved');
      return file;
    }
    return null; // Angular, third-party: Tailwind never scanned those.
  }

  function follow(spec, names, fromFile) {
    if (isInNodeModules(fromFile)) {
      const file = resolveFromKit(spec, fromFile);
      if (file) visitKit(file, names);
      return;
    }
    const local = resolveLocal(spec, posix.dirname(fromFile));
    if (local) {
      if (isInNodeModules(local)) visitKit(local, names);
      else visitLocal(local);
      return;
    }
    if (isKitSpecifier(spec)) {
      const file = resolveKit(spec, posix.dirname(fromFile));
      if (file) visitKit(file, names);
      else onUnresolved(spec, fromFile, file === undefined ? 'missing' : 'unresolved');
    }
  }

  const single = (name) => (name === ALL ? ALL : new Set([name]));

  function visitKit(file, names) {
    const before = seen.get(file);
    if (before === ALL) return;
    const mod = parse(file);
    if (!mod) return;
    if (!mod.pure) {
      seen.set(file, ALL);
      kitFiles.add(file);
      for (const imp of mod.imports) follow(imp.spec, imp.names, file);
      for (const [, r] of mod.reexports) if (r.spec) follow(r.spec, single(r.imported), file);
      for (const spec of mod.stars) follow(spec, ALL, file);
      for (const spec of mod.dynamic) follow(spec, ALL, file);
      return;
    }
    barrels.add(file);
    const firstVisit = before === undefined;
    let todo;
    if (names === ALL) {
      todo = ALL;
      seen.set(file, ALL);
    } else {
      todo = [...names].filter((n) => !before?.has(n));
      if (!todo.length && !firstVisit) return;
      seen.set(file, new Set([...(before ?? []), ...todo]));
    }
    if (firstVisit) for (const imp of mod.imports) if (imp.sideEffect) follow(imp.spec, imp.names, file);
    if (todo === ALL) {
      for (const [, r] of mod.reexports) follow(r.spec, single(r.imported), file);
      for (const spec of mod.stars) follow(spec, ALL, file);
      return;
    }
    for (const name of todo) {
      const r = mod.reexports.get(name);
      if (r) {
        follow(r.spec, single(r.imported), file);
        continue;
      }
      // Not re-exported by name: whichever `export *` provides it. An unknown
      // name is a type — erased from the shipped file, so it reaches nothing.
      for (const spec of mod.stars) {
        const target = resolveFromKit(spec, file);
        if (target && namesOf(target).has(name)) visitKit(target, new Set([name]));
      }
    }
  }

  function visitLocal(file) {
    if (visitedLocal.has(file)) return;
    visitedLocal.add(file);
    if (!inRoots(file)) localFiles.add(file);
    const mod = parse(file);
    if (!mod) return;
    for (const imp of mod.imports) follow(imp.spec, imp.names, file);
    for (const [, r] of mod.reexports) if (r.spec) follow(r.spec, single(r.imported), file);
    for (const spec of mod.stars) follow(spec, ALL, file);
    for (const spec of mod.dynamic) follow(spec, ALL, file);
  }

  return {
    /** Walk one of the app's own files. */
    addAppFile: visitLocal,
    result: () => ({ kitFiles: [...kitFiles].sort(), barrels: [...barrels].sort(), localFiles: [...localFiles].sort() }),
  };
}

/** The app's code files under a folder: no tests, no declaration files, nothing installed or built. */
function codeFilesUnder(tree, dir) {
  const files = [];
  tree.getDir(dir).visit((path) => {
    if (/\/(?:node_modules|\.angular|\.git|dist)\//.test(path)) return;
    if (CODE_FILE.test(path) && !NOT_APP_CODE.test(path)) files.push(path);
  });
  return files.sort();
}

module.exports = { loadTypeScript, createWalker, codeFilesUnder, parseModule, packageEntry, packageName, ALL };
