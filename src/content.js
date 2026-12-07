import { AnswerTracker } from './answer-tracker.js';
import { DecorationRenderer } from './decoration-renderer.js';

export function startReadable(document) {
  const renderer = new DecorationRenderer(document);
  const tracker = new AnswerTracker(document, (root) => {
    try {
      if (root) renderer.render(root);
      else renderer.refresh();
    } catch (error) {
      console.error('Readable: 回答の装飾に失敗しました', error);
    }
  });
  const view = document.defaultView;
  function suspend() { tracker.stop(); renderer.stop(); }
  function stop() {
    suspend();
    view?.removeEventListener('pagehide', onPageHide);
    view?.removeEventListener('pageshow', onPageShow);
  }
  function onPageHide(event) {
    if (event.persisted) suspend();
    else stop();
  }
  function onPageShow(event) {
    if (event.persisted) tracker.start();
  }
  view?.addEventListener('pagehide', onPageHide);
  view?.addEventListener('pageshow', onPageShow);
  tracker.start();
  return { stop };
}

if (typeof document !== 'undefined' && document.defaultView === globalThis && document.body) {
  startReadable(document);
}
