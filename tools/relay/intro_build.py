#!/usr/bin/env python3
"""ろかぽり 都道府県リレー紹介：その日の都道府県の地図サムネイル(SVG)とポスト文を作る。
使い方: python3 intro_build.py <回数 1〜57> <出力フォルダ>
  #1 沖縄から北へ1回1枠（北海道まで57回）。人数の多い都府県は K の回数に分ける。
  何回目まで投稿したかは、同じフォルダの state.json（next）で管理する。
必要なファイル(同じフォルダ): data.js add.js geo.js japan.topojson
出力: <出力>/intro.json  {pref, day, members:[{h,name,area}], svg, posts:[...]}
"""
import json, math, re, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
K = {12: 5, 13: 3, 22: 2, 10: 2, 11: 2, 26: 2}  # 東京5日・神奈川3日・愛知/埼玉/千葉/大阪2日
PLAN = [(p, c, K.get(p, 1)) for p in range(46, -1, -1) for c in range(K.get(p, 1))]
day = int(sys.argv[1]); out = sys.argv[2]
if not 1 <= day <= len(PLAN):
    print(f'OUTSIDE day={day} plan={len(PLAN)}'); sys.exit(3)
p_idx, chunk, nchunk = PLAN[day - 1]
W, H = 1200, 675

def rd(name): return open(os.path.join(HERE, name), encoding='utf-8').read()

# ---- データ（add.js の適用は add.js 本体と同じやり方） ----
t = rd('data.js'); D = json.loads(t[t.index('{'):t.rindex('}') + 1])
a = rd('add.js'); A = json.loads(re.search(r'window\.LP_ADD=(\{.*?\});\n', a, re.S).group(1))
seen = {r[3] for r in D['R']} | {x[3] for x in D['X']}
R = [r for r in A.get('R', []) if r[3] not in seen] + D['R']
F = A.get('F', {})
for r in R:
    if r[4] in F: r[4] = F[r[4]][0]
PREF = D['P'][p_idx]
mem, hs = [], set()
for r in R:
    if r[0] != p_idx or not r[4] or r[4] in hs: continue
    hs.add(r[4]); mem.append(r)

# ---- 市区町村の位置（geo.js の LP_GEO.locate と同じ考え方の簡易版） ----
g = rd('geo.js')
C = json.loads(g[g.index('window.LP_GEO_C=') + 16:g.index('];', g.index('window.LP_GEO_C=')) + 1])
N = lambda s: re.sub(r'[\s　]', '', re.sub(r'[ヶｹヵ]', 'ケ', str(s or ''))).replace('（', '(').replace('）', ')')
byname = {(c[0], N(c[1])): i for i, c in enumerate(C)}
def find_in(p, text):
    tt = N(text); m = []
    for i, c in enumerate(C):
        if c[0] != p: continue
        k = tt.find(N(c[1]))
        if k >= 0: m.append((k, len(N(c[1])), i))
    m.sort(key=lambda x: (x[0], -x[1])); res = []; end = -1
    for k, l, i in m:
        if k < end: continue
        res.append(i); end = k + l
    return res
def locate(r):
    p = r[0]
    for g0, a0 in ((r[6], r[7]), (r[8], r[9])):
        if not g0: continue
        gg, aa = N(g0), N(a0)
        if re.search(r'(都|道|府|県)議会$', gg):
            pts = find_in(p, aa)
            if pts: return pts
            continue
        city = re.sub(r'会$', '', re.sub(r'議会$', '', gg))
        i = byname.get((p, city))
        if i is not None:
            if len(C[i]) > 5 and C[i][5] == 1:
                w = aa[len(city):] if aa.startswith(city) else aa
                wi = byname.get((p, city + w)) if w else None
                if wi is not None: return [wi]
            return [i]
        pts = find_in(p, aa + ' ' + gg)
        if pts: return pts
    return []
