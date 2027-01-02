#!/usr/bin/env python3
"""ろかぽり 都道府県リレー紹介：intro.json のSVGに顔写真を入れて、PNG（2400×1350）にする。
使い方: python3 relay_render.py <出力フォルダ>   （intro_build.py の出力フォルダ）
顔写真は api.fxtwitter.com でXのプロフィール画像のURLを調べて pbs.twimg.com から取る。
だめなら unavatar.io。どちらもだめな人は、名前の1文字目の丸のまま。
出力: <出力>/thumb.png と、最後の行に「RENDERED <バイト数> got=<取れた人数>/<人数> miss=[...]」
"""
import base64, json, os, re, sys, time, urllib.request

out = sys.argv[1]
j = json.load(open(os.path.join(out, 'intro.json'), encoding='utf-8'))
UA = {'User-Agent': 'Mozilla/5.0 (locapoli relay)'}

def get(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.headers.get('Content-Type', '')

def avatar(h):
    try:
        b, _ = get(f'https://api.fxtwitter.com/{h}')
        u = json.loads(b).get('user', {}).get('avatar_url') or ''
        if 'profile_images' in u:
            u = re.sub(r'_(normal|bigger|mini|200x200|x96)\.', '_400x400.', u)
            img, ct = get(u)
            if ct.startswith('image/') and len(img) > 500: return img, ct
    except Exception:
        pass
    try:
        img, ct = get(f'https://unavatar.io/x/{h}?fallback=false')
        if ct.startswith('image/') and len(img) > 500: return img, ct
    except Exception:
        pass
    return None, None

svg = j['svg']
got, miss = 0, []
for m in j['members']:
    img, ct = avatar(m['h'])
    time.sleep(0.5)
    if not img:
        miss.append(m['h']); continue
    du = f'data:{ct.split(";")[0]};base64,' + base64.b64encode(img).decode()
    key = f'<image data-h="{m["h"]}" '
    if key in svg:
        svg = svg.replace(key, key + f'href="{du}" ', 1); got += 1
    else:
        miss.append(m['h'])
# 顔写真が取れなかった人の空の <image> は消す（丸と頭文字が見える）
svg = re.sub(r'<image data-h="[^"]*" (?!href=)[^>]*/>', '', svg)

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 675}, device_scale_factor=2)
    pg.set_content('<html><body style="margin:0">' + svg + '</body></html>')
    pg.wait_for_timeout(500)
    path = os.path.join(out, 'thumb.png')
    pg.screenshot(path=path)
    b.close()
print(f'RENDERED {os.path.getsize(path)} got={got}/{len(j["members"])} miss={json.dumps(miss)}')
