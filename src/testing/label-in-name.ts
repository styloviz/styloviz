/**
 * WCAG 2.5.3 Label in Name — the words a control shows are in the name it has.
 *
 * Someone using voice control says what they see: "click Ada Lovelace", "click
 * Clear all". That works only if the accessible name contains the visible
 * text; an `aria-label` that says something else ("Edit display name", "Remove
 * all files") replaces the visible words, and the command matches nothing.
 *
 * This is axe-core's `label-content-name-mismatch` as axe 4.14 runs it,
 * rebuilt for jsdom, which has no layout and no accessibility tree:
 *
 * - only elements named by `aria-label` / `aria-labelledby` are checked — a
 *   name taken from content contains its content by construction;
 * - only widget roles that take their name from content (button, link, tab,
 *   option, …), explicit or implicit from the tag;
 * - the visible text is what is ON SCREEN: it skips `hidden` elements, the
 *   `.sr-only` class (visually hidden) and icons, but NOT `aria-hidden` text —
 *   hiding a word from the name does not hide it from the eye, and a voice
 *   user still says it. Nor does a `role="img"` label replace the letters it
 *   draws: initials "JO" are the visible text "JO", whatever the image is
 *   called;
 * - the text of neighbouring elements is joined WITH NOTHING BETWEEN, as axe
 *   joins it (only `<br>` is a space). Angular drops the whitespace between
 *   elements, so `<span>Retro</span><span>09:00</span>` is the visible word
 *   "Retro09" — which no name contains. A chip that shows two pieces of text
 *   needs a real space between them (live-user test m-76: this helper put
 *   one in, and passed what axe 4.14 failed on every scheduler chip);
 * - both strings are compared the way axe 4.14 compares them: as WORDS —
 *   lower-cased, parentheticals dropped, everything that is not a letter or a
 *   digit a word break — and the visible words must appear in the name as a
 *   run, in order. "Align" is not in "Text alignment", and "on" is not in
 *   "Personal data", though both are as letters (live-user test m-64: this
 *   helper compared letters, as axe 4.12 did, and passed both).
 * - a switch, checkbox, radio or checkable menu item may show its value
 *   ("on", "off") beside a name that is its label; axe reports that for
 *   review, not as a failure, and so does this helper.
 * - Text that is not human-interpretable — no letter or digit, or the single
 *   icon-ligature letters `x` and `i` — is out of scope, as it is in axe.
 */

/** The widget roles whose name can come from their content (ARIA 1.2). */
const NAME_FROM_CONTENT = new Set([
  'button',
  'checkbox',
  'gridcell',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'switch',
  'tab',
  'treeitem',
]);

/** Roles whose visible text may be their value, not their name (axe's `valueTextRoles`). */
const VALUE_TEXT = new Set(['switch', 'checkbox', 'radio', 'menuitemcheckbox', 'menuitemradio']);

/** One control whose accessible name does not contain its visible text. */
export interface LabelInNameViolation {
  /** The control's role, explicit or implicit. */
  readonly role: string;
  /** The visible text, whitespace collapsed. */
  readonly visible: string;
  /** The accessible name from `aria-label` / `aria-labelledby`. */
  readonly name: string;
}

function roleOf(el: Element): string | null {
  const explicit = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  if (tag === 'button' || tag === 'summary') return 'button';
  if (tag === 'a' && el.hasAttribute('href')) return 'link';
  return null;
}

function isIcon(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  return tag === 'svg' || tag.startsWith('sv-icon');
}

/** The text a sighted user sees inside `node`. */
function visibleText(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? '';
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  if (el.hasAttribute('hidden')) return '';
  if (el.classList.contains('sr-only') || isIcon(el)) return '';
  if (el.tagName.toLowerCase() === 'br') return ' ';
  return Array.from(el.childNodes, visibleText).join('');
}

/** The name `aria-labelledby` or `aria-label` gives `el` — `null` when neither does. */
function authoredName(el: Element): string | null {
  const ids = el.getAttribute('aria-labelledby')?.trim();
  if (ids) {
    const doc = el.ownerDocument;
    return ids
      .split(/\s+/)
      .map((id) => {
        const ref = doc.getElementById(id);
        return ref ? (ref.getAttribute('aria-label') ?? ref.textContent ?? '') : '';
      })
      .join(' ');
  }
  return el.getAttribute('aria-label');
}

/** axe's `curateTokens`: the words, lower-cased, parentheticals dropped, anything else a break. */
function words(text: string): string[] {
  let t = text.normalize('NFKD').toLowerCase();
  for (let prev = ''; prev !== t; ) [prev, t] = [t, t.replace(/\([^()]*\)/g, '')];
  t = t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!t) return [];
  return Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(t), (s) => s.segment.trim()).filter(Boolean);
}

/** axe's `isContiguousSubsequence`: `needle` appears in `haystack` as a run, in order. */
function containsRun(haystack: readonly string[], needle: readonly string[]): boolean {
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((word, j) => word === haystack[i + j])) return true;
  }
  return false;
}

/** axe's `isHumanInterpretable`: some letter or digit, and not a lone icon-ligature letter. */
function interpretable(text: string): boolean {
  const curated = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return curated.length > 0 && curated !== 'x' && curated !== 'i';
}

/**
 * Every control inside `root` (or `root` itself) whose accessible name does not
 * contain its visible text. An empty array means voice control can reach all
 * of them by what they show.
 */
export function labelInNameViolations(root: Element): LabelInNameViolation[] {
  const out: LabelInNameViolation[] = [];
  const candidates = [root, ...Array.from(root.querySelectorAll('[aria-label], [aria-labelledby]'))];
  for (const el of candidates) {
    const role = roleOf(el);
    if (!role || !NAME_FROM_CONTENT.has(role)) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const name = authoredName(el);
    if (name === null) continue;
    const visible = visibleText(el).replace(/\s+/g, ' ').trim();
    if (!interpretable(visible) || !interpretable(name)) continue;
    const shown = words(visible);
    if (!shown.length || containsRun(words(name), shown)) continue;
    if (VALUE_TEXT.has(role)) continue;
    out.push({ role, visible, name });
  }
  return out;
}
