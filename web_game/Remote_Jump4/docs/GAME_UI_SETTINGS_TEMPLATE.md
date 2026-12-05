# Game UI / 設定設計模板（以 Jump4 為範本）

> 目的：把本專案目前可運行、可維護的 UI 與設定設計方法整理成「可複製」模板，讓後續新 game 直接沿用。

---

## 1) 適用範圍

這份模板適用於：

- 多玩家（2~4 人）即時競賽類遊戲
- 需要 BLE 或其他外部裝置連線狀態
- 需要賽前設定（人數、時間、模式）
- 需要多國語系（至少 zh-TW / zh-CN / ja / en）
- 需要保留賽果畫面且不遮蔽分數（場內標記第一名）

---

## 2) 檔案分工（強制建議）

請維持以下分層，不要把所有事情塞回單一檔案。

- `index.html`：只放 DOM 結構與必要掛載點。
- `game.css`：所有視覺樣式、響應式、排版模式與動畫。
- `game.js`：UI 編排、事件綁定、流程控制、BLE 裝置互動。
- `networkClient.js`：封裝 `@edusports/sdk`（Socket.IO 連線、房間與賽局事件）。
- `tutorialGuide.js`：每次開啟詢問（預設選中「需要」）與 5 步聚光燈互動教學模組。
- `gameLogic.js`：**純邏輯**（不碰 DOM）。
- `i18n.js`：語系字串、語系偵測、`t(key, params)`。
- `docs/*.md`：規格、流程、交接文件。

### 分層原則

1. `gameLogic.js` 可獨立測（Node 環境可直接 import）。
2. `game.js` 只做 orchestration（協調），不要塞規則細節。
3. 所有可見文字都走 `i18n.js`，避免硬編碼。

---

## 3) UI 資訊架構（Information Architecture）

## 3.1 主視圖分區

1. **Header / Top Bar**
   - 左側：連線狀態燈號＋選房間入口（`#lobby-open-btn`）、房號徽章（`#room-badge`，可點擊複製）
   - 中央：計時器（`#timer`）、主操作／開始按鈕（`#start-btn`）
   - 右側：互動教學按鈕（`#guide-open-btn`）、背景音樂開關（`#bgm-toggle-btn`）、設定按鈕（`#settings-open-btn`）

2. **Arena Shell（`#arena-shell`）**
   - 主舞台 `#arena`：玩家面板 `#p1-panel` ~ `#p4-panel`
   - 每個玩家面板固定子元件：
     - `canvas`（繩索/粒子特效）
     - `winner-trophy`（場內第一名標記）
     - 身分標籤（`#pN-role-tag`：🏠 這台電腦 / 🌐 遠端對手）、頂部姓名（`#pN-top-name`）與藍芽連線燈號徽章（`#pN-ble-badge`：🟢 跳繩已連線 / 🔴 等待藍芽連線）
     - 玩家核心（`#pN-core`，內嵌免費不重複 SVG 頭像 `#pN-avatar` 與斷網文字備援 `#pN-core-label`，支援彈跳動畫）
     - 玩家名稱標籤（`#pN-label`，自動依座位號與藍芽跳繩後四碼產生，例：`P1_4A23`；未連藍芽前為隨機 4 碼虛擬碼，不提供手動修改）
     - HUD（Speed / Count / BLE 連線元件）
   - 頂部房間狀態列（`#room-status-banner` + `#room-waiting-list`）：房內尚有玩家未連上藍芽跳繩時，以各玩家代表色標籤即時點名提醒；全員連上藍芽後房主開賽按鈕才解鎖
   - 即時雲端排行榜（`#live-leaderboard`）：房間超過 4 人時自動顯示於右側（小螢幕為下方）

