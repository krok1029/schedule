# TKT-017 監看式帳本演練

日期：2026-12-12（台灣）。Issue：[#23](https://github.com/krok1029/schedule/issues/23)，父 spec #5；依賴 #7 已關閉、PR #31 已於 2026-10-10 合併，基線 commit b04bc32。驗收涵蓋本機監看式帳本，沒有硬性模型呼叫閘門、並行鎖或自動換週。

## 真實用量與既有帳本核對

環境 Node v24.21.0、pnpm 10.17.0，透過已登入的 Codex App Server stdio initialize／initialized／account/rateLimits/read 讀取 `rateLimitsByLimitId.codex`，依 10080 分鐘辨識週窗口。未保存完整帳戶 JSON、憑證或私人帳戶識別；原始最小快照與正式帳本留於被 Git 忽略的 `.agent/`。

- 週額度識別 codex，resetsAt=1797660088（2026-12-19 14:01:28 +08:00）。
- 既有 TKT-017 start：2026-12-12T07:32:44.128Z，週 usedPercent=0。
- 恢復核對讀值：週 usedPercent=1、300 分鐘窗口 usedPercent=5；同週同額度，以 end 結算既有區間，累計保守扣帳 1 個百分點，退出碼 0。
- 本次驗收 start：2026-12-12T07:42:00.188089+00:00，週 usedPercent=1，沿用原帳本，累計仍為 1；未將閒置差額計入。

- 驗收／審查 checkpoint：2026-12-12T07:43:50.744263+00:00 與 2026-12-12T07:46:07.252178+00:00，週 usedPercent 均為 1，累計維持 1。
- 最終 end：2026-12-12T07:46:27.204527+00:00，週 usedPercent=1，累計 1 個百分點，active=false、status=monitored_only，退出碼 0。讀值未增加不代表沒有消耗；後續若發現延遲更新仍須核對。

舊 TKT-002 帳本已由先前操作封存：原週 resetsAt=1791948609、active=true、最後值 34、已知扣帳 3。另有舊核對紀錄指出曾讀到 35，但其週期已變更，缺少足以完整結算舊區間的讀值；封存不等於結清，未知部分仍保留未知，不轉嫁為現週扣帳或當成零。更早 resetsAt=1791071949 的帳本已 end、累計 25，保留原檔。

## 隔離 CLI 驗收

新增 `scripts/record-budget.test.mjs`，從真實 CLI 與完整政策設定複製至 mkdtemp 目錄，每一步以新 Node 子程序執行，最後清除隔離資料。模擬任務統一為 TKT-017，與正式帳本分離。

| 案例 | 預期退出碼與結果 |
|---|---|
| start 10 → review checkpoint 15 | 0；累計 5，active |
| 重複 start | 1；帳本位元組不變 |
| null／缺漏、下降、換週、額度變更 | 各 1；帳本位元組不變 |
| retry 16 → 模擬 subagent 17 | 各 0；同一帳本累計 6 → 7 |
| end 18 → 閒置後 start 25 | 各 0；累計維持 8，暫停／恢復成立 |
| 已 end 再 checkpoint | 1；帳本不變 |
| checkpoint 45 → end 45 | 各 2；累計 28，先 active 後結束 |
| 28 點後 start | 1；帳本不變 |
| 獨立近耗盡案例 start 98 | 1；不建立帳本 |
| start 97 → checkpoint 98 → end 98 | 0 → 2 → 2；累計 0 → 1 → 1 |

每個成功寫入亦核對 taskId、active 與累計；每個退出碼 1 都比對帳本寫入前後位元組。審查／重試／子 agent 是隔離讀值情境，沒有啟動額外模型或宣稱已實作多 agent 強制記帳。正式驗收與本次人工審查則維持同一個真實區間。

## 驗證與限制

隔離測試命令 `pnpm exec vitest run scripts/record-budget.test.mjs` 通過。`pnpm check` 最終退出碼 0：16 個來源程式檔行數、26 個檔案格式、lint、網頁與手機型別、5 個測試檔／32 項測試、Vite 網頁建置、Metro Android bundle 均通過。Android bundle 不代表重新執行裝置安裝驗收。

第一次完整檢查於建置發現本機 apps/web/node_modules/.bin/vite 殘留舊 peer 路徑（@types/node 26.6.3）；一般 frozen install 未修復。以 `pnpm install --frozen-lockfile --force` 重建鎖定依賴並移走殘留 shim 後，正式入口使用根目錄鎖定的 Vite，完整檢查通過；manifest 與 lockfile 均無變更。本票不變更生產記帳邏輯；測試負責 CLI 整合，policy 負責計算，CLI 負責持久化，未新增抽象或循環依賴。測試檔適用行數例外，既有來源檔維持 600 行內。

比例可能有精度與更新延遲，區間內其他工作的增加也保守計入；因此不宣稱精確用量或硬性上限。未開始 #24、未自動合併或關閉 #23，父 spec 仍需整體驗收。
