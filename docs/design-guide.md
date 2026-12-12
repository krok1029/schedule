# 設計指南

本文件集中設計相關規則。**既有底線與測試分離規則已確認；其餘功能目錄重整與 CI 規劃仍為待確認提案，尚未實作。** 確認前維持功能開發暫停，不因文件搬移就宣稱已完成架構整理。

## 已確認的底線

- SOLID：職責集中、依實際變化以組合擴充、替代實作遵守契約、小介面、業務邏輯與外部存取分離。不為套模式建立空殼層。
- 除測試與純樣式檔外，每個來源程式檔最多 600 行，空白與註解計入；601 行必須按責任拆分，不能改名或壓縮排版規避。
- TypeScript strict；外部未知輸入先驗證。Zod 不能取代資料庫約束、RLS 或原子寫入。
- React 處理畫面與表單，TanStack Query 管理遠端產品資料；查詢呼叫資料存取 Module，不在 JSX 散佈 Supabase 查詢。
- Supabase SDK 管理憑證保存與更新；Auth 管理驗證後的存取狀態。登出／帳戶切換清理快取，過時回應不得恢復舊資料。
- 資料庫 schema／RLS／RPC 由 migration 管理；多表原子操作交給交易／RPC。安全規則不能只在前端驗證。
- 前端僅公開 key。管理者 key 留在可信任環境，不進任何客戶端或前端 build env。
- 工具採維護中的相容穩定版本並鎖定；新增依賴要有需求及免費路徑，不因追新擴大範圍。

來源行數由 `pnpm check:lines` 驗證；拆分品質、循環依賴及 SOLID 需人工審查，不能只靠 lint 宣稱完成。測試、格式、型別與建置依[本機開發](development.md)執行。

## Coding style：優先採用既有工具規則（已確認）

- 可由現有 lint 規則檢查的事項，優先設定 Oxlint；排版與排序交給 Oxfmt。不另寫腳本或由 Agent 另外實作程式重複審核。
- 規則落地前先核對已安裝版本的支援及實際效果；例如大括號使用 Oxlint `curly`，多行排版交由 Oxfmt。
- 沒有現成規則時，先列明工具限制，再決定處理方式，不預設新增自訂檢查器。既有自訂品質腳本須依此原則檢視可否由現成規則取代，不逕自刪除保護。
- 規則檢查結果以工具實際輸出為準；Agent 不宣稱憑閱讀或自行產生的檢查程式等同既有 lint 保證。

## Coding style：格式與排序（已確認）

Oxfmt 版本依 package.json／lockfile 鎖定。根目錄 `.oxfmtrc.json` 明確啟用：

- `sortImports: true`：使用 Oxfmt 內建分組及升冪排序；副作用 import 沿用預設不重排。
- `sortTailwindcss`：啟用 class 排序，Tailwind v4 指向 `apps/web/src/styles.css`，使用專案的實際樣式來源。
- `pnpm format` 套用，`pnpm format:check` 驗證，設定檔本身也納入格式檢查。

其他格式選項目前沿用 Oxfmt 0.70.0 預設，不因開啟排序就視為已逐項確認；新增調整須明列。

React 元件檔名使用 PascalCase 並與元件名稱對齊（如 App.tsx、AuthScreen.tsx），現有元件檔已完成對齊。main.tsx 是啟動入口，不是元件定義檔；一般工具、Hook 與測試檔不因此一律改為 PascalCase。if 必須加大括號並展開多行，由下方 curly 規則與 Oxfmt 組合執行。

## Coding style：基礎 lint 規則（已確認並啟用）

在既有 correctness 群組與 typescript/no-explicit-any 之外，`.oxlintrc.json` 明確啟用以下五條 Error：

| 規則 | 設定／要求 |
|---|---|
| `curly` | `all`，if／else／迴圈等控制敘述一律有大括號；多行排版交給 Oxfmt |
| `eqeqeq` | `always`，使用嚴格相等／不相等比較 |
| `prefer-const` | 未重新賦值的變數使用 const |
| `react/rules-of-hooks` | Hook 必須在合法位置及順序呼叫，與既有 exhaustive-deps 分別檢查 |
| `typescript/consistent-type-imports` | `prefer: type-imports`，純型別匯入使用 type |

由 `pnpm lint` 原生執行，並透過 `pnpm check` 驗證；可以安全自動修正的內容使用 Oxlint --fix，再由 Oxfmt 排版。不為這些規則另寫檢查腳本或 Agent 審核程式。既有程式通過這五條規則，測試案例及功能契約保持原樣。

這批不啟用 no-console、禁止 non-null assertion 或 type-aware 模式；其他候選規則須另外確認。是否開啟 plugin 與是否啟用個別規則要分開核對，不能只列 plugin 就宣稱每條都在檢查。

## Coding style：測試與一般程式分開（已確認）

所有測試案例、測試執行設定、fixture／helper 與測試專用的資料庫驗證腳本集中於根目錄 `tests/`，不與 `apps/`、`packages/`、`scripts/` 的一般程式並排。

```text
tests/
  unit/web/auth/          Web Auth 狀態／驗證單元測試
  unit/shared-input/      共用輸入規則單元測試
  unit/scripts/           工具純規則單元測試
  integration/cli/        檔案、程序及 CLI 行為整合測試
  integration/supabase/   真實本機資料庫／RLS 驗證
  e2e/web/                Playwright 瀏覽器流程
  support/                測試專用 helper；有測資時放對應 fixtures 子目錄
  vitest.config.ts        Vitest 探索及執行設定
  playwright.config.ts    E2E 探索及執行設定
  tsconfig.json           測試 TypeScript 型別檢查
```