3. **Online Lobby Modal（`#lobby-modal`）**
   - Server URL 設定與連線狀態（支援跨網域連接獨立 Game Server）
   - 本機玩家人數選擇（P1~P4，進房後鎖定）、唯讀自動名稱與藍芽狀態預覽，以及進階鍵盤模擬（`⌨️ 鍵盤模擬跳繩`）
   - 建立房間、輸入 6 碼房號加入、觀賽者切換、開放房間即時列表與房主開賽控制（Ready 由藍芽連線狀態自動驅動，不需手動按準備）

4. **Ready Overlay（`#ready-overlay`）**
   - 顯示連線就緒、Ready 卡片、伺服器同步倒數或本機倒數
   - 本機模式大按鈕啟動賽前倒數（`#overlay-big-start-btn`）

5. **End Controls（`#game-over-modal.compact-end-controls`）**
   - 只保留中央「再玩一次 / 重新配對」
   - 雲端模式由房主觸發 `resetRoom()`，保留 BLE 連線直接同房續玩
   - 不覆蓋玩家分數視圖

6. **Settings Modal（`#settings-modal`）**
   - 連線模式（☁️ 雲端多人 / 🏠 本機單機）
   - UI 版面配置（自動 / 水平並排 / 2×2 網格）
   - 本機玩家人數（1 / 2 / 3 / 4 人）
   - 遊戲時間滑桿（20~180 秒）
   - 效能模式（自動 / 高畫質 / 流暢優先）
   - 規則提示與操作按鈕

---

## 3.2 玩家面板設計方法

每位玩家使用一致 DOM 結構，靠 `id` 後綴 N 取用（N = 1..4）。

- 身分標籤：`#pN-role-tag`
- 跳繩核心：`#pN-core` / `#pN-core-label`
- 連線狀態：`#pN-conn-status`
- 連線按鈕：`#pN-connect-btn`
- 分數：`#pN-count`
- 速度：`#pN-speed`
- 速度條：`#pN-bar`
- 就緒卡：`#pN-ready-box`
- 獎盃：`#pN-trophy`

### 設計重點

- **結構一致性**：可用迴圈綁定事件與資料（減少重複碼）。
- **顏色分層（全端點一致）**：伺服器依進入房間順序配發固定 `seatIndex`（1~12），對應 12 組代表色；各面板透過動態 CSS 變數 `--slot-color` / `--slot-glow` / `--slot-border` 與 Canvas `Player.color` 套用，確保無論在哪一台 client 上，同一位玩家的代表色與 P 編號完全相同。
- **元件定位避撞**：霓虹核心與 COUNT 區避免重疊（grid-mode / layout-grid 需縮小+上移）。
- **場內結算**：第一名不跳出全屏結果，直接用 `winner-trophy` 標記在玩家面板（panel）層，放在 **Speed 側**。

---

## 4) 版面策略（1~4 人與 4 人以上）

### 4.1 佈局規則

- **自動（`auto`）**：1~2 人使用寬面板並排；3~4 人啟用 `#arena.grid-mode` 緊湊直式排版
- **水平並排（`row`）**：維持左至右並排（超過 2 人時啟用 `.grid-mode` 橫向捲動保護）
- **2×2 網格（`grid`）**：啟用 `#arena.layout-grid` 兩欄網格排版
- **混合席位（雲端模式）**：本機玩家優先佔用面板，其餘遠端玩家補滿最多 4 格；超過 4 人時自動展開 `#live-leaderboard` 顯示完整名次

### 4.2 響應式規範

- 使用 `clamp()` 控制 panel 最小寬度（避免過小）
- `safe-area-inset-bottom` 處理手機底部安全區
- 小螢幕允許必要滾動，避免控制元件被瀏覽器工具列吃掉
- `overflow-wrap: anywhere` + `white-space: pre-line` 處理長 BLE 名稱

---

## 5) 視覺與互動樣式方法（CSS）

## 5.1 Token 化（在 `:root`）

- 主色、玩家色、發光色、文字色
- 間距/安全區變數（例如 `--panel-gap`, `--safe-bottom`）

