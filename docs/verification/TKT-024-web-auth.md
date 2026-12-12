# TKT-024 Web 登入與資料權限

日期：2026-12-12（Asia/Taipei）。Ticket [#41](https://github.com/krok1029/schedule/issues/41)，Parent [#6](https://github.com/krok1029/schedule/issues/6)，依 Q18–Q20 實作。基線 ec8ecd8，分支 ticket/41-web-auth；前置 Spec #5 已獨立完成整體驗收並關閉，#4／#10 已完成。

## 行為與責任

- 僅 Email／密碼登入與目前瀏覽器登出；沒有公開註冊、忘記密碼或 OAuth 頁面。帳號與密碼由管理者在 Supabase Dashboard 管理。
- Supabase SDK 持久保存 session 並管理 refresh。啟動、重新聚焦、Auth 事件及到期時重新核對；本機儲存值不直接視為已驗證帳戶，須經 getUser 成功才顯示受保護工作區。
- 驗證中或失敗先關閉工作區；驗證成功前不顯示 Email 等受保護內容。錯誤帳密、連線／驗證失敗與嘗試過多有提示；密碼提交後清空，不寫日誌或 Query cache。
- AuthStore 管理狀態、過期計時與丟棄過時回應；Supabase adapter 負責外部驗證、錯誤轉譯；畫面只處理顯示與輸入。登出及帳戶變化清除 Query cache。沒有新增路由或產品資料表，後續工作區入口可接在同一 guard 內。
- 前端僅讀 VITE_SUPABASE_URL／VITE_SUPABASE_PUBLISHABLE_KEY；接受 publishable 或舊 anon JWT，拒絕 secret／service_role 及非 loopback HTTP，且 Vite 啟動／建置前拒絕非公開金鑰，避免誤打包。測試用 admin key 只存在 Node 本機測試程序，從不傳入 Vite 環境或前端。

## 本機環境與可重現命令

Node v24.21.0、pnpm 10.17.0、Playwright 1.66.0、獨立 Chrome 測試程序、本機 Docker Supabase。新增 Playwright 符合既定工具鏈並鎖版本；不用付費服務。測試不使用使用者 Chrome profile。

1. Docker 啟動後 `pnpm db:start`，必要時 `pnpm exec supabase migration up`。
2. `pnpm db:verify-isolation`：一般帳號與匿名權限整合驗證。
3. `pnpm test:web-auth`：自動從本機 Supabase 取得 public key 啟動獨立 Vite 4173，建立臨時管理者預建帳號後測試，最後刪除；要求本機已安裝 Chrome。端點限制為 loopback，不操作雲端或既有使用者。
4. `pnpm check`：來源行數、格式、lint、Web／手機型別、Vitest、網頁建置與 Android bundle。瀏覽器測試另由上述命令執行；既有 PR CI 亦已加入 browser 驗證。

Auth 全域 enable_signup=false。實測發現把 auth.email.enable_signup 也設 false 會停用 Email provider，連既有帳號都無法登入；因此保留 Email provider，由全域設定拒絕公開註冊。保留本機資料重啟後，Auth settings 實際回傳 disable_signup=true／external.email=true，公開 signUp 回傳 signup_disabled。

## 驗收證據

| #41 AC | 證據 |
|---|---|
| 預建帳號登入／登出，無註冊及忘記密碼頁面 | Playwright 以 Admin createUser（本機 Dashboard 相同管理者 Auth 能力）預建臨時帳號，使用一般登入表單成功進入工作區；登出後重新整理仍拒絕工作區；公開 signUp 被伺服器拒絕 |
| 重開瀏覽器恢復／失效拒絕 | 保留瀏覽器 storageState 於測試記憶體，啟動全新 Chrome 程序後經真實 Auth 再驗證並恢復 session；401 憑證拒絕情境關閉工作區；Vitest 覆蓋真實時鐘可控的過期檢查與 SIGNED_OUT 事件 |
| 錯誤帳密及網路失敗提示 | 真實錯誤密碼回覆；token 請求模擬網路失敗，清楚提示且無工作區；解除攔截後可成功登入。未將模擬 401 說成雲端撤銷測試 |
| 一般帳號 RLS／無前端 service role | 本機真實 isolation_probe 表：A/B 各自讀寫、重登；跨帳號讀改刪插入與匿名讀改刪插入均拒絕，測後刪除帳號並核對資料清除。正式主題表仍由 #25 等票建立 RLS |

`pnpm test:web-auth`：2/2 通過，包含真實登入與恢復流程。`pnpm db:verify-isolation`：退出碼 0，新增匿名拒絕後完整雙帳號流程通過。Vitest 增加 8 項驗證：驗證完成前關閉存取、登出快取清除、登出後舊請求不能恢復登入、網路失敗關閉存取／重試、帳號切換、憑證失效與計時、登入失敗、公開設定／登入輸入邊界。最終 `pnpm check` 退出碼 0：8 個測試檔／41 項測試、22 個來源檔行數、格式、lint、Web／手機型別、網頁建置與 Android bundle 全部通過。Android bundle 不等於真機驗收。

## 限制與部署核對

本票實際驗收對象為本機 Supabase。沒有雲端專案的設定／憑證，不假稱已修改雲端 Dashboard、部署或驗證雲端資料。正式部署前依 README 在目標雲端停用新使用者註冊、保留 Email provider、確認 RLS migration，並使用管理者預建帳號實測。雲端設定不會因修改本機 TOML 自動同步。

前端 guard 是顯示與狀態控制，資料安全仍依 Supabase RLS。Auth access token 在到期前的撤銷行為依 Supabase 語意；不宣稱單一瀏覽器登出會即時撤銷所有已發出的 JWT。此票不新增正式產品資料、不開始 #25、不自動合併或關閉父 #6。


## 審查與交付

人工對照 #41 與 Q18–Q20、完整 diff 及實際測試輸出：UI、狀態、外部 Auth adapter 職責分離，無循環依賴；來源檔均小於 600 行；登出及驗證失敗不保留受保護顯示；無前端管理者金鑰。CI 延用既有本機 Supabase job，新增瀏覽器驗證，不建立第二套付費或雲端環境。

開發過程修正 strict optional 型別不相容、Email provider 設定與 Playwright testMatch；每項依實際錯誤修正，沒有降低驗收條件。完整檢查與兩項 E2E 已通過，正式讀值見下方；提交與 PR 由本文件所屬提交清單追溯。


## 用量紀錄

正式帳本沿用同一 `.agent/weekly-usage.json`，limitId=codex、windowDurationMins=10080、resetsAt=1797660088。2026-12-12T08:03:15.247548+00:00 start 的週 usedPercent=3、累計扣帳 1；08:05:54 與 08:07:55 checkpoint 均為 3；08:10:30 checkpoint 為 4，累計扣帳 2。來源為 Codex App Server account/rateLimits/read，讀值差額全數保守計入本專案，未扣猜測的其他工作用量。交付 end 的最後讀值保存正式本機帳本並列 PR／交付摘要，不把此文件當第二份可寫帳本。舊週未知用量維持未知。

建置保護另以合成 sb_secret 值實際執行建置，確認在打包前失敗且錯誤不輸出金鑰；正常最終 `pnpm check` 與 2/2 真實瀏覽器 E2E 再次通過。
