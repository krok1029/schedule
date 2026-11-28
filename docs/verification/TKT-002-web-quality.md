# TKT-002 網頁入口與品質檢查驗證

來源：[GitHub #8](https://github.com/krok1029/schedule/issues/8)，父 spec #4。原始操作受測版本：`e45c999ab9f74142b5db186656b22dbdf3bdee4c`。操作日期：2026-10-10；恢復檢查結果於 2026-10-12 取回。PR 合併後的命令驗證見文末。

## 網頁入口

`pnpm dev` 最初因沙箱禁止監聽 127.0.0.1:5173 而失敗；取得執行權限後 Vite 啟動成功。透過 Codex 瀏覽器實際開啟 `http://127.0.0.1:5173/`，取得 accessibility tree 與畫面截圖，核對：

- 頁面標題 Schedule、品牌 SCHEDULE。
- H1「安排好時間，接著往前。」與說明「把每週的安排、上次的進度與下一步放在一起。」。
- H2「開發預覽」及「目前是應用程式的起始畫面，項目建立與保存功能尚未開放。」。
- 實際畫面顯示正常，主標題與預覽卡片無可見裁切；此次沒有遇到瀏覽器政策阻擋。截圖與 accessibility tree 保留於執行對話，未另存 repo 圖檔。

這是現有靜態入口驗收，不代表登入、保存或跨尺寸完整驗收。驗證後開發伺服器已停止。

## 受控違規

以 `git archive HEAD` 建立暫存副本；只在副本新增 `apps/web/src/verification.*`。副本連結本機既有 node_modules，這次不是乾淨安裝驗證。正式應用與檢查設定均未修改。

| 案例 | 操作與命令 | 實際結果 |
|---|---|---|
| 600 行來源 | verification.ts 寫入 600 行註解；`pnpm check:lines` | 退出碼 0 |
| 601 行來源 | 增至 601 行；`pnpm check:lines` | 退出碼 1，指出 601 行 |
| 測試／純樣式例外 | 移除來源 fixture，建立 700 行 verification.test.ts 與 verification.css；`pnpm check:lines` | 退出碼 0 |
| 格式錯誤 | 移除例外 fixture，寫入 `export const verification={value:1}`；`pnpm format:check` | 退出碼 1，診斷包含 verification.ts |
| 型別錯誤 | 寫入 `export const verification: number = "invalid";`；`pnpm typecheck` | 退出碼 1，TS2322：string 不可指定給 number |
| 恢復 | 刪除測試性 verification.ts 後 `pnpm check` | 退出碼 0；行數、格式、lint、型別、3 個測試檔／29 個測試、Vite build 全通過 |

型別演練的暫存輔助腳本起初錯誤預期退出碼 2，實際命令退出碼為 1 且包含正確 TS2322 診斷，因而中止輔助腳本。已確認是輔助腳本的預期錯誤，手動移除 fixture 後完整檢查成功；未修改 TypeScript 設定、略過檢查或降低驗收要求。

## 交付界線

本票合併前的四項 AC 已有上述操作證據；PR #32 已合併，合併後命令驗證見下文。父 spec／milestone 不因此完成。


2026-11-28 交付前於相同基線重新執行 `pnpm check`，行數、格式、lint、型別、29 個測試與 Vite 建置皆通過。

## 合併後檢查（2026-11-28）

PR #32 已合併至 `main`，整合提交為 `5f07d82`；對應 issue #8 已關閉。由該提交全新 clone，使用 Node v24.22.3、專案指定的 pnpm v10.17.0 執行 `pnpm install --frozen-lockfile` 和 `pnpm check`，兩者皆以退出碼 0 完成。行數檢查涵蓋 9 個程式檔；格式、lint、型別通過；3 個測試檔共 29 個測試通過，Vite 建置成功。工作樹無變更。

Vite 開發伺服器在此環境成功啟動於 `127.0.0.1:5173`；本次環境的 Chromium 啟動器缺少 `/usr/lib/chromium/chromium`，因此未重新取得瀏覽器畫面。合併前於同一應用程式版本的瀏覽器畫面驗收如前述；合併提交只增加驗證文件，未修改應用程式程式碼。合併後的命令檢查已完成，若需要對整合提交再次進行實際畫面操作，仍須具備可用的瀏覽器環境。
