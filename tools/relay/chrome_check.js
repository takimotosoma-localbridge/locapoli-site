window.__W2 = window.__W2 || new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], { type: 'text/javascript' })));
window.__wq2 = window.__wq2 || {}; window.__wid2 = window.__wid2 || 0;
__W2.onmessage = e => { const f = __wq2[e.data]; delete __wq2[e.data]; f && f(); };
window.__sl = ms => new Promise(r => { const id = ++__wid2; __wq2[id] = r; __W2.postMessage([id, ms]); });
window.__CK = null;
(async () => {
  const out = { day: window.__DAY, url: null, me: null };
  for (let k = 0; k < 40; k++) { await __sl(300); if (!document.querySelector('[role="dialog"] [data-testid="tweetTextarea_0"]')) break; }
  out.dialogOpen = !!document.querySelector('[role="dialog"] [data-testid="tweetTextarea_0"]');
  const sw = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
  out.me = sw ? (sw.innerText.match(/@\w+/) || [null])[0] : null;
  history.pushState({}, '', '/soma_takimoto'); dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  const key = `都道府県リレー紹介 #${window.__DAY}】`;
  for (let k = 0; k < 24 && !out.url; k++) {
    await __sl(500);
    for (const a of document.querySelectorAll('[data-testid="primaryColumn"] article')) {
      if (!a.innerText.includes(key)) continue;
      const l = [...a.querySelectorAll('a[href*="/status/"]')].map(x => x.getAttribute('href')).find(h => /^\/soma_takimoto\/status\/\d+$/i.test(h));
      if (l) { out.url = 'https://x.com' + l; break; }
    }
    if (k >= 8 && document.querySelectorAll('[data-testid="primaryColumn"] article').length >= 5 && !out.url) { window.scrollBy(0, 1500); }
  }
  out.articles = document.querySelectorAll('[data-testid="primaryColumn"] article').length;
  window.__CK = out;
})();
"checking #" + window.__DAY