def area_label(r):
    if r[8] in ('衆議院', '参議院'): return ('衆院 ' if r[8] == '衆議院' else '参院 ') + (r[9] or '')
    if r[8]: return (r[9] or r[8]).replace('議会', '')
    return (r[7] or r[6]).replace('議会', '')

# ---- 地図（topojson を展開） ----
tj = json.loads(rd('japan.topojson'))
sx, sy = tj['transform']['scale']; tx, ty = tj['transform']['translate']
arcs = []
for arc in tj['arcs']:
    x = y = 0; pts = []
    for dx, dy in arc:
        x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
    arcs.append(pts)
def ring(ids):
    pts = []
    for k in ids:
        seg = arcs[k] if k >= 0 else arcs[~k][::-1]
        pts += seg[1:] if pts else seg
    return pts
geom = next(gm for gm in tj['objects']['japan']['geometries'] if gm['properties']['nam_ja'] == PREF)
polys = geom['arcs'] if geom['type'] == 'MultiPolygon' else [geom['arcs']]
rings = [[ring(rr) for rr in poly] for poly in polys]
def parea(rg):
    s = 0
    for i in range(len(rg)):
        x1, y1 = rg[i]; x2, y2 = rg[(i + 1) % len(rg)]; s += x1 * y2 - x2 * y1
    return abs(s) / 2
