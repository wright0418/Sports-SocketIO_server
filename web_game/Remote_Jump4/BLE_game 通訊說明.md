# Jump Game BLE 通訊協定說明

本文件說明「跨域跳繩大亂鬥」網頁與跳繩硬體設備之間的藍牙低功耗 (BLE) 通訊規範。

## 1. 藍牙連線資訊 (UUID)

- **Service UUID**: `524cacc0-3c17-d293-8e48-14fe2e4da212`
- **TX Characteristic (接收通知)**: `0000d002-0000-1000-8000-00805f9b34fb` (Notify)
- **RX Characteristic (發送指令)**: `0000d001-0000-1000-8000-00805f9b34fb` (Write Without Response)

> [!NOTE]
> 網頁端具備 **UUID 自動校正功能**。連接時會根據特徵值的屬性 (Notify/Write) 自動判斷傳輸方向，若 UUID 定義相反亦可自動調整。

---

## 2. 網頁發送指令 (從網頁到設備)

所有指令皆須以 `\r\n` (CRLF) 作為結尾。

| 指令內容 | 觸發時機 | 預期行為 |
| :--- | :--- | :--- |
| `Reset\r\n` | 遊戲倒數開始前 | 設備計數器歸零，並準備開始。 |
| `get cycle\r\n` | 倒數結束 (正式開始) | 設備發出啟動聲響，並開始偵測跳繩並回傳數據。 |
| `set end\r\n` | 遊戲結束 (有人獲勝) | 設備停止計數。 |

---

## 3. 設備回傳數據 (從設備到網頁)

設備會透過 TX 特徵值傳送字串數據。檔案結尾通常包含 `\n`。

### 格式 A：總數回傳 (主要)
格式：`send,N\n`
- `N` 為設備自本次 `Reset` 以來的**累計跳繩次數**。
- **處理邏輯**：網頁會比對收到的 `N` 與上次紀錄的總數，計算差值來增加遊戲中的進度。

### 格式 B：單次觸發 (相容)
格式：`JUMP\n`
- 網頁收到此字串時，該玩家進度直接 +1。

---

## 4. 實作細節提醒

1. **連線穩定性**：寫入指令建議使用 `writeValueWithoutResponse` 以獲得較佳的傳輸效率。
2. **Buffer 處理**：網頁端會累積接收到的字元片段，直到遇見換行符號 `\n` 才進行字串解析。
3. **音效限制**：由於瀏覽器安全政策，首次發送 `Reset` 指令（及網頁端蜂鳴音）前，使用者必須先與網頁產生互動（如點擊「開始遊戲」或「連線大廳」按鈕）。

---

## 5. 雲端多人連線與 Socket.IO 整合（EduSports Game Server）

本遊戲支援與獨立部署的 EduSports Game Server（預設 `https://ridgerealm.com/games-server`）跨網域連線，並對接 `multiplayer` 遊戲模式：

1. **動態載入 SDK**：由 `networkClient.js` 自動從設定的 `${serverUrl}/sdk/edusports-sdk.global.js` 載入 `@edusports/sdk`，不需與 Game Server 同機部署。
2. **BLE 指令與伺服器同步時機**：
   - 收到 `match:countdown` 時：網頁對所有已連線的本地 BLE 設備發送 `Reset\r\n`，並以 `sdk.getServerNow()` 同步倒數。
   - 收到 `match:start` 時：網頁發送 `get cycle\r\n`，並依 `endsAt` 同步剩餘時間。
   - 比賽進行中（`PLAYING`）：每次收到 BLE `send,N` 或 `JUMP` 時，透過 `sdk.emitPlayerTick(playerId, 'jump:tick', { totalJumps, rpm, energy })` 以 200ms 節流上傳至伺服器（由伺服器依 `totalJumps` 權威計算差值，確保節流合併零漏算）；同時訂閱 `score:broadcast`（4Hz）更新遠端玩家畫面與排行榜。
   - 收到 `match:finish` / `match:result` 時：網頁對本地 BLE 設備發送 `set end\r\n`，並標記第一名獎盃；房主點擊「再玩一次」可呼叫 `sdk.resetRoom()` 保留 BLE 連線直接開新局。
