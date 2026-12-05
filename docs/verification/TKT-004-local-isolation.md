# TKT-004：本機雙使用者資料隔離

來源：[GitHub #10](https://github.com/krok1029/schedule/issues/10)，父 spec #4。

## 驗證範圍

- migration 建立獨立的 `public.isolation_probe` 表，連結 `auth.users`，四種操作各有 RLS policy；一般使用者只能讀寫自己的紀錄。
- `pnpm db:verify-isolation` 從本機 Supabase CLI 讀取 URL 與金鑰，不記入檔案或輸出；明確拒絕非 loopback URL。管理金鑰僅建立與清理兩個測試帳號，讀寫斷言都使用各自登入的一般使用者 session。
- 兩名使用者均可建立、讀取自己的紀錄；雙向跨帳號 SELECT／UPDATE／DELETE 都不可取得資料，跨帳號 INSERT 被拒絕；可更新與刪除自己的紀錄，重登後仍可讀到保存結果。
- 每次以隨機帳號測試，結束時刪除帳號，外鍵連帶清理紀錄；可連跑兩次核對無跨案例殘留。驗證表不供正式產品功能使用。

## 目前結果

2026-12-05，[PR #35 的 GitHub Actions](https://github.com/krok1029/schedule/actions/runs/47490755894) 已通過：獨立 Linux runner 啟動 Supabase、套用 migration、連跑兩次隔離測試，最後停止容器。撰寫 PR 使用的遠端工作環境沒有 Docker／Podman，與開發者 Mac 已安裝的工具無關。

開發者亦可在自己的 Mac 啟動 Docker，於專案根目錄執行相同流程，核對本機啟停與保留資料：

```sh
pnpm install --frozen-lockfile
pnpm db:start
pnpm exec supabase migration up
pnpm db:verify-isolation
pnpm db:verify-isolation
pnpm db:stop
```

若 Mac 已有其他本機 Supabase 專案使用同一組埠，先停掉該專案，避免對錯誤的本機資料庫執行遷移。Mac 的 `db:stop` 保留資料，不執行 `db reset`。CI runner 每次都是全新環境，無須借用 Mac，也不需要 Supabase 正式環境金鑰。CI 已驗證啟停流程與資料隔離；Mac 本機操作可額外核對，非合併前置條件。

## 父 Spec #4 的資料保留複驗

前述隔離測試會在停機前清理帳號，因此原有 CI 無法證明停機後同一筆資料仍在。後續新增 `pnpm db:verify-retention`：以普通帳號寫入一筆暫時資料，停機後重啟本機 Supabase，用同一帳號重新登入並讀回相同 ID 與值，最後清理帳號與資料。[PR #37 的 GitHub Actions](https://github.com/krok1029/schedule/actions/runs/47494551109) 已通過隔離測試兩次、資料保留及清理；測試帳號不使用正式產品資料。

同一 PR 另加入 `pnpm web:verify-preview`，在 GitHub Actions 的 Chrome 實際載入網頁並輸入有效值、全空白與 81 字，核對畫面顯示結果。實測結果以該 PR 的 CI 為準。
