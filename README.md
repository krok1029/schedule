# Schedule｜每週課表與習慣追蹤

以週課表串起主題筆記、待辦與後續回顧，幫助使用者安排生活、接續工作並逐步養成習慣。

核心流程：**安排 → 開啟主題 → 累積內容 → 調整**。

## 目前狀態

- 更新日期：2026-12-12（文件同步）。
- 階段：#1、#4、#5 已關閉；Web 登入入口已實作，主題／課表功能待實作；最新需求以 [Spec #6](https://github.com/krok1029/schedule/issues/6) 為準。
- 需求來源：專案「課表」先前的功能討論，以及本次 milestones 與 loop engineering 討論。
- 完整功能願景已整理；版本檢查點與執行方向已接受；精確套件版本與交付日期依驗證結果決定。
- 採用 loop engineering 的方向已確認；每週 agent 預算為帳戶週上限的 30%；已建立監看式用量帳本；自動執行器與硬性限制尚未建立。
- 已確認限制：專案使用的服務不付費；資料庫放 Supabase；採用完整 Vite 生態，包含 Oxc。
- 程式碼遵守 SOLID；除測試與純樣式檔外，每個程式檔最多 600 行。網頁預設採 Tailwind CSS、Zod、TanStack Query。

## 文件導覽

| 文件 | 用途 |
|---|---|
| [產品功能與使用情境](docs/product.md) | 想解決的問題、完整功能、已確認規則 |
| [Agent 開發入口](AGENTS.md) | 後續 agent 必讀的專案規則 |
| [程式碼規範](docs/coding-standards.md) | SOLID、600 行上限、拆檔與工具選型原則 |
| [領域詞彙](CONTEXT.md) | 項目、時段、待辦、執行紀錄等共同語言 |
| [技術與架構草案](docs/technical-direction.md) | 候選技術、取捨、同步與提醒方向 |
| [Vite 工具鏈](docs/toolchain.md) | Vite+、Rolldown、Oxc、Oxlint、Oxfmt、Vitest 的分工 |
| [免費服務與限制](docs/free-services.md) | 零服務費策略、免費額度、備份與發布方式 |
| [里程碑](docs/roadmap.md) | M0～M9 的成果、依賴與驗收標準 |
| [交付層級與 Issue／PR](docs/delivery-workflow.md) | Milestone → Spec → Ticket／Issue → 個別 PR |
| [Spec 索引與模板](docs/specs/README.md) | 全體 milestone 的 spec 分組、近期正文與票分解 |
| [Loop engineering 執行方式](docs/development-loop.md) | 任務如何進入、驗證、修正、保存與停止 |
| [決策紀錄](docs/open-questions.md) | Q01～Q15 已採用方向、執行預設與待驗證事實 |
| [Agent 預算](docs/agent-budget.md) | 每週 30%、共用記帳、停止門檻與執行限制 |
| [首批試跑任務](docs/tasks/pilot.md) | 三張小任務的初步驗收條件 |
| [任務卡模板](docs/tasks/TEMPLATE.md) | 後續拆分工作的共用格式 |

建議先讀產品功能，再讀技術方向與里程碑；準備實作時才進入 loop 文件與任務卡。

## 初步方向

採個人使用、單人開發與 AI 協作，優先交付 Web 主題頁與週課表，再做手機與桌機體驗。產品需要跨裝置同步，不需要離線編輯；三端共用資料與業務規則，各自處理平台操作。

目前方向為 **TypeScript + Vite 生態工具鏈 + Supabase Free**。Vite+ 目前預設版為 RC，先依既定備援方案使用獨立 Vite、Vitest、Oxlint、Oxfmt；Vite 整合 Rolldown／Oxc；網頁／桌機介面沿用 React，手機沿用 Expo。

為符合零服務費限制，架構草案改為優先使用 Supabase 的資料存取、Auth、Storage 與必要的短任務函式，暫不另架常駐 NestJS 伺服器，也不預設需要 Prisma。此方向已隨 open questions 一併確認。網頁託管採 Cloudflare Pages Free，使用平台網址；決策理由見 [ADR-0001](docs/adr/0001-supabase-free-backend.md)。