def inside(pt, rg):
    x, y = pt; c = False
    for i in range(len(rg)):
        x1, y1 = rg[i]; x2, y2 = rg[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c

everyone = []
for r in mem:
    pts = locate(r)
    ll = (sum(C[i][3] for i in pts) / len(pts), sum(C[i][2] for i in pts) / len(pts)) if pts else None
    code = min(C[i][4] for i in pts) if pts else 10 ** 9
    everyone.append({'h': r[4], 'name': r[1], 'area': area_label(r), 'll': ll, 'code': code})
# 分ける日は、市区町村コード順（国政の候補は最後）に並べて均等に切る
everyone.sort(key=lambda m: (m['code'], m['h'].lower()))
TOTAL = len(everyone); size = math.ceil(TOTAL / nchunk) if TOTAL else 0
people = everyone[chunk * size:(chunk + 1) * size]
big = max(parea(p[0]) for p in rings)
cen = lambda rg: (sum(x for x, _ in rg) / len(rg), sum(y for _, y in rg) / len(rg))
L = max(rings, key=lambda p: parea(p[0])); cL = cen(L[0])
kk = math.cos(math.radians(cL[1]))
dist = lambda a, b: math.hypot((a[0] - b[0]) * kk, a[1] - b[1])
dL = math.hypot((max(x for x, _ in L[0]) - min(x for x, _ in L[0])) * kk, max(y for _, y in L[0]) - min(y for _, y in L[0]))
has = lambda p: any(m['ll'] and inside(m['ll'], p[0]) for m in everyone)
near = lambda p: dist(cen(p[0]), cL) <= max(dL, 0.6)
main = [p for p in rings if near(p) and (p is L or parea(p[0]) >= big * 0.08 or has(p))]
# 遠く離れた島で、載っている人がいるところは、左下の小さな枠（インセット）に描く
groups = []
for p in [p for p in rings if not near(p) and has(p)]:
    for gp in groups:
        if dist(cen(p[0]), cen(gp[0][0])) < 0.8: gp.append(p); break
    else: groups.append([p])
groups = groups[:2]
for gp in groups:
    gb = max(parea(q[0]) for q in gp); c0 = cen(gp[0][0])
    for p in rings:
        if any(p is q for q in main) or any(p is q for g_ in groups for q in g_): continue
        if dist(cen(p[0]), c0) < 0.5 and parea(p[0]) >= gb * 0.2: gp.append(p)
def where(m):
    if not m['ll']: return None
    for gi, gp in enumerate(groups):
        if any(inside(m['ll'], p[0]) for p in gp): return gi
    if any(inside(m['ll'], p[0]) for p in main) or not groups: return -1
    best = min([(-1, dist(m['ll'], cL))] + [(gi, dist(m['ll'], cen(gp[0][0]))) for gi, gp in enumerate(groups)], key=lambda t: t[1])
    return best[0]
for m in everyone: m['g'] = where(m)
def mkproj(polys, pts, X0, Y0, X1, Y1):
    allp = [pt for p in polys for pt in p[0]] + pts
    lo0, lo1 = min(x for x, _ in allp), max(x for x, _ in allp)
    la0, la1 = min(y for _, y in allp), max(y for _, y in allp)
    k = math.cos(math.radians((la0 + la1) / 2))
    sc = min((X1 - X0) / ((lo1 - lo0) * k or 1e-9), (Y1 - Y0) / ((la1 - la0) or 1e-9))
    ox = X0 + ((X1 - X0) - (lo1 - lo0) * k * sc) / 2
    oy = Y0 + ((Y1 - Y0) - (la1 - la0) * sc) / 2
    return lambda lo, la: (ox + (lo - lo0) * k * sc, oy + (la1 - la) * sc)
# 地図を置く枠（左に見出し、右に地図）
nfar = sum(1 for m in people if not m['ll'])
MX0, MY0, MX1, MY1 = 430, 40, 1170, (635 if not nfar else 520)
IW, IH = 250, 190
MAINX0 = MX0 + (IW + 30 if groups else 0)
proj = mkproj(main, [m['ll'] for m in everyone if m['g'] == -1], MAINX0, MY0, MX1, MY1)
insets = []
for gi, gp in enumerate(groups):
    X0 = MX0; Y0 = MY1 - IH - gi * (IH + 12)
    insets.append((X0, Y0, mkproj(gp, [m['ll'] for m in everyone if m['g'] == gi], X0 + 14, Y0 + 14, X0 + IW - 14, Y0 + IH - 14), gp))
def place(m):
    if m['g'] is None: return None
    return proj(*m['ll']) if m['g'] == -1 else insets[m['g']][2](*m['ll'])
def pathd(polys, pj):
    out = []
    for poly in polys:
        d = ''
        for rg in poly:
            step = max(1, len(rg) // 220)
            q = [pj(*pt) for pt in rg[::step]]
            d += 'M' + 'L'.join(f'{x:.0f},{y:.0f}' for x, y in q) + 'Z'
        out.append(d)
    return out
paths = pathd(main, proj)
inset_svg = []
for X0, Y0, pj, gp in insets:
    inset_svg.append(f'<rect x="{X0}" y="{Y0}" width="{IW}" height="{IH}" rx="10" fill="#FFFFFF" stroke="#B07A00" stroke-width="1.5" stroke-dasharray="5 4"/>')
    inset_svg += [f'<path d="{d}" fill="#FFF0A8" stroke="#B07A00" stroke-width="2" stroke-linejoin="round"/>' for d in pathd(gp, pj)]

# ---- 顔写真の配置（本来の位置に引かれつつ、重ならないよう押し合う） ----
n = len(people)
rad = 56 if n <= 4 else 46 if n <= 8 else 36 if n <= 14 else 28 if n <= 24 else 22 if n <= 40 else 17
fs = max(11, round(rad * 0.42))
lab = fs * 1.35 + 4
far = [m for m in people if not m['ll']]
for i, m in enumerate(far):  # 国政の候補：地図の下に横一列
    m['ax'] = 430 + (i + 0.5) * (740 / len(far)); m['ay'] = 590 - (lab / 2)
for i, m in enumerate(people):
    if m['ll']: m['ax'], m['ay'] = place(m)
    m['x'], m['y'] = m['ax'] + (i % 3 - 1) * 0.5, m['ay'] + (i % 2) * 0.5
boxw = lambda m: max(rad * 2, len(m['name']) * fs * 1.0 + 8)
for it in range(600):
    for i in range(n):
        A_ = people[i]
        A_['x'] += (A_['ax'] - A_['x']) * 0.02; A_['y'] += (A_['ay'] - A_['y']) * 0.02
        for j in range(i + 1, n):
            B = people[j]
            dx, dy = B['x'] - A_['x'], B['y'] - A_['y']
            need_x = (boxw(A_) + boxw(B)) / 2 + 6
            need_y = rad * 2 + lab + 6
            ox_, oy_ = need_x - abs(dx), need_y - abs(dy)
            if ox_ > 0 and oy_ > 0:
                if ox_ / need_x < oy_ / need_y:
                    s = (1 if dx >= 0 else -1) * ox_ / 2; A_['x'] -= s; B['x'] += s
                else:
                    s = (1 if dy >= 0 else -1) * oy_ / 2; A_['y'] -= s; B['y'] += s
    for m in people:
        hw = boxw(m) / 2
        m['x'] = min(max(m['x'], (415 if m.get('g', -1) != -1 or not groups else MAINX0 - 10) + hw), W - 12 - hw)
        m['y'] = min(max(m['y'], 14 + rad), (H - 14 - rad - lab) if (not m['ll'] or not nfar) else (MY1 - rad / 2))
        if not m['ll']: m['y'] = m['ay']

esc = lambda s: str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;background:#FFFBEA;font-family:\'Hiragino Sans\',\'Hiragino Kaku Gothic ProN\',\'Noto Sans CJK JP\',\'Noto Sans JP\',\'Yu Gothic\',sans-serif">',
       '<defs><linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B2152"/><stop offset="1" stop-color="#1F4C9A"/></linearGradient>',
       f'<clipPath id="cc"><circle cx="0" cy="0" r="{rad}"/></clipPath></defs>',
       f'<rect width="{W}" height="{H}" fill="#FFFBEA"/>']
for d in paths:
    svg.append(f'<path d="{d}" fill="#FFF0A8" stroke="#B07A00" stroke-width="2" stroke-linejoin="round"/>')
svg += inset_svg
# 左の見出し
svg += ['<rect x="0" y="0" width="400" height="675" fill="url(#gd)"/>',
        '<rect x="0" y="0" width="400" height="8" fill="#FFC800"/>',
        f'<text x="40" y="92" fill="#FFC800" font-size="{26 if nchunk == 1 else 22}" font-weight="700">都道府県リレー紹介 #{day}{f"（{chunk + 1}/{nchunk}）" if nchunk > 1 else ""}</text>',
        f'<text x="40" y="{190 if len(PREF) <= 3 else 185}" fill="#FFFFFF" font-size="{88 if len(PREF) <= 3 else 72}" font-weight="800">{esc(PREF)}</text>',
        '<text x="40" y="262" fill="#FFFFFF" font-size="24" font-weight="700">国民民主党の</text>',
        '<text x="40" y="298" fill="#FFFFFF" font-size="24" font-weight="700">地方議員・予定候補者</text>',
        f'<text x="40" y="392" fill="#FFC800" font-size="80" font-weight="800">{n}<tspan font-size="30" fill="#FFFFFF" dx="8">人</tspan>' + (f'<tspan font-size="22" fill="#DCE6F5" dx="12">（全{TOTAL}人）</tspan>' if nchunk > 1 else '') + '</text>',
        '<text x="40" y="470" fill="#DCE6F5" font-size="17">地図の写真は、各自のXアカウント。</text>',
        '<text x="40" y="498" fill="#DCE6F5" font-size="17">ぜひフォローして応援を！</text>',
        '<text x="40" y="612" fill="#FFFFFF" font-size="30" font-weight="800">ろかぽり</text>',
        '<text x="40" y="640" fill="#DCE6F5" font-size="14">国民民主党の議員・候補者をつなぐ広報サイト</text>']
base = ''.join(svg)
if far:
    svg.append(f'<text x="440" y="{575 - rad - lab / 2 - 8:.0f}" font-size="15" font-weight="700" fill="#5B6B80">国政（衆院・参院）の予定候補者</text>')
for m in people:
    if not m['ll']: continue
    if math.hypot(m['x'] - m['ax'], m['y'] - m['ay']) > rad * 0.6:
        svg.append(f'<line x1="{m["ax"]:.1f}" y1="{m["ay"]:.1f}" x2="{m["x"]:.1f}" y2="{m["y"]:.1f}" stroke="#0B2152" stroke-width="1.5" opacity=".55"/>')
    svg.append(f'<circle cx="{m["ax"]:.1f}" cy="{m["ay"]:.1f}" r="3.5" fill="#0B2152"/>')
for m in people:
    x, y = m['x'], m['y']
    ini = esc(m['name'][0])
    svg.append(f'<g transform="translate({x:.1f},{y:.1f})">'
               f'<circle r="{rad + 3}" fill="#FFFFFF" stroke="#0B2152" stroke-width="2.5"/>'
               f'<circle r="{rad}" fill="#1F4C9A"/><text y="{rad * 0.35:.1f}" text-anchor="middle" fill="#fff" font-size="{rad}" font-weight="700">{ini}</text>'
               f'<image data-h="{esc(m["h"])}" x="{-rad}" y="{-rad}" width="{rad * 2}" height="{rad * 2}" clip-path="url(#cc)" preserveAspectRatio="xMidYMid slice"/>'
               f'<text y="{rad + 3 + fs * 1.1:.1f}" text-anchor="middle" font-size="{fs}" font-weight="800" fill="#0B0E14" stroke="#FFFBEA" stroke-width="4" paint-order="stroke">{esc(m["name"])}</text>'
               '</g>')
svg.append('</svg>')

# ---- ポスト文（Xの文字数：全角2・半角1・URL23、1件280まで） ----
def xlen(s):
    s2 = re.sub(r'https?://\S+', 'x' * 23, s)
    return sum(1 if (ord(c) <= 0x10FF or 0x2000 <= ord(c) <= 0x200D or 0x2010 <= ord(c) <= 0x201F or 0x2032 <= ord(c) <= 0x2037) else 2 for c in s2)
SITE = 'https://takimotosoma-localbridge.github.io/locapoli-site/kokumin/'
part = f'（{chunk + 1}/{nchunk}）' if nchunk > 1 else ''
head = f'【都道府県リレー紹介 #{day}】{PREF}{part}\n国民民主党の議員・予定候補者 {n}人を紹介します！ぜひフォローを🙌\n\n'
tail = f'\n#国民民主党 #{PREF} #ろかぽり'
lines = [f'{m["name"]} @{m["h"]}（{m["area"]}）' for m in people]
posts, cur = [], head
for ln in lines:
    if xlen(cur + ln + '\n' + tail) > 270:
        posts.append(cur.rstrip('\n') + tail); cur = f'{PREF}（つづき）\n'
    cur += ln + '\n'
posts.append(cur.rstrip('\n') + tail)
last = f'\n\n{PREF}のみなさんは、ろかぽりでも見られます👇\n{SITE}'
if xlen(posts[-1] + last) <= 270: posts[-1] += last
else: posts.append(last.strip())
os.makedirs(out, exist_ok=True)
P = [[m['h'], m['name'], round(m['x'], 1), round(m['y'], 1), round(m['ax'], 1), round(m['ay'], 1), 1 if m['ll'] else 0] for m in people]
json.dump({'base': base, 'P': P, 'rad': rad, 'fs': fs, 'lab': round(lab, 2), 'far': 1 if far else 0, 'pref': PREF, 'day': day, 'chunk': chunk + 1, 'nchunk': nchunk, 'total': TOTAL, 'n': n, 'members': [{'h': m['h'], 'name': m['name'], 'area': m['area'], 'located': bool(m['ll'])} for m in people],
           'svg': ''.join(svg), 'posts': posts, 'xlen': [xlen(p) for p in posts]}, open(os.path.join(out, 'intro.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('BUILT', f'#{day}', PREF, f'{chunk + 1}/{nchunk}', n, 'posts', len(posts), [xlen(p) for p in posts], 'unlocated', [m['h'] for m in people if not m['ll']])
