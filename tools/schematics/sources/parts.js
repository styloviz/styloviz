'use strict';
/**
 * Which parts of the kit stylesheet an app needs (live-user test M-1, step A3).
 *
 * `@styloviz/core/styles/styloviz.css` is also shipped cut into parts
 * (`styles/parts/*.css`), with `styles/parts/parts.json` naming, for each part,
 * the class, attribute and keyframe names it styles. A part is needed when one
 * of those names — or one of its prefixes — appears in a file Tailwind reads for
 * this app: the app's own files and the kit files the block lists. The import
 * order is the manifest's, which is styloviz.css's, so the cascade is unchanged.
 *
 * Matching is by whole name, the way Tailwind finds a class: `modal-panel` does
 * not match `modal-panel--up`, and neither matches `my-modal-panel`. A prefix
 * (`sv-theme-`) counts only where it does not begin one of the names, so
 * `class="sv-theme-paper"` brings the paper preset and `'sv-theme-' + name`
 * brings every preset.
 */
const { posix } = require('node:path');

/** Files Tailwind does not read as text. */
const BINARY = /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|tiff?|woff2?|ttf|otf|eot|mp[34]|webm|ogg|wav|flac|pdf|zip|gz|tgz|br|wasm)$/i;

/** The installed core's parts manifest and the folder it sits in, or null (a core without parts). */
function readPartsManifest(read, fromDir) {
  for (let dir = fromDir; ; dir = posix.dirname(dir)) {
    if (posix.basename(dir) !== 'node_modules') {
      const coreDir = posix.join(dir, 'node_modules', '@styloviz', 'core');
      if (read(`${coreDir}/package.json`) !== null) {
        const text = read(`${coreDir}/styles/parts/parts.json`);
        if (text === null) return null;
        let manifest;
        try {
          manifest = JSON.parse(text);
        } catch {
          return null;
        }
        return Array.isArray(manifest?.parts) ? manifest : null;
      }
    }
    if (dir === '/') return null;
  }
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The parts to import, in manifest order.
 * @param {{ parts: { name: string, file: string, always: boolean, tokens: string[], prefixes: string[] }[] }} manifest
 * @param {Iterable<string>} texts  the contents of every file Tailwind reads for the app
 */
function chooseParts(manifest, texts) {
  const tokens = [...new Set(manifest.parts.flatMap((p) => p.tokens))];
  const prefixes = [...new Set(manifest.parts.flatMap((p) => p.prefixes ?? []))];
  const found = new Set();
  const byToken = tokens.length ? new RegExp(`(?<![\\w-])(${tokens.map(escape).join('|')})(?![\\w-])`, 'g') : null;
  // A prefix counts when what follows it is not one of the names: `'sv-theme-' + name`
  // or `sv-theme-${name}` — a name built at run time, which could be any of them.
  const byPrefix = prefixes.length ? new RegExp(`(?<![\\w-])(${prefixes.map(escape).join('|')})([\\w-]*)`, 'g') : null;
  const known = new Set(tokens);
  for (const text of texts) {
    if (byToken) for (const m of text.matchAll(byToken)) found.add(m[1]);
    if (byPrefix) for (const m of text.matchAll(byPrefix)) if (!known.has(m[1] + m[2])) found.add(`prefix:${m[1]}`);
    if (found.size === tokens.length + prefixes.length) break;
  }
  return manifest.parts.filter(
    (p) => p.always || p.tokens.some((t) => found.has(t)) || (p.prefixes ?? []).some((x) => found.has(`prefix:${x}`)),
  );
}

module.exports = { readPartsManifest, chooseParts, BINARY };
