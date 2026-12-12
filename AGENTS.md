# Schedule Agent 入口

本檔適用全儲存庫。使用者最新指示優先。**目前功能開發暫停；四層 Auth、後端契約與架構 lint／CI 已合併；現行架構依文件入口閱讀，不開始 #25。**

## 開工只讀必要內容

1. [README](README.md)：目前狀態及閱讀入口。
2. [領域詞彙](CONTEXT.md)、當前 GitHub ticket 與父 spec 的完整正文／comments。
3. 修改程式前讀[架構與開發參考](docs/architecture.md)及[設計指南](docs/design-guide.md)；環境與命令查[本機開發](docs/development.md)，交付查[開發流程](docs/workflow.md)，記帳查[預算](docs/agent-budget.md)。

已發布規格以 GitHub 為正式來源；歷史封存及驗收紀錄不是現行產品契約。2026-12-05 起以 [Spec #6](https://github.com/krok1029/schedule/issues/6) 取代舊核心流程，Q01–Q20 及拆票順序見正文；不沿用手填分鐘、強制補記、下一步欄位或 Google OAuth 首發方向。

## 工作與授權

- Repository：https://github.com/krok1029/schedule；tracker 使用 gh，讀完整正文／標籤／comments，審查 PR 另讀實際 diff。
- Ready 前核對 spec／AC、真實 issue、已合併且驗證通過的依賴、環境及預算；一次一票、一分支、一交付 PR。不把父 spec 當實作票。
- 功能、必要文件與當前版本驗證在同一 PR。Repo 已確認後，既定票的分支 push／PR 可執行；使用者決定 merge／發布，不啟動無人值守。
- 合併後核對 ticket 關閉再 Done；spec／milestone 另做整體驗收。合併後實際問題另追蹤，不為補寫驗收另開文件 PR 或固定重跑整套。
- Commit 依內聚目的拆分並具名，相關實作／測試一起；避免可獨立理解的變更全部集中單一提交。
- 每批最多 60 分鐘、同一失敗最多三次有依據修正；所有規劃／實作／審查／重試共用週上限 30 個百分點，28 點停止新輪次。監看式帳本不是硬性呼叫限制，不能假稱已啟用。
- 正式拆票依已指定 `grill-with-docs`（grilling＋domain-modeling）→ `to-spec` → `to-tickets`；先讀技能，不以手寫模板代替；提問使用選項、建議排第一，沿用已定決策。

## 必須遵守

- SOLID、職責集中、小 Interface、清楚依賴方向，按需求抽象，不建空殼層。
- 除測試與純樣式檔外，來源程式檔最多 600 行，空白與註解計入；第 601 行拆分，不以壓縮排版、改名或循環切片規避。
- 測試案例、設定、fixture／helper 與測試專用驗證入口集中根目錄 tests，不與一般程式並排；遷移時同步探索、型別、lint／格式及執行路徑。
- TypeScript strict；外部輸入驗證，資料安全由 RLS／約束／交易保障。Web 預設 React、Tailwind、Zod、TanStack Query；手機 Expo／Metro。
- 工具依實際需求採維護中的相容穩定版本並鎖定；服務不付費、不買 credits、不自行升級。
- 保留無關變更；依當前版本執行適用格式、lint、型別、測試與建置，記錄實際結果；不降低驗收或跳過失敗測試。
- `pnpm check` 是本機統一品質入口；資料庫、瀏覽器與真機驗證另查實際範圍，不把本機通過當全平台已驗證。

## 文件與操作設定

只維護一份規則正文，按需使用[文件入口](docs/README.md)。新詞彙確認後寫 CONTEXT.md；有真實重大取捨才寫 ADR。已確認的四層依賴與原生 lint 限制依[架構與開發參考](docs/architecture.md)；尚未細化的產品功能不因重構而自動授權。

Agent 細節：[Issue tracker](docs/agents/issue-tracker.md)、[triage labels](docs/agents/triage-labels.md)、[domain docs](docs/agents/domain.md)。已發布票的舊對照僅見[封存索引](docs/archive/planning/ticket-index.md)，不要雙邊維護進度。

## Repo Skill

開始新增、修改或重構產品功能及跨套件介面前，先讀取並套用 [schedule-development](.agents/skills/schedule-development/SKILL.md)，不需要使用者每次重複指定。純 PR 審查、Git 或文件任務不自動套用；使用者明確要求時仍可讀取相關內容。Skill 提供開發步驟與正反範例，正式架構、coding style 與交付規則仍以現行指南為準，不因此啟動暫停的功能開發。
