/**
 * What a `role="listbox"` may contain — and what it does contain.
 *
 * ARIA 1.2 gives a listbox exactly two kinds of owned element: `option`, and
 * `group` (which in turn owns options). Anything else the accessibility tree
 * finds between the listbox and its options is announced as part of the list:
 * a `<ul>` makes Chrome expose a `list` between the two, so a screen reader
 * counts the wrong thing; a "No results" `<p>`, a loading line or a keyboard
 * hint inside the listbox is read as if it were a choice, or not at all.
 *
 * jsdom has no accessibility tree, so this walks the DOM the way the tree is
 * built: `aria-hidden` subtrees and `role="presentation" | "none"` elements are
 * skipped, plain `div`/`span` (role `generic`) are transparent, and every other
 * role — explicit, or implicit from the tag — that is not an option or a group
 * is a violation. Text that is not inside an option is a violation too, unless
 * it labels the group it sits in (`aria-labelledby`).
 */

/** The tags whose implicit role the tree exposes. `div` and `span` are generic. */
const IMPLICIT_ROLE: Readonly<Record<string, string>> = {
  ul: 'list',
  ol: 'list',
  li: 'listitem',
  p: 'paragraph',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  h5: 'heading',
  h6: 'heading',
  button: 'button',
  input: 'textbox',
  img: 'img',
  table: 'table',
  nav: 'navigation',
  section: 'region',
  hr: 'separator',
};

/** One element or text run a listbox should not contain. */
export interface ListboxOwnershipViolation {
  /** `role` as the tree would expose it, or `'text'` for a stray text run. */
  readonly role: string;
  /** The offending element's tag (the parent's, for text). */
  readonly tag: string;
  /** Up to 40 characters of its text, to say which one. */
  readonly text: string;
}

function roleOf(el: Element): string | null {
  const explicit = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  if (tag === 'a') return el.hasAttribute('href') ? 'link' : null;
  return IMPLICIT_ROLE[tag] ?? null;
}

function snippet(node: Node): string {
  return (node.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

/**
 * Every element and text run inside `listbox` that is neither an option, a
 * group, nor a group's own label. An empty array is a well-formed listbox.
 */
export function listboxOwnershipViolations(listbox: Element): ListboxOwnershipViolation[] {
  const out: ListboxOwnershipViolation[] = [];

  const walk = (node: Node, labels: ReadonlySet<string>): void => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        if ((child.textContent ?? '').trim()) {
          out.push({ role: 'text', tag: (node as Element).tagName?.toLowerCase() ?? '', text: snippet(child) });
        }
        continue;
      }
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      if (el.id && labels.has(el.id)) continue;
      const role = roleOf(el);
      if (role === 'option') continue;
      if (role === 'group') {
        const ids = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
        walk(el, new Set([...labels, ...ids]));
        continue;
      }
      if (role === null || role === 'presentation' || role === 'none' || role === 'generic') {
        walk(el, labels);
        continue;
      }
      out.push({ role, tag: el.tagName.toLowerCase(), text: snippet(el) });
    }
  };

  walk(listbox, new Set());
  return out;
}
