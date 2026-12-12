# 本機開發

## 環境

以 `.nvmrc`、`package.json`、`pnpm-lock.yaml` 為實際版本來源：Node 24、pnpm 10.17.0。Web 使用 React／Vite／Tailwind，驗證用 Zod，遠端資料狀態用 TanStack Query；Supabase 管理資料與 Auth。手機骨架使用 Expo／Metro，桌機未交付。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Web 預設 http://127.0.0.1:5173/，埠衝突以啟動訊息為準。

## 登入設定

複製 `apps/web/.env.example` 為被 Git 忽略的 `apps/web/.env.local`，填入目標 Supabase URL 及 publishable key（亦支援舊 anon JWT）。未設定時顯示服務未就緒。不得將 secret／service_role key、帳戶密碼或帳本提交 Git；Vite 會拒絕將管理者 key 打包。

首版僅預建帳號：在 Supabase Dashboard 停用允許新使用者註冊，保留 Email／密碼 provider，再於 Users 建立並確認帳號；密碼重設由管理者處理。沒有註冊、忘記密碼或 OAuth 頁面。

**本機 `supabase/config.toml` 不會同步雲端設定。** 雲端部署前必須在目標專案另行確認公開註冊被拒絕、預建帳號可登入、migration／RLS 已套用。本機測試通過不代表雲端已驗收。

## 建立與重新命名主題的本機環境

啟動本機 Supabase 後執行 `pnpm exec supabase migration up --local`，另開終端在專案根目錄執行 `pnpm exec supabase functions serve`，套用 existing_topic_id migration 後，確認 create-topic 與 rename-topic 都已載入，保持執行至 Web 操作或瀏覽器測試結束。函式與 Web 共用 Domain 的名稱驗證。服務端金鑰由本機執行環境提供，不能放入 Web 設定。若舊測試資料在同帳號下已有等價名稱，唯一索引會拒絕套用，先核對資料再處理。

## 常用命令

| 命令                                     | 用途／條件                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| `pnpm check`                             | 行數、測試目錄、格式、lint、Web／手機／測試型別、Vitest、網頁建置、Android bundle |
| `pnpm check:test-layout`                 | 驗證測試案例／設定留在根目錄 tests，不與一般程式混放                              |
| `pnpm typecheck:layers`                  | Domain／Application／Infrastructure 的獨立型別檢查                                |
| `pnpm typecheck:tests`                   | 單獨檢查測試 TypeScript，包含測試設定與 E2E                                       |
| `pnpm format`                            | 格式化受管程式與設定                                                              |
| `pnpm db:start` / `pnpm db:stop`         | Docker 啟動後啟停本機 Supabase；stop 保留本機資料                                 |
| `pnpm exec supabase migration up`        | 套用本機 migration，不用 db reset 清除既有資料                                    |
| `pnpm db:test-contract`                  | 本機 Supabase CLI／pgTAP 驗證 schema、grants、所有權與 RLS，transaction rollback  |
| `pnpm db:verify-isolation`               | 本機一般帳戶／匿名 RLS 驗證，測後清理帳號及資料                                   |
| `pnpm test:web-auth`                     | 需本機 Supabase 與已安裝 Chrome；獨立瀏覽器登入 E2E，自動建立／清理測試帳號       |
| `pnpm budget:record <snapshot.json>`     | 記錄可信用量快照；流程見[預算](agent-budget.md)                                   |
| `pnpm --filter @schedule/mobile android` | 需 Android SDK／裝置，本機建置安裝手機骨架                                        |
| `pnpm bundle:android`                    | 驗證 JS bundle，不代表真機安裝／通知驗收                                          |

所有測試與其設定集中在根目錄 `tests/`，組織規則見[設計指南](design-guide.md)。`pnpm test` 執行單元與本機 CLI 整合案例；`pnpm check` 不包含需服務的資料庫與瀏覽器整合測試。CI 責任與覆蓋範圍見[架構與開發參考](architecture.md#測試與-ci-對照)。

## Quality CI

Quality workflow 在 pull request／手動觸發時執行 `pnpm check`，與需 Supabase 的整合測試分開。架構 import 限制由 Oxlint 原生規則執行，涵蓋已合併的四層 Auth 目錄；分層型別另外由 `pnpm typecheck:layers` 驗證。

## 成本與資料限制

- 專案服務不付費；不自動升級、購買 credits、切換付費 API 或以新帳戶規避配額。
- 目前採 Supabase Free；Web 託管方向為 Cloudflare Pages Free 平台網址，不承諾永久無限額度或已部署。
- 雲端啟用前查目標帳戶當下的免費限制；過去文件的數字不當作現在保證。配額不足時調整、匯出或停止。
- 測試優先用隔離本機服務；管理者測試金鑰只存在可信任 Node 程序，不進前端。
- 正式產品資料表必須在各自功能票建立 RLS／約束與整合測試，現有 isolation_probe 不能替所有未來表背書。
- Supabase 資料與 Storage 檔案分開備份；實際還原策略在對應交付中驗證，不能把免費服務當成備份。

## 後端契約驗證

`tests/integration/supabase/schema.test.sql` 驗證既有 isolation_probe 的 schema、grants、所有權外鍵與 CRUD policies；一般帳號 API 測試另拒絕偽造 owner。主題讀取、建立、並行重名與跨帳號隔離另由 `pnpm test:web-auth` 驗證。

Integration tests workflow 沿用 verify-isolation job，一次啟動本機 Supabase 後執行 SQL 契約、兩次 RLS 與 Web Auth E2E，最後清理。本機 `pnpm check` 不包含這些需要服務的驗證。
