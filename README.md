# 鼻の角栓除去（鼻頭粉刺清除）— 本地離線版

`https://oichikonnyaku.com/hanakakusen/` 的完整本地副本。
**完全離線**（不連網路）也能從頭玩到尾。
資料夾結構照網站原本的樣子排（`hanakakusen/` + `common/` + `facemake/` + `koe/`）：
因為 `main.js` 用 `../common/...` 讀模組，HTML 一定要放在下一層的 `hanakakusen/` 裡。

> 日文版說明請看 [`readme-jp.md`](readme-jp.md)。

## 怎麼啟動

遊戲用 ES6 模組，**直接雙擊 `index.html`（`file://`）不會動**，要用 HTTP 伺服器。

```bash
cd D:\下載\game
uv run start_server.py          # 預設 8080
# 換埠號：python start_server.py 8081
```

瀏覽器打開：

- http://localhost:8080/ → 自動跳到遊戲
- http://localhost:8080/hanakakusen/index.html → 直接進遊戲

`start_server.py` 會做這些事：

- 加上 ES 模組需要的標頭（CORS / COOP）
- 支援 mp3 的 Range 請求（音效跳段用）
- 接收意見箱的 `POST /api/koe/post`，存到 `koe_inbox/koe_inbox.jsonl`
  （原站只有作者看得到；本地版就存在這個檔案裡）

其他方式：VS Code 的 Live Server 開 `hanakakusen/index.html`、`python -m http.server 8080`。
（用 `python -m http.server` 的話，意見箱會顯示「送不出去」）

## 內容

| 路徑 | 內容 |
| --- | --- |
| `index.html` | 首頁（只是跳去遊戲） |
| `hanakakusen/index.html` | 遊戲本體頁面 |
| `hanakakusen/*.js` | 遊戲模組（`main.js` 等） |
| `hanakakusen/snd/*.mp3` | 音效檔（這版 `sound.js` 用合成音，暫時沒用到，留給以後替換） |
| `hanakakusen/fonts.css` + `hanakakusen/fonts/` | Zen Kaku Gothic New（字型已內附，不用連網） |
| `common/three.module.min.js` | Three.js r170 |
| `common/head/**` | 臉／肌膚模組與頂點資料（`data/*.bin`） |
| `facemake/dress.js` | 化妝模組 |
| `koe/koe.js` | 意見箱（全站共用） |
| `start_server.py` | 本地 HTTP 伺服器 |

## 這份本地版修好的問題（原本下載的檔案）

原本抓下來的副本有幾個問題，已全部從官方站重新抓取並修正：

1. **文字亂碼** — 很多 JS（`news.js`、`main.js`、`i18n.js`、`plugs.js` 等）和 `data/*.json` 是用錯的編碼存的，
   更新公告變成 `�` 一堆。→ 全部重新抓，已確認都是 UTF-8。
2. **HTML 是執行後的 DOM 快照** — 存下來的是跑完之後的狀態（`class="on"`、`hidden=""`、canvas 的寬高都被寫死），
   跟官方原始碼不同。→ 換成官方 `index.html`，只加上本地需要的修改。
3. **音效與字型依賴 CDN** — 會連 Google Fonts、Google Analytics、Cloudflare Analytics。
   → 字型改內附，追蹤碼刪掉（`window.track` 改成空函式）。
4. **意見箱離線送不出** — 沒有 `/api/koe/post`，一定失敗。
   → `start_server.py` 加了接收端，寫入 `koe_inbox/koe_inbox.jsonl`。
5. **AudioContext 未處理的錯誤** — 切回分頁時會噴 `Unhandled rejection: AudioContext closed…`。
   → `main.js` 三處加上 `.catch()`，音效行為沒改。

## 2026-12-09 改造（作者要求：更多地方有粉刺／黑頭、黃色膿頭痘痘、增加客人）

1. **臉頰、下顎、眼下也有粉刺** — 原本只有鼻翼周圍，現在放到容易長痘的位置（用臉的正面平面座標定義的區域：臉頰、下顎、眼下）。
   區域刻意放在「預設鏡頭（鼻子特寫）看得到的範圍」內，避免出現看不到、工具也碰不到的粉刺。
   區域定義在 `plugs.js` 的 `FACE_ZONES`，數量在 `NOSES[人].face`（cheek／jaw／eye）。
   放置時用 `surf(x,y)` 貼到臉的表面（朝正面的三角形）；臉的下半部在 skin.js 會以 yk 倍壓縮，痘痘位置也跟著換算。
2. **黃色膿頭痘痘（擠得出來）** — `common/head/skin.js` 本來就有「烤痘痘」的機制（`acne`／`acneS`／`acneZ`）但沒啟用，
   現在用 `BAKE[人].acne` 打開。3D 那邊由 `plugs.js` 的 `acneSpots()` 用**和 skin.js 相同的亂數（0xAC4E）與相同區域表**算出位置，
   在同樣的地方放黃色膿頭（`kind:'acne'`）。**形狀和粉刺一樣**（同一支細管＋圓頭、同一份材質），只有顏色是膿的黃（約 `1,.94,.55`）。
   按下去膿會像粉刺一樣被擠出來、倒在毛孔旁邊（可用衛生紙擦掉），紅腫會消下去。
   之後會冒出**紅色黏稠的血**：血珠噴出、毛孔周圍留下紅色血漬（3～5 秒淡掉），擠出來的膿粒也會被血染紅。
   血的黏度（`dr`）調高，所以不會彈開、會慢慢往下流（`plugs.js` 的 `blood()`）。
