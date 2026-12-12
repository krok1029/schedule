# 設計指南

本文件集中設計相關規則。**四層架構、依賴方向與既有 coding style 已由使用者確認；本分支以 Auth 對齊實作。** 產品功能仍暫停，不開始 #25；本機與 CI 通過不代表雲端已部署。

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

## 分層架構（已確認）

採 Presentation／Application／Domain／Infrastructure，加上 Composition Root 組裝依賴；以功能在各層內組織，不為每個操作預建空殼 service／repository。架構取捨見 [ADR-0002](adr/0002-layered-architecture.md)。

| 層次 | 實際位置 | 責任與允許依賴 |
|---|---|---|
| Presentation | apps/web/src/presentation | React 畫面、互動、文案；呼叫 Application 公開 Interface，不碰 Supabase SDK |
| Application | packages/application | AuthSession 協調、輸入契約、錯誤代碼與 Ports；依賴 Domain，不依賴 React、Supabase 或平台時鐘 |
| Domain | packages/domain | 不變的身分模型、到期邊界規則；純 TypeScript，不依賴框架、平台或外層 |
| Infrastructure | packages/infrastructure | Supabase Adapter、公開連線設定驗證與系統時鐘；實作 Application Ports，不依賴 UI |
| Composition Root | apps/web/src/main.tsx、apps/web/src/app | 建立具體實作、注入時鐘／gateway／快取清理，連接 React providers 與畫面 |

```mermaid
flowchart BT
  P[Presentation] --> A[Application]
  A --> D[Domain]
  I[Infrastructure] --> A
  I --> D
  C[Composition Root] --> P
  C --> A
  C --> I
  I --> S[Supabase Auth / Data API]
  S --> DB[PostgreSQL constraints / RLS]
```

箭頭是程式依賴或外部呼叫；Application 執行外部操作時透過 Ports，由組裝入口注入 Adapter。Domain 與 Application 各自的 tsconfig 只使用 ES2022，不依賴 DOM／Node types。

### Interface 與 pattern 的使用條件

- Dependency Injection：AuthGateway、AuthClock 及清除帳戶快取的操作由入口注入，核心不建立 SDK 或讀取真實時鐘。
- Adapter：supabaseAuth 將 SDK 的使用者／錯誤轉成我們的 Identity／AuthFailureCode，SDK 型別不流入內層或畫面。
- Observer：AuthSession 提供 getSnapshot／subscribe，Presentation 以 useSyncExternalStore 訂閱，Application 不 import React。
- 狀態模型：AuthState 以 readonly discriminated union 區分 checking／signed-out／signed-in／error，signed-in 必有身分、error 必有錯誤代碼。
- 錯誤：Application 定義穩定代碼，Infrastructure 轉譯外部錯誤，Presentation 才轉換成使用者文案。未知錯誤不直接洩漏外部原始訊息。
- Repository、Strategy 等模式只在出現實際資料模型／多種演算法時採用。本次 Auth 不建立沒有實際用途的 Repository 或伺服器空殼。

Interface 包含型別、生命週期、失敗／重試與副作用語意。packages 透過 package exports 公開介面，呼叫端與測試使用公開入口；只有 build-time 公開 key 驗證另提供 infrastructure/public-config 子入口。AuthSession 服務現有客戶端登入生命週期，不冒充後端 HTTP middleware。

### 後端責任

後端仍為既定的 Supabase 託管 Auth、Data API 與 PostgreSQL；沒有新增 NestJS、常駐 API、付費服務或尚無功能的分層目錄。

- 既有 migration 保留且不重寫；資料表約束、Auth 所有權外鍵與 RLS 是後端強制規則，不由前端狀態代替。
- 託管 Auth 驗證身分／憑證，Supabase Adapter 只是客戶端連接方式。繞過 UI 直接呼叫資料 API，仍須被後端拒絕越權。
- tests/integration/supabase/schema.test.sql 用 Supabase CLI／pgTAP 驗證真實後端契約：RLS、匿名／一般帳號 grants、所有權及 cascade 外鍵、CRUD policies；整個測試 transaction rollback。
- 一般帳號整合測試另驗證讀改刪插入及偽造 owner 的拒絕，測後清理。正式主題表在相應票補齊契約、RLS 與必要交易，不能用 isolation_probe 取代未來表驗收。
- 未增加正式產品資料或雲端部署；後續真正需要伺服器端 Use Case 時沿用內層契約，在後端入口組裝適合該執行環境的 Adapter，不能把帶持久瀏覽器 session 的 client 當成共用伺服器使用者。

### 依賴限制

使用 Oxlint 原生 no-restricted-imports 依檔案範圍限制：Domain 不引用外層／平台，Application 不引用 Infrastructure／平台，Infrastructure 不引用 UI，Presentation 不引用具體基礎設施；產品碼不得反向引用 tests。使用 pnpm lint／pnpm check 驗證，不新增自訂依賴掃描器。這是既定 import 路徑規範，不是執行期安全沙箱；資料安全仍由後端控制。

packages/shared-input 保留手機骨架的舊輸入預覽用途，不把其 1–80 字預覽規則當成正式主題規則，也不為架構重整改變產品決策。

## 測試與 CI

| 驗證 | 位置／命令 |
|---|---|
| Domain 純規則、Application 流程／注入時鐘、Infrastructure 設定、既有 CLI 行為 | tests/unit、tests/integration/cli；pnpm test |
| 各層獨立型別與 import 方向 | pnpm typecheck:layers、pnpm lint |
| 真實 PostgreSQL 後端契約 | pnpm db:test-contract |
| 一般帳號／匿名／偽造所有權的權限 | pnpm db:verify-isolation |
| 真實瀏覽器登入、重開、登出及失敗 | pnpm test:web-auth |

Quality workflow 執行 pnpm check（包括各層型別與 native lint）；Integration tests workflow 在一次本機 Supabase 啟動後依序執行契約、兩次 RLS 及 Web Auth E2E，最後 always 清理。檢查身份保留 verify-isolation，避免任意更換既有 required check 名稱；新增 quality check 獨立呈現。

測試仍放根目錄 tests，依層與驗證種類組織，不與一般程式並排。Mock 遵守 Ports 的相同失敗語意；真實 Supabase／資料庫與 E2E 另外確認 Adapter 及後端契約。舊驗收紀錄是當時版本，現行操作查[本機開發](development.md)。Commit／PR 規範見[開發流程](workflow.md)。
