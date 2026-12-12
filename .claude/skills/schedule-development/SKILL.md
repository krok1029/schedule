---
name: schedule-development
description: 在 Schedule Repo 新增、修改或重構產品功能及跨套件介面時，依四層架構與 Supabase 契約決定最小實作位置、依賴與驗證方式；純 PR 審查、Git 或文件任務不自動套用。
---

# Schedule 功能開發

讓變更沿用已落地的責任邊界，以真實功能與驗收決定需要哪些檔案。這不是通用 DDD 骨架生成器；不要為每張 ticket 自動建立 entities／repositories／use-cases／UI 全套目錄。

## 先找當前來源

以本檔所在目錄解析下列相對路徑；來源檔不存在時先查 Git／目前 checkout，不猜測內容。

- 先讀根目錄 [AGENTS.md](../../../AGENTS.md) 與使用者當前任務；規格／AC／comments 依 GitHub 真實 ticket 及父 spec。
- 讀[架構與開發參考](../../../docs/architecture.md)與[設計指南](../../../docs/design-guide.md)中受任務影響的部分；[文件入口](../../../docs/README.md)提供其他現行來源。不要引用未合併分支作為基底。
- 執行驗證時查[本機開發](../../../docs/development.md)與根目錄 package.json；交付時查[開發流程](../../../docs/workflow.md)。不要在此維護另一份命令或預算政策。

本 Skill 不授權開始暫停的產品票、改寫規格、安裝新服務或合併／發布。若任務只是說明現有架構，讀必要來源後回答，不生成程式；文件／Git 操作也不因此變成功能開發。

## 開發時決定最小落點

先找實際呼叫端、公開 exports 與既有測試，分辨這次改的是畫面、用例、純規則、外部存取，還是後端強制規則。只變更任務需要的責任：

| 變更內容                                | 目前落點與判斷                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| 畫面、表單、草稿、錯誤文案              | apps/web/src/presentation；透過 Application 公開介面操作                       |
| 輸入契約、用例協調、穩定錯誤、必要 Port | packages/application；依賴 Domain，透過注入取得外部能力                        |
| 與框架／平台無關的模型與純規則          | packages/domain；沒有純規則就不新增空檔案                                      |
| Supabase SDK、連線設定、系統時間        | packages/infrastructure；實作 Port，轉換外部型別／錯誤                         |
| 具體物件、providers、快取清理的組裝     | apps/web/src/app 與 main.tsx；不要把 SDK 建構塞回用例                          |
| 所有權、權限、唯一性、多表原子寫入      | supabase/migrations；RLS／grants／約束／交易或必要 RPC，不以 UI 或前端驗證代替 |

跨套件從 package exports 引用；需要新公開入口時，同步檢查 package.json 的 exports／workspace 依賴、消費端型別與 lint 範圍。先用既有依賴完成任務，不自動抽出 UI／utils 套件。

保留既有 Auth 的可注入時鐘、快取清理、過時回應保護與清理訂閱語意。觸及這些流程時讀 [AuthSession](../../../packages/application/src/auth/auth-session.ts) 及其[測試](../../../tests/unit/application/auth-session.test.ts)，再決定修正範圍；不要把 AuthSession 當成伺服器 middleware。

## 正反範例：以現有程式作為參照

### 外部能力在組裝入口注入

正確片段位於 [create-web-application.ts](../../../apps/web/src/app/create-web-application.ts)：

```ts
// Composition Root：client、clearAccountCache 與時鐘在這裡組裝。
new AuthSession(supabaseAuth(client), clearAccountCache, systemClock);
```

應用層使用 [AuthGateway／AuthClock](../../../packages/application/src/auth/ports.ts) 契約，不知道具體 SDK。

反例：在 Application 裡建立外部 client，讓用例依賴基礎設施與平台設定。

```ts
// packages/application/src/...：不要這樣做。
import { createAuthClient } from "@schedule/infrastructure";
const client = createAuthClient(import.meta.env.VITE_SUPABASE_URL, key);
```

這些片段只示意責任邊界，不是可直接貼入新功能的完整範本；未定義變數由實際呼叫環境提供。

### 公開介面與文案分層

正確：畫面取得應用層狀態與錯誤代碼，再顯示文案；實作可對照 [AuthScreen](../../../apps/web/src/presentation/auth/AuthScreen.tsx) 與 [auth-message.ts](../../../apps/web/src/presentation/auth/auth-message.ts)。

```ts
import type { AuthSession } from "@schedule/application";
```

反例：Presentation 跨過應用層，直接依賴 Adapter，或深層引用另一套件 src。

```ts
// apps/web/src/presentation/...：不要這樣做。
import { supabaseAuth } from "@schedule/infrastructure";
import type { AuthState } from "../../../../../packages/application/src/auth/ports";
```

本 Repo 尚無已交付的共用 Design System 套件；先確認現有元件與樣式，不捏造內部元件、Figma token 或 API／OpenAPI 規格。

## 驗證開發結果

依 ticket 的可觀察行為與受影響呼叫端驗證結果。只為這次功能需要的規則與失敗模式補測，不把開發任務擴成整個 Repo 的審查或全面重構。

依變更選擇驗證：

- 純規則與用例：根目錄 tests/unit/domain／application；時鐘與 gateway 替身遵守真實 Port 的失敗／生命週期語意。
- Adapter 或 Auth 流程：加看 tests/unit/infrastructure 及受影響的 Web Auth E2E；修改競態時測過時回應，不只測成功登入。
- schema／權限：真實 SQL 契約與一般帳號 API 案例，涵蓋匿名、跨帳戶與偽造 owner。isolation_probe 測試不能替新產品表背書。
- exports／目錄／依賴：確認各層與消費端型別、原生 lint 及受影響建置；依當前指南完成必要品質檢查。
- 純文件／Skill：檢查格式、相對連結與內容是否符合現況；不為了補測而新增鏡像實作的測試。

測試、設定與測試 helper 留在根目錄 tests；不新增平行規則掃描器來重做現有 lint。未執行或需外部環境的檢查如實列出。

完成時說明實際改動、驗證結果與剩餘限制；commit／PR 依[開發流程](../../../docs/workflow.md)辦理。本 Skill 只負責功能開發及其必要驗證，不提供獨立 PR 審查或交付生成流程。
