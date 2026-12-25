#!/usr/bin/env python3
"""ろかぽり：党サイトで見つけた新しい人と、インスタのフォロワー数を data.js / ig.js に反映する。
使い方: python3 -I tools/kokumin_daily.py <サイトのフォルダ> <patch.json> <出力フォルダ>
patch.json: {"t":"YYYY-MM-DD HH:MM","cnt":{"members":n,"candidates":n},"R":[...],"X":[...],"IGnew":[...],"IGf":{"handle":[数,概数]}}
出力フォルダに data.js と ig.js を書き、git のブロブSHAと変化を表示する。
"""
import hashlib, json, os, re, sys

site, patch_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(patch_path, encoding="utf-8"))
t = P["t"]
assert re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}", t), t
os.makedirs(out, exist_ok=True)

def blob(b):
    return hashlib.sha1(b"blob %d\0" % len(b) + b).hexdigest()

# ---- data.js ----
src = open(os.path.join(site, "kokumin/data.js"), encoding="utf-8").read()
i = src.index("window.LP_DATA=")
head = src[:i]
D = json.loads(src[src.index("{"):src.rindex("}") + 1])
assert "window.LP_DATA=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n" == src[i:], "data.js の形が想定と違う"
lc = lambda s: str(s or "").lower()
have = {r[3] for r in D["R"]} | {r[3] for r in D["X"]}
haveH = {lc(r[4]) for r in D["R"]} | {lc(r[4]) for r in D["X"]}
addR, addX = [], []
for r in P.get("R", []):
    assert len(r) == 14 and isinstance(r[0], int) and 0 <= r[0] < len(D["P"]) and r[1] and r[3] and re.fullmatch(r"[A-Za-z0-9_]{1,15}", r[4]) and isinstance(r[5], int) and r[5] > 200000, r
    if r[3] in have or lc(r[4]) in haveH: continue
    have.add(r[3]); haveH.add(lc(r[4])); addR.append(r)
for r in P.get("X", []):
    assert len(r) == 8 and r[0] == "国会" and r[1] and r[3] and re.fullmatch(r"[A-Za-z0-9_]{1,15}", r[4]), r
    if r[3] in have or lc(r[4]) in haveH: continue
    have.add(r[3]); haveH.add(lc(r[4])); addX.append(r)
D["R"] = addR + D["R"]
if addX:
    k = max([j for j, r in enumerate(D["X"]) if r[0] == "国会"], default=-1) + 1
    D["X"] = D["X"][:k] + addX + D["X"][k:]
c = P.get("cnt") or {}
if c.get("members", 0) > 0 and c.get("candidates", 0) > 0:
    D["S"] = {"members": c["members"], "candidates": c["candidates"]}
data_changed = bool(addR or addX or D["S"] != json.loads(src[src.index("{"):src.rindex("}") + 1])["S"])
if data_changed:
    D["updated"] = t[:10]
    head = re.sub(r"（\d{4}-\d{2}-\d{2}時点）", "（毎日更新。新しく載った人を自動で追加）", head, count=1)
    data_js = head + "window.LP_DATA=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n"
else:
    data_js = src

# ---- ig.js ----
igp = os.path.join(site, "kokumin/ig.js")
if os.path.exists(igp):
    s = open(igp, encoding="utf-8").read()
    G = json.loads(re.search(r"window\.LP_IG=(\{.*?\});\n", s, re.S).group(1))
else:  # 初回：instagram/index.html の中のデータから作る
    s = open(os.path.join(site, "kokumin/instagram/index.html"), encoding="utf-8").read()
    G = {"t": "2026-12-22 12:00", "d": json.loads(re.search(r"const D=(\{.*?\});\n", s, re.S).group(1))["d"]}
igH = {lc(r[3]) for r in G["d"]}
addIG = []
for r in P.get("IGnew", []):
    assert len(r) == 6 and r[0] and isinstance(r[1], int) and 0 <= r[1] < len(D["P"]) and r[2] in (0, 1) and re.fullmatch(r"[A-Za-z0-9_.]{1,30}", r[3]), r
    if lc(r[3]) in igH: continue
    igH.add(lc(r[3])); addIG.append([r[0], r[1], r[2], r[3], None, 0])
G["d"] += addIG
F = {lc(h): v for h, v in (P.get("IGf") or {}).items()}
changed = got = 0
for r in G["d"]:
    v = F.get(lc(r[3]))
    if v and isinstance(v[0], int) and v[0] >= 0:
        got += 1
        if r[4] != v[0] or r[5] != (1 if v[1] else 0): changed += 1
        r[4], r[5] = v[0], 1 if v[1] else 0
if got: G["t"] = t
ig_js = "/* ろかぽり Instagram一覧（党公式サイトに載っているアカウント。毎日1回、新しく載った人の追加とフォロワー数の更新） */\nwindow.LP_IG=" + json.dumps(G, ensure_ascii=False, separators=(",", ":")) + ";\n"

for name, body in (("data.js", data_js), ("ig.js", ig_js)):
    b = body.encode("utf-8")
    open(os.path.join(out, name), "wb").write(b)
    print(name, blob(b), hashlib.sha256(b).hexdigest(), len(b))
print("DATA_CHANGED" if data_changed else "DATA_SAME")
print("追加 R=%d X=%d IG=%d / IG取得 %d/%d 変化 %d" % (len(addR), len(addX), len(addIG), got, len(G["d"]), changed))
for r in addR: print(" R", r[1], r[4], r[6] or r[8])
for r in addX: print(" X", r[1], r[4])
for r in addIG: print(" IG", r[0], r[3])
