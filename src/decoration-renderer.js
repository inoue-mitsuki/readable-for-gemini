import { classifyNumbers, classifyKeywords } from './token-classifier.js';

const NUMBER_CATEGORIES = ['number', 'positive', 'negative', 'percent', 'money'];
const KEYWORD_CATEGORIES = ['positive-keyword', 'negative-keyword', 'attention-keyword'];
const CATEGORIES = ['strong', 'heading-1', 'heading-2', 'heading-3', ...KEYWORD_CATEGORIES, ...NUMBER_CATEGORIES, 'link'];
const INTERACTIVE_ROLES = ['button', 'link', 'checkbox', 'radio', 'switch', 'textbox', 'combobox', 'searchbox', 'slider', 'spinbutton', 'scrollbar', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'tab', 'treeitem', 'gridcell', 'grid', 'listbox', 'menu', 'menubar', 'radiogroup', 'tablist', 'tree', 'treegrid'];
const EXCLUDED = `button, input, textarea, select, code, pre, kbd, samp, script, style, .katex, .MathJax, [role="math"], math, [contenteditable="true"], ${INTERACTIVE_ROLES.map((role) => `[role~="${role}"]`).join(', ')}`;
const TOKEN_EXCLUDED = `a, ${EXCLUDED}`;
const BLOCKS = 'p, div, h1, h2, h3, h4, h5, h6, li, ul, ol, blockquote, table, thead, tbody, tr, th, td, section, article, br, hr';

function collectKeywordRuns(root) {
  // ルート自身・祖先の操作領域も、子要素と同じ分類境界にする。
  if (root.closest(TOKEN_EXCLUDED)) return [];
  const runs = [];
  let nodes = [];
  function flush() {
    if (nodes.length) runs.push(nodes);
    nodes = [];
  }
  function visit(element) {
    for (const child of element.childNodes) {
      if (child.nodeType === 3) {
        if (child.data.length) nodes.push(child);
      } else if (child.nodeType === 1) {
        if (child.matches(TOKEN_EXCLUDED)) {
          flush();
          continue;
        }
        const boundary = child.matches(BLOCKS);
        if (boundary) flush();
        visit(child);
        if (boundary) flush();
      }
    }
  }
  visit(root);
  flush();
  return runs;
}

function addTokenRanges(document, root, ranges) {
  for (const nodes of collectKeywordRuns(root)) {
    const positions = [];
    let text = '';
    for (const node of nodes) {
      positions.push({ node, start: text.length, end: text.length + node.data.length });
      text += node.data;
    }
    for (const match of [...classifyNumbers(text), ...classifyKeywords(text)]) {
      const first = positions.find((position) => position.end > match.start);
      const last = positions.find((position) => position.end >= match.end);
      if (!first || !last) continue;
      // 見出し内の数値は階層色を保ち、語句の群別色は維持する。
      if (NUMBER_CATEGORIES.includes(match.category) && first.node.parentElement.closest('h1, h2, h3')) continue;
      const range = document.createRange();
      range.setStart(first.node, match.start - first.start);
      range.setEnd(last.node, match.end - last.start);
      ranges.get(match.category).push(range);
    }
  }
}

export class DecorationRenderer {
  constructor(document) {
    this.document = document;
    this.rangesByRoot = new Map();
  }

  render(root) {
    if (!root?.isConnected || !this.document.defaultView?.CSS?.highlights || !this.document.defaultView.Highlight) return;
    const ranges = new Map(CATEGORIES.map((category) => [category, []]));
    const walker = this.document.createTreeWalker(root, this.document.defaultView.NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.parentElement || node.parentElement.closest(EXCLUDED)) continue;
      const link = node.parentElement.closest('a[href]');
      if (link && root.contains(link)) {
        const range = this.document.createRange();
        range.selectNodeContents(node);
        ranges.get('link').push(range);
      } else if (node.parentElement.closest('a')) continue;
      const heading = node.parentElement.closest('h1, h2, h3');
      if (!link && heading && root.contains(heading)) {
        const range = this.document.createRange();
        range.selectNodeContents(node);
        ranges.get(`heading-${heading.tagName.slice(1).toLowerCase()}`).push(range);
      }
      const strong = node.parentElement.closest('strong, b');
      if (strong && root.contains(strong)) {
        const range = this.document.createRange();
        range.selectNodeContents(node);
        ranges.get('strong').push(range);
      }
    }
    addTokenRanges(this.document, root, ranges);
    this.rangesByRoot.set(root, ranges);
    this.refresh();
  }

  refresh() {
    const registry = this.document.defaultView.CSS.highlights;
    const Highlight = this.document.defaultView.Highlight;
    for (const [root] of this.rangesByRoot) {
      if (!root.isConnected) this.rangesByRoot.delete(root);
    }
    for (const category of CATEGORIES) {
      const highlight = new Highlight();
      highlight.priority = category === 'link' ? 4 : category === 'strong' ? 0 : category.startsWith('heading-') ? 1 : KEYWORD_CATEGORIES.includes(category) ? 2 : 3;
      for (const ranges of this.rangesByRoot.values()) {
        for (const range of ranges.get(category)) highlight.add(range);
      }
      registry.set(`chatgpt-readable-${category}`, highlight);
    }
  }

  stop() {
    const registry = this.document.defaultView?.CSS?.highlights;
    if (registry) for (const category of CATEGORIES) registry.delete(`chatgpt-readable-${category}`);
    this.rangesByRoot.clear();
  }
}
