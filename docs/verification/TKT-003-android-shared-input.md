# TKT-003：Android 與網頁共用輸入規則

來源：[GitHub #9](https://github.com/krok1029/schedule/issues/9)；父 spec #4。

## 本票交付

- `packages/shared-input` 僅定義供網頁與 Expo 手機引用的預覽輸入規則：去頭尾空白後需為 1～80 字。這是本票的跨平台驗證案例，不是正式的項目建立契約或完整業務模型；名稱唯一性、保存與權限仍由後續票處理。
- 兩端各有非正式的輸入預覽畫面，顯示相同有效值或相同錯誤訊息；不寫入資料庫，不取代後續項目名稱的完整唯一性規則。
- 網頁由 Vite 建置；手機由 Expo／Metro 處理 JavaScript bundle，原生 Android 安裝需 Android SDK 與可用裝置或模擬器。

## 驗證結果

此分支使用 Expo SDK 58.1.0、React Native 0.88.1、React 19.3.0；`pnpm install` 成功。`pnpm check` 退出碼 0：12 個受管程式檔未超過 600 行、格式／lint／網頁及手機型別檢查通過、4 個測試檔共 31 個測試通過、Vite 網頁建置成功、Metro Android bundle 成功（690 modules）。有效輸入 `  英文學習  ` 產生 `有效：英文學習`，空白及 81 字輸入產生同一錯誤訊息；兩端都呼叫同一 `validatePreviewName`，沒有複製規則。

`expo install --check` 線上查詢因 HTTP Proxy 逾時失敗；離線模式雖回報依賴已更新，但其自述結果不可靠，因此不視為完整 Expo 版本相容性驗證。手機 Android 安裝及畫面操作仍需記錄模擬器或裝置、系統版本與可觀察結果；bundle 成功不等於原生畫面驗收。

此執行環境沒有 Android SDK、`adb` 或模擬器。裝置驗收未完成前，本票 PR 維持 Draft，不關閉 #9，也不宣稱通知、Widget 或健康資料已通過真機驗證。