## 5.2 狀態 class 約定

- `.hidden`：任何可切換可見性都用此 class
- `.grid-mode`：多人緊湊排版
- `.first-place`：第一名 panel 強調邊框/發光
- `.compact-end-controls`：結束控制列簡化

## 5.3 動畫策略

- 開始按鈕 pulse（吸引操作）
- 跳躍動畫（短、回彈）
- 獎盃 pop + glow（時間短，不影響判讀）

---

## 6) 設定畫面設計方法

## 6.1 設定項目

1. 連線模式：☁️ 雲端多人 / 🏠 本機單機（按鈕群組）
2. UI 版面配置：自動 / 水平並排 / 2×2 網格（按鈕群組）
3. 本機玩家人數：1 / 2 / 3 / 4（按鈕群組）
4. 遊戲時間：20~180 秒（滑桿）
5. 效能模式：自動 / 高畫質 / 流暢優先（按鈕群組）

## 6.2 UI 元件模式

- 模式／人數／版面選擇皆使用 `.mode-btn`（並保留隱藏 `<select>` 作語意備援）
- 時間滑桿即時顯示文案（例：`{value} 秒`）
- 右欄固定「簡易規則」，減少現場操作失誤

## 6.3 套用設定流程（建議）

1. 開啟設定前：`syncSettingsControls()` 把 UI 與內部 state 對齊
2. 點「套用」時：
   - 讀取控制值
   - 更新 `playMode / layoutMode / configuredDuration / targetPlayerCount / performanceMode`
   - 寫入 `localStorage` 並套用 UI 布局與效能設定
   - 更新 timer 顯示與開始按鈕狀態
3. 關閉設定 modal

---

## 7) 遊戲流程狀態機（UI 與按鈕控制核心）

建議維持：

- `SETUP`
- `WAIT_START`
- `COUNTDOWN`
- `PLAYING`
- `ENDED`

### 狀態與 UI 對應

- `SETUP`：等待足夠玩家連線；開始按鈕可隱藏或禁用
- `WAIT_START`：顯示 Ready Overlay 與玩家裝置名稱
- `COUNTDOWN`：倒數中，禁止重複觸發開始
- `PLAYING`：更新分數/速度/特效
- `ENDED`：
  - timer = `00`
  - 顯示中央控制列
  - 開始按鈕顯示「時間到」並停用
  - 保留所有玩家最終分數
  - 場內標記第一名（獎盃）
   - `winner-trophy` 放在 panel 的獨立圖層（非頭像圖層），避免遮住角色主體

---

## 8) BLE 與連線資訊顯示規範

1. 連上後 `ble-status` 顯示 **裝置名稱**（不是只顯示 P1/P2）
2. Ready 卡片同步顯示 `P{index}\n{name}`
3. 若未連線顯示本地化文案（例如「未連線」）
4. 禁止同一顆實體裝置重複綁定多個玩家

---

## 9) 多國語系（i18n）設計方法

## 9.1 架構

- `SUPPORTED_LOCALES` 管理語言清單
- `localeAliases` 處理語言代稱（如 `zh-hant` -> `zh-TW`）
- `messages[locale]` 建議分：
  - `meta`（標題、html lang）
  - `static`（固定 UI 文案）
  - `dynamic`（含參數文案）
  - `rules`（規則陣列）

## 9.2 API 約定

- `createI18n(initialLocale)`
- `t(key, params)` 支援 `{token}` 置換
- `getRules()` 回傳目前語言規則

## 9.3 實作要點

- `applyLocalizedTexts()` 一次套用整頁文案
- `document.documentElement.lang` 與 `document.title` 同步更新
- DOM 內文案不要硬編碼（尤其 modal/按鈕/提示）

### rules 陣列範例

在 `i18n.js` 的 `messages[locale].rules` 建議至少包含三項提示文字，其中第一項可為遊戲核心勝負判定說明：

