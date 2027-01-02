# 都道府県リレー紹介（tools/relay）

ろかぽりに載っている国民民主党の議員・予定候補者を、毎日1都道府県ずつ @soma_takimoto のXで紹介するための道具です。
毎日21時ごろ、Claude のスケジュールタスクが滝本さんのChromeで投稿します。

- 順番：#1 沖縄県から北へ、#57 北海道まで。人数の多い都府県は分けます（東京5回・神奈川3回・愛知/埼玉/千葉/大阪2回）。
- 対象：kokumin/data.js と kokumin/add.js の R（地方議員・候補者、衆院・参院の予定候補者を含む）。
- サムネイル：都道府県の地図（dataofjapan/land の japan.topojson）の上に、各自のXのプロフィール画像と名前。位置は kokumin/follow/geo.js の市区町村の位置。
- ポスト：全員をメンション。1件に入りきらない分はスレッドに続けます。最後に #国民民主党 #都道府県名 #ろかぽり とサイトのURL。

## ファイル
| ファイル | 役割 |
|---|---|
| intro_build.py | `python3 intro_build.py <回数> <出力>`：その回のサムネイル（SVG）とポスト文を intro.json に書く |
| mkin.py | `python3 mkin.py <出力>`：Chromeにそのまま送る in.js（データ＋顔写真集め＋画像づくり）を作り、SHA-1を出す |
| chrome_prepare.js | in.js に入る部分：Xのプロフィールから顔写真を集め、2400×1350のPNGを作る（window.__PNG） |
| chrome_compose.js | 投稿画面を開き、画像とポスト文（スレッド）をセットする（送信はしない） |
| chrome_check.js | @soma_takimoto のプロフィールに、その回のポストがあるか確かめる |
| state.json | 次に投稿する回（next）と、投稿した記録（log） |

## 手元で試す
```
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/data.js
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/add.js
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/follow/geo.js
curl -sfO https://raw.githubusercontent.com/dataofjapan/land/master/japan.topojson
python3 intro_build.py 1 out && python3 mkin.py out
```
