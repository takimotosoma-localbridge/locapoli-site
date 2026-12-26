#!/usr/bin/env python3
"""国民民主党の議員・予定候補者の最新noteを集めて kokumin/note/note.js を作る。

アカウントは党公式サイトのプロフィールに載っている note から拾い、週1回見直す。
手で足す・外すときは kokumin/note/manual.json を編集する。
"""
import html, json, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

SITE = "https://new-kokumin.jp"
ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "kokumin" / "note"
JST = timezone(timedelta(hours=9))
PER_PERSON = 5      # 1人あたりの記事数
TOTAL = 200         # ページに載せる記事の上限
UA = {"User-Agent": "Mozilla/5.0 (locapoli note matome; +https://locapoli.jp/)"}


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2 * (i + 1))


def load(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def note_id(page):
    m = re.search(r"<main\b.*?</main>", page, re.S)
    body = m.group(0) if m else page
    for i in re.findall(r'href="https?://(?:www\.)?note\.(?:com|mu)/([A-Za-z0-9_\-]+)', body):
        if i not in ("intent", "hashtag", "search", "info"):
            return i
    return None


def person(slug):
    page = get(f"{SITE}/member/{slug}")
    nid = note_id(page)
    if not nid:
        return None
    t = re.search(r"<title>(.*?)</title>", page, re.S)
    parts = [p.strip() for p in html.unescape(t.group(1)).split("|")] if t else []
    if len(parts) < 3:
        raise ValueError(f"unexpected title: {slug}")
    return {"id": nid, "name": parts[0], "pref": parts[1], "role": parts[2], "slug": slug}


def discover():
    top = get(f"{SITE}/member-local")
    tags = sorted(set(re.findall(r'href="(?:https://new-kokumin\.jp)?/member_tag/([a-z\-_]+)', top)))
    if len(tags) < 40:
        raise ValueError(f"prefecture pages not found: {len(tags)}")
    urls = [f"{SITE}/member_tag/{t}{q}" for t in tags for q in ("", "?mode=candidate")]
    with ThreadPoolExecutor(4) as ex:
        slugs = set()
        for page in ex.map(get, urls):
            slugs.update(re.findall(r'href="(?:https://new-kokumin\.jp)?/member/([A-Za-z0-9_\-]+)', page))

        def safe(s):
            try:
                return person(s)
            except Exception as e:  # noqa: BLE001
                print(f"profile failed {s}: {e}", file=sys.stderr)
                return None

        found = [p for p in ex.map(safe, sorted(slugs)) if p]
    print(f"profiles: {len(slugs)}  with note: {len(found)}")
    return found


def articles(acc):
    url = f"https://note.com/api/v2/creators/{acc['id']}/contents?kind=note&page=1"
    data = json.loads(get(url))["data"]["contents"]
    out = []
    for c in data:
        if c.get("status") != "published" or not c.get("key") or not c.get("publishAt"):
            continue
        title = (c.get("name") or "").strip() or (c.get("body") or "").strip()[:40]
        out.append({"a": acc["id"], "k": c["key"], "t": title, "d": c["publishAt"], "img": c.get("eyecatch") or ""})
    out.sort(key=lambda x: x["d"], reverse=True)
    return out[:PER_PERSON]


def main():
    DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(JST)
    store = load(DIR / "accounts.json", {"checked": "", "accounts": []})
    manual = load(DIR / "manual.json", {"add": [], "remove": []})

    stale = not store["checked"] or now - datetime.fromisoformat(store["checked"]) > timedelta(days=6)
    if stale:
        try:
            found = discover()
            if not found or len(found) < len(store["accounts"]) // 2:
                raise ValueError(f"too few accounts: {len(found)}")
            store = {"checked": now.isoformat(timespec="seconds"), "accounts": found}
            (DIR / "accounts.json").write_text(json.dumps(store, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        except Exception as e:  # noqa: BLE001
            print(f"discover failed, keeping old list: {e}", file=sys.stderr)

    people = {a["id"]: a for a in store["accounts"] + manual["add"] if a["id"] not in manual["remove"]}
    if not people:
        print("no accounts; abort", file=sys.stderr)
        return 1

    js = DIR / "note.js"
    old = json.loads(js.read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";")) if js.exists() else {"items": []}
    items, failed = [], 0
    for acc in people.values():
        try:
            items += articles(acc)
        except Exception as e:  # noqa: BLE001
            failed += 1
            print(f"note failed {acc['id']}: {e}", file=sys.stderr)
            items += [x for x in old["items"] if x["a"] == acc["id"]]
        time.sleep(1)
    if failed == len(people) or not items:
        print("no articles fetched; abort", file=sys.stderr)
        return 1
    items.sort(key=lambda x: datetime.fromisoformat(x["d"]), reverse=True)
    data = {"people": people, "items": items[:TOTAL]}
    if {k: old.get(k) for k in data} != data:
        data["updated"] = now.isoformat(timespec="minutes")
        js.write_text("window.LP_NOTE=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"accounts: {len(people)}  articles: {len(data['items'])}  failed: {failed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