免費服務有額度與可用性限制，不能承諾永久無限使用；超額時優先調整功能、清理或匯出資料，不自動升級付費。

## 首批開發順序

依 [Spec #6](https://github.com/krok1029/schedule/issues/6) 已確認順序：#41 登入 → #25 主題清單 → #42 富文字與自動儲存 → #43 垃圾桶 → #44 搜尋與排序 → #45 側欄與偏好 → #26 週課表 → #27 主題活動整合。一票合併後才接續下一張。

手機通知、Widget、健康與獨立跨端驗證暫緩，不阻擋首批；不記錄實際執行分鐘。後續待辦、標籤、紀錄與進階功能按正式 spec 細化。

## 本機開發

使用 Node 24（`.nvmrc`）與 pnpm 10.17.0。在專案根目錄執行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

網頁開發入口為 http://127.0.0.1:5173/（若埠已使用，以啟動訊息為準）。目前提供 Email／密碼登入與受保護工作區入口，主題與課表功能尚未實作。登入設定見下方說明。

`apps/mobile` 仍有不保存資料的共用輸入規則預覽，引用 `packages/shared-input` 的同一個 Zod 規則；正式業務契約尚未建立。手機使用 Expo／Metro：在具備 Android SDK 與模擬器或裝置的環境，執行 `pnpm --filter @schedule/mobile android`，於本機建置、安裝並啟動 App；純 JavaScript bundle 可用 `pnpm bundle:android` 驗證，不能代替實際安裝與開啟 Android App。首次 Android 建置與畫面驗收見 TKT-003。

- `pnpm check`：行數、格式、lint、型別、測試、建置。
- `pnpm format`：格式化應用與工具設定。
- Docker 啟動後，`pnpm db:start`／`pnpm db:stop`：啟停本機 Supabase；停止會保留本機資料。
- 本機資料隔離驗證：`pnpm db:start` → `pnpm exec supabase migration up` → `pnpm db:verify-isolation`。PR 的 GitHub Actions 也會在獨立 runner 執行兩次。只對 loopback 端點執行，使用兩個暫時帳號測試 `isolation_probe`，結束時刪除帳號並由外鍵連帶清除資料；重跑同一命令可核對沒有跨案例殘留。Mac 上的 `db:stop` 保留本機資料，毋須以 `db reset` 清除既有資料。
- `pnpm budget:record <snapshot.json>`：記錄可信來源用量快照，格式與限制見[預算文件](docs/agent-budget.md)。

歷史建置紀錄見 [SETUP-001](docs/tasks/SETUP-001.md)；基線與網頁入口的檢查分別見 [TKT-001](docs/verification/TKT-001-baseline.md) 和 [TKT-002](docs/verification/TKT-002-web-quality.md) 驗證紀錄。#7 與 #8 的 PR 已合併；接下來依已發布 tickets 驗證手機與資料權限。


## Web 登入設定

複製 `apps/web/.env.example` 為被 Git 忽略的 `apps/web/.env.local`，填入目標 Supabase URL 及 publishable key（亦支援舊 anon JWT）。前端禁止使用 secret／service_role key；金鑰與帳戶密碼不要提交 Git。未設定時顯示服務未就緒，不開放工作區。

首版僅預建帳號：在 Supabase Dashboard 的 Authentication 設定停用允許新使用者註冊，保留 Email／密碼 provider，再於 Users 手動建立並確認帳號；密碼重設由管理者處理。**本機 config.toml 不會同步雲端設定**，雲端上線前需在目標專案另行核對註冊被拒絕、預建帳號可登入及 RLS 已套用。首版沒有註冊／忘記密碼／OAuth 頁面。

本機 `supabase/config.toml` 已全域禁止公開註冊；修改 Auth 設定後以 `pnpm db:stop`／`pnpm db:start` 保留資料重啟。`pnpm test:web-auth` 自動使用本機 public key 啟動測試頁，建立並清理暫時帳號，以已安裝的 Chrome 驗證登入、session 恢復、登出與錯誤提示。其測試用管理者權限只存在 Node 程序，不進前端。證據見 [TKT-024](docs/verification/TKT-024-web-auth.md)。正式產品資料表須於各自票新增 RLS 測試。
