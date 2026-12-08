# 鼻の角栓除去 (hanakakusen) — ローカル版 / 本地離線版

`https://oichikonnyaku.com/hanakakusen/` の完全なローカルコピーです。
オフライン（ネットにつながっていない状態）でも、最後まで遊べます。
このフォルダはネット上のサイトと同じ配置（`hanakakusen/` + `common/` + `facemake/` + `koe/`）にしてあります。
（`main.js` が `../common/...` を読みこむため、HTML は 1 つ下の `hanakakusen/` に置く必要があります）

## 起動のしかた

ES モジュールを使うので `file://` でダブルクリックしても動きません。HTTP で配信してください。

```bash
cd D:\下載\game
python start_server.py          # ポート 8080
# 別のポートを使うとき:  python start_server.py 8081
```

ブラウザで開く:

- http://localhost:8080/  → 自動でゲームへ移動
- http://localhost:8080/hanakakusen/index.html  → 直接ゲーム

`start_server.py` は次をします:

- ES モジュール用のヘッダを付ける（CORS / COOP）
- mp3 の Range リクエストに対応（音のシーク用）
- ご意見箱の送信先 `/api/koe/post` を受けて `koe_inbox/koe_inbox.jsonl` に保存
  （本物のサーバーでは作者だけが読めます。ローカル版ではこのファイルに溜まります）

他の方法: VS Code の Live Server で `hanakakusen/index.html` を開く、`python -m http.server 8080` など。
（`python -m http.server` を使うと、ご意見箱の送信だけは「送れませんでした」になります）

## 中身

| パス | 中身 |
| --- | --- |
| `index.html` | トップ（ゲームへ移動するだけ） |
| `hanakakusen/index.html` | ゲーム本体のページ |
| `hanakakusen/*.js` | ゲームのモジュール（`main.js` ほか） |
| `hanakakusen/snd/*.mp3` | 効果音（この版の `sound.js` は合成音なので未使用。将来の差しかえ用） |
| `hanakakusen/fonts.css` + `hanakakusen/fonts/` | Zen Kaku Gothic New（ローカル同梱、通信不要） |
| `common/three.module.min.js` | Three.js r170 |
| `common/head/**` | 顔・肌のモジュールとポリゴンデータ（`data/*.bin`） |
| `facemake/dress.js` | メイクのモジュール |
| `koe/koe.js` | ご意見箱（サイト共通） |
| `start_server.py` | ローカルの HTTP サーバー |

## このローカル版で直したこと

元のダウンロードには次の問題がありました。最新の本家から取り直して直しています。

1. **文字化け** — 多くの JS（`news.js` / `main.js` / `i18n.js` / `plugs.js` ほか）と `data/*.json` が、
    UTF-8 を別の文字コードで読んだ形で保存されていて、更新情報などが `�` の羅列になっていた。
   → 本家から全ファイルを取り直し（全部 UTF-8 として検証ずみ）。
2. **HTML が DOM のダンプだった** — 実行後の状態（`class="on"`、`hidden=""`、canvas の width/height など）が
    焼きこまれていて、本家の元の HTML と違っていた。→ 本家の `index.html` に置きかえ、
    ローカル用の変更（下記）だけを当てた。
3. **音・フォントが CDN 依存** — Google Fonts と Google Analytics / Cloudflare Analytics を読んでいた。
   → フォントはローカル同梱、解析タグは削除（`window.track` は何もしない関数に）。
4. **ご意見箱がオフラインで送れなかった** — `/api/koe/post` が無いので必ず「送れませんでした」になっていた。
   → `start_server.py` に受け口を足して、`koe_inbox/koe_inbox.jsonl` に保存するようにした。
5. **AudioContext の未処理エラー** — `resume()` の Promise が失敗したときに
   `Unhandled rejection: AudioContext closed…` が出ていた（画面を離れて戻ったときなど）。
   → `main.js` で受け止めるようにした（3 か所）。音の動きは変えていない。

## 注意

- 外部への通信はゼロです（ページを開いて確認ずみ）。フォント・3D・効果音・画像すべてローカル。
- 効果音はコードで合成しています（`sound.js` の `FILES` が空の版のため）。
- ご意見箱の「Xで見る」などサイト外へのリンクは、そのままインターネットに出ます。
- スマホでも見られますが、`localhost` で開くには同じ PC のブラウザか、
  同じ Wi-Fi から `http://<PCのIP>:8080/` で開いてください。