- Vitest 案例使用 `*.test.ts`／`*.test.mjs`；Playwright 使用 `*.e2e-spec.ts`。子目錄對應受測能力，依單元、CLI／資料整合、瀏覽器分工，不把需啟動資料庫的驗證混入預設 Vitest 探索。
- 測試可 import 正式 Module 的公開 Interface；正式程式不能反向 import 測試、測資或測試 helper。
- 通用格式／行數／目錄品質檢查與正式記帳 CLI 留在 `scripts/`；測試執行及測試支援程式放 `tests/`。不能把產品邏輯搬進 tests 來規避來源檔限制。
- `pnpm check:test-layout` 阻擋案例、測試設定或巢狀 tests／__tests__ 目錄流回一般程式區；也納入 `pnpm check`。
- `pnpm typecheck:tests` 單獨檢查搬離 src 的測試 TypeScript，也納入 `pnpm check`；lint／格式覆蓋整個 tests。
- 其他 coding style（命名、錯誤、函式與 import 寫法等）仍待逐項確認，本節不表示全部定稿。

## 架構 import 限制與 Quality CI

Oxlint 原生 `no-restricted-imports` 限制 Domain／Application／Infrastructure／Presentation 的依賴方向，且禁止產品程式引用 tests。設定見 `.oxlintrc.json`；不新增自訂掃描器。這是 import 路徑檢查，不能代替後端 RLS 或人工架構審查。

四層目錄由 #60 交付；在其合併前，對應路徑規則尚未覆蓋現有 Auth，因此本變更保持 draft，合併後須更新 main 並重新驗證。Quality workflow 執行 `pnpm check`；不啟動 Supabase，資料庫與 Web Auth E2E 保留於既有整合 workflow。

## 現有架構

目前 Web 入口在 `src/main.tsx`／`src/App.tsx`，Auth 在 `src/auth/`：畫面呼叫 AuthStore，AuthStore 透過 AuthGateway Interface 使用 Supabase Adapter。QueryClient 的清理依賴由 App 組裝。這是已存在的安排，不代表所有功能已依同一規範整理。

Interface 除型別外，也包含生命週期、輸入限制、錯誤、重試與副作用語意；需要替換行為的位置為 Seam，具體實作為 Adapter。應以小介面集中處理複雜度，避免讓呼叫者知道所有內部細節。

## 待確認：目錄與依賴方向

建議按功能組織的模組化 Web 應用：

```text
apps/web/src/app/             啟動、providers、入口與依賴組裝
apps/web/src/features/auth/   Auth 畫面、狀態協調與 Adapter
apps/web/src/features/topics/ 主題能力，依相應票建立
apps/web/src/shared/          已有跨功能需求的 UI／無業務工具
packages/                    有實際跨平台需求才抽取的共用 Module
supabase/migrations/          約束、RLS 與必要 RPC
scripts/                     開發及本機驗證命令
tests/                       已確認獨立的測試區，細分見上方
```

- App 組裝具體依賴；畫面 → 功能的公開 Interface → 必要協調／資料存取 Adapter → Supabase。
- 純領域規則不依賴 React、Supabase 或 Node。核心需要替換／測試的時間、儲存、外部存取以明確 Seam 注入。
- 功能之間不深層 import 彼此內部檔案；shared 不反向依賴功能，產品前端不 import 開發腳本。
- 先讓功能內聚；真的跨平台共用才抽 packages，不預建空套件。簡單操作不強制穿過多層轉呼叫。
- 先列現有 Auth 需要對齊的具體差異及測試，再做獨立修正；不以套架構為由整包重寫。

## 測試分工與 CI 提案

| 類型 | 驗證什麼 | 現行命令 |
|---|---|---|
| 單元／本機 CLI 整合 | 輸入、狀態轉移、過期、競態與程序／檔案行為 | `pnpm test`（Vitest） |
| 資料整合 | 一般帳號及匿名是否受 RLS／約束保護 | `pnpm db:verify-isolation` |
| Web E2E | 真實瀏覽器登入、恢復、登出及錯誤提示 | `pnpm test:web-auth`（Playwright） |
| 品質與建置 | 行數、格式、lint、型別及產物 | `pnpm check`，包含單元測試 |

目前 RLS 與 Web Auth E2E 共用 `Local data isolation / verify-isolation`；技術可共用 Supabase，名稱卻無法描述完整責任。建議改為 `Integration tests / supabase-integration`，分別標示 RLS 與 Web Auth 步驟；`Quality` 執行 `pnpm check` 已由 #59 加入；整合 workflow 的更名與 SQL 契約另由 #58 交付，job 名稱保留 verify-isolation。

同 job 共用啟動可節省時間；跨 job 不共享同一本機服務，拆 jobs 往往要各自啟動。未來需要獨立 check 或觸發條件再拆，不為分類而重複昂貴啟動。測試看可觀察行為及失敗模式，不只重述實作；Mock 不得比真實契約寬鬆。

重大且有實際取捨的決策放 [ADR](adr/0001-supabase-free-backend.md)；小實作不各開一份設計文件。Commit／PR 規範統一見[開發流程](workflow.md)。
