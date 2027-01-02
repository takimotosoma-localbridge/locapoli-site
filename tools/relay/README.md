# 都道府県リレー紹介（tools/relay）

ろかぽりに載っている国民民主党の議員・予定候補者を、毎日1都道府県ずつ @soma_takimoto のXで紹介するための道具です。
毎日夕方、Claude のスケジュールタスクがクラウドで画像と文面を作り、Buffer にその日の21時の投稿として予約します（パソコンやChromeは不要）。

- 順番：#1 沖縄県から北へ、#57 北海道まで。人数の多い都府県は分けます（東京5回・神奈川3回・愛知/埼玉/千葉/大阪2回）。
- 対象：kokumin/data.js と kokumin/add.js の R（地方議員・候補者、衆院・参院の予定候補者を含む）。
- サムネイル：都道府県の地図（dataofjapan/land の japan.topojson）の上に、各自のXのプロフィール画像と名前。位置は kokumin/follow/geo.js の市区町村の位置。離れた島は左下の枠に描きます。
- ポスト：「名前 @アカウント（地域）」で全員をメンション。1件に入りきらない分はスレッドに続けます。最後に #国民民主党 #都道府県名 #ろかぽり とサイトのURL。

## ファイル
| ファイル | 役割 |
|---|---|
| intro_build.py | `python3 intro_build.py <回数> <出力>`：その回のサムネイル（SVG）とポスト文を intro.json に書く |
| relay_render.py | `python3 relay_render.py <出力>`：顔写真（api.fxtwitter.com → pbs.twimg.com、だめなら unavatar.io）を入れて thumb.png（2400×1350）を作る |
| state.json | 次に予約する回（next）と、予約した記録（log） |

顔写真の取得と Buffer へのアップロードには、claude.ai のネットワーク許可で api.fxtwitter.com・pbs.twimg.com・unavatar.io・uploads.buffer.com を許可しておく必要があります。

## 手元で試す
```
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/data.js
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/add.js
curl -sfO https://raw.githubusercontent.com/takimotosoma-localbridge/locapoli-site/main/kokumin/follow/geo.js
curl -sfO https://raw.githubusercontent.com/dataofjapan/land/master/japan.topojson
python3 intro_build.py 1 out && python3 relay_render.py out
```
