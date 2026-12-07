export const ANSWER_SELECTOR = typeof READABLE_ANSWER_SELECTOR === 'string'
  ? READABLE_ANSWER_SELECTOR
  : '[data-markdown-text-style="assistant-message"]:not([data-message-author-role="user"] *)';

export class AnswerTracker {
  constructor(document, onAnswer) {
    this.document = document;
    this.onAnswer = onAnswer;
    this.roots = new Set();
    this.observer = null;
  }

  start() {
    if (this.observer) return;
    this.scan();
    const Observer = this.document.defaultView?.MutationObserver;
    if (!Observer || !this.document.body) return;
    this.observer = new Observer((records) => this.handle(records));
    this.observer.observe(this.document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['href'] });
  }

  scan() {
    for (const root of this.document.querySelectorAll(ANSWER_SELECTOR)) {
      if (this.roots.has(root)) continue;
      this.roots.add(root);
      this.onAnswer(root);
    }
  }

  handle(records) {
    let removed = false;
    for (const root of this.roots) {
      if (!root.isConnected) {
        this.roots.delete(root);
        removed = true;
      }
    }
    const dirty = new Set();
    for (const record of records) {
      const element = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (record.type === 'attributes' && !element?.matches('a')) continue;
      const root = element?.closest?.(ANSWER_SELECTOR);
      if (root && root.isConnected) dirty.add(root);
    }
    for (const root of this.document.querySelectorAll(ANSWER_SELECTOR)) {
      if (!this.roots.has(root)) {
        this.roots.add(root);
        dirty.add(root);
      }
    }
    for (const root of dirty) this.onAnswer(root);
    if (removed) this.onAnswer(null);
  }

  stop() {
    this.observer?.disconnect();
    this.observer = null;
    this.roots.clear();
  }
}
