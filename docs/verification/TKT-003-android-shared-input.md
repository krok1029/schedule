# TKT-003：Android 與網頁共用輸入規則

來源：[GitHub #9](https://github.com/krok1029/schedule/issues/9)；父 spec #4。

## 本票交付

- `packages/shared-input` 僅定義供網頁與 Expo 手機引用的預覽輸入規則：去頭尾空白後需為 1～80 字。這是本票的跨平台驗證案例，不是正式的項目建立契約或完整業務模型；名稱唯一性、保存與權限仍由後續票處理。
- 兩端各有非正式的輸入預覽畫面，顯示相同有效值或相同錯誤訊息；不寫入資料庫，不取代後續項目名稱的完整唯一性規則。
- 網頁由 Vite 建置；手機由 Expo／Metro 處理 JavaScript bundle，原生 Android 安裝需 Android SDK 與可用裝置或模擬器。

## 驗證結果

此分支使用 Expo SDK 58.1.0、React Native 0.88.1、React 19.3.0；`pnpm install` 成功。`pnpm check` 退出碼 0：12 個受管程式檔未超過 600 行、格式／lint／網頁及手機型別檢查通過、4 個測試檔共 31 個測試通過、Vite 網頁建置成功、Metro Android bundle 成功（690 modules）。有效輸入 `  英文學習  ` 產生 `有效：英文學習`，空白及 81 字輸入產生同一錯誤訊息；兩端都呼叫同一 `validatePreviewName`，沒有複製規則。

`expo install --check` 線上查詢因 HTTP Proxy 逾時失敗；離線模式雖回報依賴已更新，但其自述結果不可靠，因此不視為完整 Expo 版本相容性驗證。後續已取得使用者的 Android 模擬器畫面證據，詳見下文；bundle 成功本身不等於原生畫面驗收。

## 使用者模擬器實測（2026-11-28）

使用者在 Mac 的 Android Studio 模擬器 `Medium_Phone_API_36.0:5554` 實際啟動 App，提供畫面及主控台輸出。截圖顯示 Schedule 的輸入預覽，輸入「英文wqe」後顯示「有效：英文wqe」；主控台顯示 React Native Fabric 啟動，沒有提供失敗或崩潰資訊。原生 `react-native` 的 `SafeAreaView` 發出棄用警告，因此本 PR 改用 Expo SDK 58 建議的 `react-native-safe-area-context`，並於根元件加入 `SafeAreaProvider`。

使用者亦回報已在模擬器實際測試全空白與超過 80 字的輸入，錯誤畫面正常；此項依操作回報記錄，未附兩張錯誤畫面的截圖。網頁與 Android 引用同一驗證函式，31 個測試及兩端建置已通過。上述首輪操作發生在修正棄用警告之前。使用者其後確認更新分支並重新建置後，模擬器畫面與操作均正常，棄用警告已消失；這項複驗依使用者回報記錄，未附新截圖或完整建置日誌。

本執行環境沒有 Android SDK、`adb` 或模擬器；原生畫面由使用者 Mac 的 Android API 36 模擬器驗證。當前分支已通過可執行的本機檢查，可進入 PR 審查；本票仍待使用者合併 PR 才關閉。模擬器結果不代表通知、Widget 或健康資料真機驗收。
