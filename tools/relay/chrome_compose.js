(async () => {
  const out = { ok: false, parts: [] };
  history.pushState({}, '', '/compose/post'); dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  let ed0 = null, inp = null;
  for (let k = 0; k < 40 && !(ed0 && inp); k++) { await __sl(300); ed0 = document.querySelector('[role="dialog"] [data-testid="tweetTextarea_0"]'); inp = document.querySelector('[role="dialog"] input[data-testid="fileInput"]'); }
  if (!ed0 || !inp) { out.err = 'no composer'; window.__CO = out; return; }
  if (ed0.innerText.trim()) { out.err = 'composer not empty'; window.__CO = out; return; }
  const dt = new DataTransfer(); dt.items.add(__PNG); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  for (let k = 0; k < 30 && !document.querySelector('[role="dialog"] [data-testid="attachments"] img'); k++) await __sl(300);
  out.media = document.querySelectorAll('[role="dialog"] [data-testid="attachments"] img').length;
  for (let n = 0; n < __IN.posts.length; n++) {
    let ed = n ? null : ed0;
    if (n) {
      document.querySelector('[role="dialog"] [data-testid="addButton"]').click();
      for (let k = 0; k < 20 && !ed; k++) { await __sl(300); ed = document.querySelector(`[role="dialog"] [data-testid="tweetTextarea_${n}"]`); }
      if (!ed) { out.err = 'no editor ' + n; window.__CO = out; return; }
    }
    ed.focus();
    const d2 = new DataTransfer(); d2.setData('text/plain', __IN.posts[n]);
    ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d2, bubbles: true, cancelable: true }));
    await __sl(800);
    out.parts.push(ed.innerText.replace(/\s/g, '').length + '/' + __IN.posts[n].replace(/\s/g, '').length);
  }
  document.body.click();
  const b = document.querySelector('[role="dialog"] [data-testid="tweetButton"]');
  out.button = b ? b.innerText : null; out.disabled = b ? b.getAttribute('aria-disabled') : null;
  out.ok = !!b && out.media === 1 && out.parts.every(x => { const [a, c] = x.split('/'); return a === c; });
  window.__CO = out;
})();
"composing"