```js
// 範例（四語）
messages['zh-TW'].rules = ['依設定顯示 P1 到 P4，玩家面板由左至右縱向排列。', '在時間內跳最多下的優勝。', '中央按鈕可重新開始或重新配對，不遮住各玩家成績。'];
messages['zh-CN'].rules = ['依设置显示 P1 到 P4，玩家面板由左至右纵向排列。', '在时间内跳最多下者获胜。', '中央按钮可重新开始或重新配对，不遮住各玩家成绩。'];
messages['ja'].rules = ['設定人数に応じて P1〜P4 を左から右へ縦パネルで表示します。', '時間内に最も多く跳んだプレイヤーが勝利します。', '中央ボタンで再プレイ／再ペアリングできます。スコア表示を邪魔しません。'];
messages['en'].rules = ['Show P1 to P4 from left to right as vertical player panels.', 'Player with the most jumps within the time wins.', 'Use the center buttons to play again or reconnect without blocking score viewing.'];
```

把規則文字集中在 `i18n.js` 可以確保設定面板、說明列印出來、或教學提示都一致。

---

## 10) 新遊戲複製流程（建議直接照做）

1. 複製 `index.html / game.css / game.js / gameLogic.js / i18n.js`
2. 改主題 token（顏色、字體、頭像來源）
3. 在 `gameLogic.js` 替換：
   - 玩家輸入來源
   - 計分規則
   - 第一名判定規則（若不同）
4. 在 `i18n.js` 補齊新文案 key（四語同時補）
5. 在 `game.js` 接上新裝置協定（若非 BLE）
6. 驗證以下場景：
   - 2/3/4 人切換
   - Ready/倒數/開始/結束流程
   - 第一名獎盃顯示
   - 設定套用後 UI 無錯位
   - 四語系文字都可正常顯示

---

## 11) 開發與維護檢查表（Checklist）

### UI

- [ ] 玩家面板 DOM 結構一致（P1~P4）
- [ ] `grid-mode` / `layout-grid` 不與 COUNT 或 `.player-core` 重疊
- [ ] BLE 名稱可換行，不會溢出
- [ ] 結束按鈕位於中央，不遮擋分數
- [ ] `winner-trophy` 放在面板層的 Speed 側，且不覆蓋 `.player-core` 與 COUNT 分數
- [ ] 房內超過 4 人時，`#live-leaderboard` 正確顯示完整名次

### 設定與連線

- [ ] 連線模式（雲端多人 / 本機單機）與 UI 版面配置可正常切換並持久化
- [ ] 人數切換會同步顯示/隱藏 panel 與註冊本地玩家
- [ ] 時間滑桿與顯示文案同步
- [ ] 套用後 start 狀態重算

### 邏輯

- [ ] 遊戲狀態機轉換正確
- [ ] 結束時保留分數並標記第一名
- [ ] 重開局時完整重置 round state

### i18n

- [ ] 所有可見字串有 key
- [ ] 四語系 key 完整對齊
- [ ] `meta.htmlLang` 與 `<html lang>` 一致

---

## 12) 版本建議

文件維護建議在每次重大改版後更新：

- 版面架構有變動（例如新增第 5 玩家、改為橫式）
- 設定項有增減（例如難度、回合數）
- 結算規則改動（例如改為前三名）
- 語系 key 變更

---

## 13) 命名與一致性規範（可直接沿用）

- 玩家級別 ID：`p{N}-*`
- class 狀態：`hidden`, `grid-mode`, `first-place`
- 動作函式命名：
  - `refresh*`：重算畫面/狀態
  - `apply*`：一次套用設定或樣式
  - `sync*`：UI 控制值與內部資料對齊
  - `resolve*`：純資料判斷

---

## 14) 本模板的核心一句話

**把「規則」與「畫面」拆開，把「文字」集中管理，把「狀態」明確化。**

這三件事做好，後續任何新遊戲都能快速改版、穩定交付。