3. **工具可觸及範圍** — 工具只能貼在鼻子附近（`main.js` 的 `pickInit`），臉頰／下顎／額頭的粉刺和痘痘根本碰不到。
   已擴大到整張正臉（下巴下方到額頭）。五位客人的痘痘（部長 7、新卒 11、先輩 4、專務 15、社長 20）與臉部粉刺（45～158 個）
   都驗證過 `hitAt` 打得到、而且在畫面內。
4. **客人從 3 人變 5 人** — 打開原本藏著的「專務」，再加上新的「社長」
   （`SENMU_ON`、`WHOS`、`SHACHO`、`BAKE.shacho`、`NOSES.shacho`）。
   臉不再共用部長的頭：**專務＝新卒的頭（data/shin）／社長＝先輩的頭（data/senpai）**，
   再套上該顆頭自己的「臉型旋鈕」（fitted.js 的 applyKnobs、該頭的 knobs.json）。
   三顆頭在五個人之間分著用。社長的鼻子比專務更大，粉刺和痘痘也更多。
   標題畫面的「客人」一行為了放五個，字有縮小（index.html 的 `#who`）。
   名字、說明、結果圖、分享文字的 5 種語言（日文・한국어・English・繁體中文・ไทย）都補進 `i18n.js`。
5. **調整（旋鈕）** — 粉刺的黑度、長度、硬度、夾毛、稀有粉刺、紅鼻頭，專務和社長也適用。
   痘痘的數量／大小／位置可用 `BAKE` 的 `acne`／`acneS`／`acneZ`（0 全臉／1 額頭／2 臉頰／3 下巴）調整。

改過的檔案：`hanakakusen/main.js`、`hanakakusen/plugs.js`、`hanakakusen/index.html`、
`hanakakusen/i18n.js`、`hanakakusen/news.js`、`common/head/skin.js`。

## 2026-12-09 追加：擠完的「眼淚」與「嗚…」音效、結果卡片空白

- **眼淚與聲音** — 不管是粉刺還是痘痘，每擠出一根，眼睛下方就會流下一道藍色眼淚
  （`plugs.js` 的 `tears()`，用 5 個小點排成一條），同時播放合成的「嗚…」
  （`main.js` 的 `sndCry()`：440→240Hz 下滑＋7.5Hz 抖音）。
  不管用哪種工具都會觸發（`sim()` 監看 `plugs.st.out` 有沒有增加），為免太吵，間隔 0.9 秒。
  眼淚的位置是照該客人實際的頭型（套完旋鈕後）用 `faceSurface()` 取出來的（`EYES`）。
- **結果卡片全白** — `drawCert()` 一開始就在等字型載入（`document.fonts.load`），
  等不到就一直沒畫，卡片變成一塊白。已改成**先塗底色**、字型最多等 0.8 秒就往下畫
  （並補上 `drawCert().catch()`）。

## 2026-12-09 修正：痘痘明明清掉了，「剩餘」數字卻不減

- **原因**：痘痘也走了粉刺那套「中途折斷」的處理。用夾子猛拉、粉刺棒快速橫掃、或撕面膜時，
  痘痘會變成 `stub`（e≈0.02、縮回毛孔裡、看不見的殘留），但 `p.plug` 還在，
  `plugs.left()`（＝「剩餘」數字）就不會減少。看起來消失了、數字卻不動，玩家也找不到。
- **修正**：
  1. 痘痘不會再折斷（`plugs.js` 的 `press` shear/snap、`tug` 的 break、`ptug` 的 snap 都加了 `!p.acne`）。
     夾子、粉刺棒、刮刀、吸鼻器、面膜，任何工具都是整條擠出來。
  2. 善後：`step()` 每幀檢查，痘痘若還留著 `stub`，當場把它擠出來並從計數扣掉（已經卡住的紀錄也會自己修好）。
  3. 擠出長度縮短，按住約 0.5 秒就會出來。
- **補充**：「剩餘」算的是**所有**粉刺（鼻頭角栓＋臉頰黑頭）。痘痘清光後，黑頭還在的話數字當然還在（正常設計）。

## 注意

- 對外連線為零（開頁面確認過）。字型、3D、音效、圖片全在本地。
- 音效是程式合成的（這版 `sound.js` 的 `FILES` 是空的）。
- 意見箱的「在 X 上看」等站外連結照樣會連上網路。
- 手機也能玩：要用手機開 `localhost` 得用同一台電腦的瀏覽器，
  或從同一個 Wi-Fi 開 `http://<電腦IP>:8080/`。
