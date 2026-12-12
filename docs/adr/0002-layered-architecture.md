# ADR-0002：四層架構與託管後端

日期：2026-12-12。狀態：使用者已確認，實作已由 PR #60／#61／#62 合併交付。延續 ADR-0001 的 Supabase 與零新增服務費限制。

## 問題

Auth 原先混合平台存取、狀態協調、時鐘與文案；只有檔案分工不足以形成可維護的系統架構。使用者要求前後端有一致分層，並合理使用 pattern 維持可讀性與擴充性。

## 選項與決定

- 只按功能放檔案：改動較少，但無法清楚限制平台依賴及跨端共用責任。
- 完整自建 API／每個操作多層 class：可能提供獨立部署，卻新增維運與空殼抽象，目前沒有對應需求。
- **採用四層與 Ports／Adapters**：Domain 純規則、Application 協調／契約、Infrastructure 外部存取、Presentation 互動／文案，由 Composition Root 注入實作。以實際 Auth 功能落地，不預建未交付能力。

後端保留託管 Auth、Data API 與 PostgreSQL／RLS；不把前端 Use Case 當成後端權限控制，不搬動已套用 migration。既有一般帳號 API 驗證持續檢查資料隔離；SQL 契約與偽造所有權案例已由 #58／PR #61 交付。

## 取捨與後果

增加三個 private workspace 套件與明確公開入口，代價是需維護 package exports／各層型別設定；換取平台獨立、測試替身可注入、外部 SDK 與文案不洩漏內層。使用既有 pnpm／TypeScript，沒有新增第三方依賴；Oxlint 分層限制與 Quality CI 已由 #59／PR #62 交付。

不承諾所有情境都需要 Repository／Strategy；只有實際變化或業務資料存取需要時才加。時鐘在 Infrastructure、失敗代碼在 Application、使用者文字在 Presentation；Domain 不取得系統環境。

若未來需要私密憑證、跨服務原子協調或獨立伺服器，另評估後端入口與部署方式；保留內層契約，對執行環境新增適合的 Adapter。實際目錄、依賴及測試入口只維護於[架構與開發參考](../architecture.md)。
