'use strict';
/**
 * The marked block `ng g @styloviz/core:sources` owns in an app's global
 * stylesheet. `ng add` reads it too: once the block is there, the block decides
 * what Tailwind scans, and `ng add` must not put the broad line back.
 */
const BLOCK_START =
  '/* styloviz:sources start — written by `ng g @styloviz/core:sources` from what this app imports. ' +
  'Run it again after importing another kit component; `--check` fails when this list is out of date. ' +
  'Do not edit between the two markers. */';
const BLOCK_END = '/* styloviz:sources end */';

const START_MARK = 'styloviz:sources start';
const END_MARK = 'styloviz:sources end';

/**
 * The second block: the parts of the kit stylesheet the app uses, in place of
 * the single `@import "@styloviz/core/styles/styloviz.css"` (M-1, step A3).
 */
const PARTS_START =
  '/* styloviz:parts start — written by `ng g @styloviz/core:sources`: the parts of the kit stylesheet this app uses, ' +
  'in the order styloviz.css has them. `--all` puts the single styloviz.css import back. Do not edit between the two markers. */';
const PARTS_END = '/* styloviz:parts end */';
const PARTS_START_MARK = 'styloviz:parts start';
const PARTS_END_MARK = 'styloviz:parts end';

/** Whether a stylesheet already carries the @source block. */
function hasSourcesBlock(css) {
  return css.includes(START_MARK);
}

/** Whether a stylesheet imports the kit stylesheet in parts. */
function hasPartsBlock(css) {
  return css.includes(PARTS_START_MARK);
}

module.exports = {
  BLOCK_START,
  BLOCK_END,
  START_MARK,
  END_MARK,
  PARTS_START,
  PARTS_END,
  PARTS_START_MARK,
  PARTS_END_MARK,
  hasSourcesBlock,
  hasPartsBlock,
};
