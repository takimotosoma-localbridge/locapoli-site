# intro.json から、Chromeの javascript_tool にそのまま送るスクリプト（in.js：データ＋顔写真集め＋画像づくり）を作り、SHA-1を出す
import json, sys, hashlib
j = json.load(open(sys.argv[1] + '/intro.json', encoding='utf-8'))
IN = {'day': j['day'], 'pref': j['pref'], 'rad': j['rad'], 'fs': j['fs'], 'lab': j['lab'], 'far': j['far'], 'P': j['P'], 'base': j['base'], 'posts': j['posts']}
s = json.dumps(IN, ensure_ascii=False, separators=(',', ':'))
assert '`' not in s and '${' not in s
sha = hashlib.sha1(s.encode()).hexdigest()
import os
prep = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chrome_prepare.js'), encoding='utf-8').read()
prep = prep.replace('"started " + __IN.P.length', '').rstrip()
js = ('window.__INS = String.raw`' + s + '`;\nwindow.__IN = JSON.parse(__INS);\n' + prep + '\n'
      'const __d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(__INS)); '
      '[...new Uint8Array(__d)].map(x=>x.toString(16).padStart(2,"0")).join("") + " started " + __IN.P.length')
open(sys.argv[1] + '/in.js', 'w', encoding='utf-8').write(js)
print('IN', sha, len(s), 'posts', len(j['posts']), 'members', len(j['P']))
