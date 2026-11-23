/**
 * WCAG 2.5.3 Label in Name — the words a control shows are in the name it has.
 *
 * Someone using voice control says what they see: "click Ada Lovelace", "click
 * Clear all". That works only if the accessible name contains the visible
 * text; an `aria-label` that says something else ("Edit display name", "Remove
 * all files") replaces the visible words, and the command matches nothing.
 *
 * This is axe-core's `label-content-name-mismatch`, rebuilt for jsdom, which
 * has no layout and no accessibility tree:
 *
 * - only elements named by `aria-label` / `aria-labelledby` are checked — a
 *   name taken from content contains its content by construction;
 * - only widget roles that take their name from content (button, link, tab,
 *   option, …), explicit or implicit from the tag;
 * - the visible text skips `aria-hidden` subtrees, `hidden` elements, the
 *   `.sr-only` class (visually hidden, so not visible text) and icons, and a
 *   `role="img"` with an `aria-label` counts as that label (initials, flags);
 * - both strings are compared the way axe compares them: lower-cased, with
 *   everything that is not a letter or a digit removed, and the visible text
 *   must be CONTAINED in the name. Text that is not human-interpretable — no
 *   letter or digit, or the single icon-ligature letters `x` and `i` — is out
 *   of scope, as it is in axe.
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
  if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden')) return '';
  if (el.classList.contains('sr-only') || isIcon(el)) return '';
  // A labelled image inside the control contributes its label, as in axe:
  // initials drawn as `role="img" aria-label="James Okafor"` read as the name.
  if (el.getAttribute('role') === 'img' && el.hasAttribute('aria-label')) return el.getAttribute('aria-label') ?? '';
  return Array.from(el.childNodes, visibleText).join(' ');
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

/** axe's `curateString`: lower case, letters and digits only. */
function curate(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

function interpretable(curated: string): boolean {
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
    const shown = curate(visible);
    const named = curate(name);
    if (!interpretable(shown) || !interpretable(named)) continue;
    if (!named.includes(shown)) out.push({ role, visible, name });
  }
  return out;
}
