# TKT-018 中斷、停止與恢復驗收

日期：2026-12-12（Asia/Taipei）。Ticket [#24](https://github.com/krok1029/schedule/issues/24)，父 Spec [#5](https://github.com/krok1029/schedule/issues/5)。基線 d1eec45，分支 ticket/24-stop-resume；依賴 #23 已透過 PR #46 合併並關閉。#23 四項核取方塊已依已合併 TKT-017 驗收紀錄同步，不重跑其演練。

## 範圍與實際演練

本票交付有人監看的交接步驟與可重現隔離演練，不新增正式自動化執行器。`scripts/stop-resume.test.mjs` 在 mkdtemp 建立獨立 Git 倉庫與 baseline commit，將測試 worker 寫入暫存目錄，再使用多個真實 Node 子程序執行。所有模擬副作用僅為該目錄內的 receipt 檔案；不操作使用者資料或建立額外遠端 issue／PR。

| 操作 | 實際結果／斷言 |
|---|---|
| 保存 handoff 後完成 operation-a，再以 SIGKILL 結束子程序 | signal=SIGKILL；handoff 含 taskId、branch、commit、completed、attempts、nextStep；實際 A receipt 存在但 completed 尚未更新 |
| 監看者補存失敗原因 | 保存 SIGKILL 發生於副作用後、交接更新前的原因；沒有假稱已處理未知副作用 |
| 新程序恢復 | 核對分支與 commit，讀取 A receipt 後跳過 A，接續 B；exit=0，completed=[A,B] |
| 再次恢復 | exit=0；A／B receipt 不重寫；操作使用 exclusive-create，重送將失敗 |
| elapsedMs=3600000 | exit=2；保存 60-minute limit，A receipt 不變、B 尚未建立 |
| charged=28、accountUsed=98、usageKnown=false | 各 exit=2；保存 budget stop，A receipt 不變、B 尚未建立 |
| 同一可控失敗連續三次修正無進展 | exit=17、17、2，attempts=1、2、3；之後 resume 仍 exit=2 並保存原因 |
| 保存後改變隔離 Git commit | exit=3，保存 version mismatch，拒絕盲目恢復 |

這裡時間與用量門檻採可控輸入，沒有真的消耗 28 點或等待 60 分鐘，也沒有聲稱平台會強制終止 agent。SIGKILL 是真實子程序中斷；停止決策是演練 worker 的行為，用於示範監看者依交接規則應做的操作，不是正式 CLI 已具有任務執行管制。真實外部服務是否完成必須核對其自身結果，檔案 receipt 不代表所有 API 都有 exactly-once 保證。

隔離測試結束會清理暫存倉庫；保留於 Git 的測試、案例表與實際命令結果可供重跑核對，正式帳本與最小快照留在本機 `.agent/`。

## 真實帳本與本批版本

本批 Node v24.21.0、pnpm 10.17.0；正式用量來源為已登入 Codex App Server 的 account/rateLimits/read，按 rateLimitsByLimitId.codex 的 10080 分鐘週窗口記帳，resetsAt=1797660088。

- 2026-12-12T07:55:00.630776+00:00 start：usedPercent=2，沿用正式帳本、累計保守扣帳仍為 1；已 end 的閒置差額不扣帳。
- 2026-12-12T07:56:04.980333+00:00 checkpoint：usedPercent=2，chargedDelta=0。
- 2026-12-12T07:57:15.168883+00:00 checkpoint：usedPercent=2，chargedDelta=0。
- 2026-12-12T07:57:47.886161+00:00 end：usedPercent=2，chargedDelta=0。
- 最終累計保守扣帳 1 個百分點，active=false、status=monitored_only，end 退出碼 0；未增加的讀值不代表免費，仍保留精度與延遲限制。
- 舊週 TKT-002 跨週未結算仍為未知，不清空或修改舊帳來通過本票。

任務分支與實際提交由本文件所屬 PR 的 commit 清單核對，避免在提交內填入尚未生成的自引用 SHA。演練交接中的 commit 則是實際隔離 Git baseline 的 SHA，恢復程序會與 git rev-parse HEAD 比對。

## AC 與 Spec #5 對照

- Ticket AC 1：隔離 handoff 保存任務、分支、commit、完成狀態、失敗、次數與下一步；規範要求真實任務亦保存同樣欄位。
- Ticket AC 2：真實 SIGKILL 後換程序恢復，核對 Git 與 receipt，完成未完成操作且不重送已完成副作用。
- Ticket AC 3：可控時間、三次修正、預算條件均保存退出；真實執行仍維持單批 60 分鐘及共用 28／30 點政策。
- Ticket AC 4：全部副作用隔離，沒有建立無人值守執行器，測試與本紀錄同 PR 交付。

Spec #5 整體驗收可沿用 #7／#8 真實交付關係及 #23 PR #46 的用量證據，並以本票覆蓋 AC-03；本票合併前，AC-04 與 spec 結案仍待使用者合併及整體核對。此 PR 僅關聯關閉 #24，不關閉父 Spec #5，不提前開始 #41。

## 最終檢查與審查

`pnpm exec vitest run scripts/stop-resume.test.mjs` 退出碼 0；`pnpm check` 在最終測試版本退出碼 0，6 個測試檔／33 項測試通過。行數檢查（16 個來源檔）、格式、lint、Web／手機型別、Vite 網頁建置與 Android bundle 均通過；不把 Android bundle 當真機驗收。原始完整輸出留於本機暫存紀錄，文件列實際命令與結果供重跑。

人工逐項對照 #24 正文與 diff：測試僅負責隔離演練，正式 policy／CLI 職責與依賴方向未變，未引入套件、產品規則或 runner。測試 137 行，屬測試行數例外。審查時將時間／預算停止案例移至 B 尚未執行時，補證停止後未建立 B；修改後重跑隔離測試與完整檢查皆通過。
