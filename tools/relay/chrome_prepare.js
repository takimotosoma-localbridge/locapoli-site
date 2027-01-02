window.__ST = { step: "avatars", i: 0, av: {}, miss: [], err: "" };
window.__W2 = window.__W2 || new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], { type: 'text/javascript' })));
window.__wq2 = {}; window.__wid2 = 0;
__W2.onmessage = e => { const f = __wq2[e.data]; delete __wq2[e.data]; f && f(); };
window.__sl = ms => new Promise(r => { const id = ++__wid2; __wq2[id] = r; __W2.postMessage([id, ms]); });
window.__svg = (IN, av) => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const f1 = v => (Math.round(v * 10) / 10).toFixed(1), r = IN.rad, fs = IN.fs;
  let s = IN.base;
  if (IN.far) s += `<text x="440" y="${Math.round(575 - r - IN.lab / 2 - 8)}" font-size="15" font-weight="700" fill="#5B6B80">国政（衆院・参院）の予定候補者</text>`;
  for (const [h, nm, x, y, ax, ay, loc] of IN.P) {
    if (!loc) continue;
    if (Math.hypot(x - ax, y - ay) > r * 0.6) s += `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(x)}" y2="${f1(y)}" stroke="#0B2152" stroke-width="1.5" opacity=".55"/>`;
    s += `<circle cx="${f1(ax)}" cy="${f1(ay)}" r="3.5" fill="#0B2152"/>`;
  }
  for (const [h, nm, x, y] of IN.P) {
    s += `<g transform="translate(${f1(x)},${f1(y)})"><circle r="${r + 3}" fill="#FFFFFF" stroke="#0B2152" stroke-width="2.5"/>`
      + `<circle r="${r}" fill="#1F4C9A"/><text y="${f1(r * 0.35)}" text-anchor="middle" fill="#fff" font-size="${r}" font-weight="700">${esc(nm[0])}</text>`
      + (av[h] ? `<image href="${av[h]}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" clip-path="url(#cc)" preserveAspectRatio="xMidYMid slice"/>` : '')
      + `<text y="${f1(r + 3 + fs * 1.1)}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="#0B0E14" stroke="#FFFBEA" stroke-width="4" paint-order="stroke">${esc(nm)}</text></g>`;
  }
  return s + '</svg>';
};
(async () => {
  const S = window.__ST, IN = window.__IN;
  try {
    for (const [h] of IN.P) {
      S.i++;
      history.pushState({}, '', '/' + h);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      let url = null;
      for (let k = 0; k < 25 && !url; k++) {
        await __sl(400);
        const im = [...document.querySelectorAll('a[href$="/photo"] img')].find(x => x.closest('a').getAttribute('href').toLowerCase() === '/' + h.toLowerCase() + '/photo');
        if (im && /profile_images/.test(im.src)) url = im.src.replace(/_(normal|bigger|mini|200x200|x96)\./, '_400x400.');
        const col = document.querySelector('[data-testid="primaryColumn"]');
        if (col && /このアカウントは存在しません|アカウントは凍結|doesn.t exist|Account suspended|問題が発生しました|Something went wrong/.test(col.innerText)) break;
      }
      if (url) S.av[h] = url; else S.miss.push(h);
      await __sl(1000);
    }
    S.step = "render";
    const du = {};
    for (const h in S.av) {
      try {
        const b = await (await fetch(S.av[h], { mode: 'cors' })).blob();
        du[h] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      } catch (e) { S.miss.push(h); }
    }
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([__svg(IN, du)], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.createElement('canvas'); c.width = 2400; c.height = 1350;
    const g = c.getContext('2d'); g.fillStyle = '#FFFBEA'; g.fillRect(0, 0, 2400, 1350); g.drawImage(img, 0, 0, 2400, 1350);
    const png = await new Promise(r => c.toBlob(r, 'image/png'));
    window.__PNG = new File([png], `locapoli-relay-${IN.day}.png`, { type: 'image/png' });
    S.size = png.size;
    S.step = "done";
  } catch (e) { S.err = String(e && e.message || e); S.step = "error"; }
})();
"started " + __IN.P.length
