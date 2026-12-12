# 設計指南

本文件集中設計相關規則。**四層架構、依賴方向與既有 coding style 已由使用者確認；已以 Auth 落地並合併。** 本機與 CI 通過不代表雲端已部署。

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

## Web 元件與 Hook

依[依賴注入規則](architecture.md#web-功能的依賴注入)，同一功能放在 `presentation/<功能>/`。元件使用 PascalCase.tsx，功能 Hook 使用 use-小寫連字號.ts，匯出 use 開頭的 camelCase 函式。例如 topics/TopicList.tsx 搭配 topics/use-topic-list.ts。純展示元件不用另建 Hook。

Oxlint 限制 presentation 下的 TSX 直接匯入 Application、application-context、TanStack 及既有的跨層禁用路徑。新增 override 時須保留原有禁用清單。審查時另查服務是否透過 Props、轉匯出或一般工具繞過邊界，以及帳號快取鍵和訂閱清理是否正確。

## Coding style：基礎 lint 規則（已確認並啟用）

在既有 correctness 群組與 typescript/no-explicit-any 之外，`.oxlintrc.json` 明確啟用以下規則，違規時視為錯誤：

| 規則                                 | 設定／要求                                                       |
| ------------------------------------ | ---------------------------------------------------------------- |
| `import/newline-after-import`        | 最後一個 import 後恰好空一行，後接註解也適用。匯入排序交給 Oxfmt |
| `curly`                              | `all`，if／else／迴圈等控制敘述一律有大括號；多行排版交給 Oxfmt  |
| `eqeqeq`                             | `always`，使用嚴格相等／不相等比較                               |
| `prefer-const`                       | 未重新賦值的變數使用 const                                       |
| `react/rules-of-hooks`               | Hook 必須在合法位置及順序呼叫，與既有 exhaustive-deps 分別檢查   |
| `typescript/consistent-type-imports` | `prefer: type-imports`，純型別匯入使用 type                      |

由 `pnpm lint` 原生執行，並透過 `pnpm check` 驗證；可以安全自動修正的內容使用 Oxlint --fix，再由 Oxfmt 排版。不為這些規則另寫檢查腳本或 Agent 審核程式。

這批不啟用 no-console、禁止 non-null assertion 或 type-aware 模式；其他候選規則須另外確認。是否開啟 plugin 與是否啟用個別規則要分開核對，不能只列 plugin 就宣稱每條都在檢查。

## Coding style：測試與一般程式分開（已確認）

所有測試案例、測試執行設定、fixture／helper 與測試專用的資料庫驗證腳本集中於根目錄 `tests/`，不與 `apps/`、`packages/`、`scripts/` 的一般程式並排。

```text
tests/
  unit/domain/            身分模型與到期純規則
  unit/application/       Auth 流程、輸入、時鐘與競態
  unit/infrastructure/    Supabase Adapter、設定與錯誤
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
- `pnpm check:test-layout` 阻擋案例、測試設定或巢狀 tests／**tests** 目錄流回一般程式區；也納入 `pnpm check`。
- `pnpm typecheck:tests` 單獨檢查搬離 src 的測試 TypeScript，也納入 `pnpm check`；lint／格式覆蓋整個 tests。
- 其他 coding style（命名、錯誤、函式與 import 寫法等）仍待逐項確認，本節不表示全部定稿。

## 架構與測試責任

系統邊界、四層責任、依賴方向、實際目錄、Auth 流程、後端信任邊界、新功能放置方式與測試／CI 對照，統一維護在[架構與開發參考](architecture.md)。本文件維護 coding style 與測試組織規則，不重複架構正文。
