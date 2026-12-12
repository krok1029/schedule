# 產品與進度

Schedule 是個人生活工具，以週課表安排時間，以主題累積筆記。核心流程：**建立主題 → 安排活動 → 從活動進入同一主題頁 → 接續內容**。

## 正式需求在哪

[Spec #6](https://github.com/krok1029/schedule/issues/6) 是目前 Web 產品規則來源，包含 Q01–Q20 與確認拆票順序；實作前讀正文及 comments。本文只作摘要，細節以 GitHub 為準。

- Web 優先、本人使用。Email＋密碼登入，管理者預建帳號，不公開註冊。
- 主題可以尚未排程；一般活動連到主題，臨時活動則是一次性且不連主題。
- 同一主題的多個時段共用筆記，資料持久保存。
- 課表七天 24 小時，空檔留白；跨日、重疊與重複活動依正式 spec 驗收。
- 不記錄實際執行分鐘、不強制補記；不沿用舊草案的下一步欄位或 Google OAuth 首發方向。

## 目前在哪

2026-12-13 核對：開發環境 [#4](https://github.com/krok1029/schedule/issues/4)、開發迴圈與預算 [#5](https://github.com/krok1029/schedule/issues/5) 已完成；登入 [#41](https://github.com/krok1029/schedule/issues/41) 已透過 [PR #48](https://github.com/krok1029/schedule/pull/48) 合併。主題已支援清單與總數、建立、重名時開啟既有主題、切換與改名，筆記與課表尚未完成，沒有部署雲端驗收的宣稱。

**#25 分為 #67–#71，依序交付清單、建立、切換、改名與清單操作體驗。**

恢復開發後的既定順序：

[#25 主題清單](https://github.com/krok1029/schedule/issues/25) → [#42 富文字與自動儲存](https://github.com/krok1029/schedule/issues/42) → [#43 垃圾桶](https://github.com/krok1029/schedule/issues/43) → [#44 搜尋與排序](https://github.com/krok1029/schedule/issues/44) → [#45 側欄與偏好](https://github.com/krok1029/schedule/issues/45) → [#26 週課表](https://github.com/krok1029/schedule/issues/26) → [#27 主題活動整合](https://github.com/krok1029/schedule/issues/27)。一票合併後再接下一張；最新狀態請直接看 GitHub。

## 後續願景

待辦、獨立紀錄、標籤、附件、回顧、手機／桌機與通知等，在各自 spec 細化後才交付。歷史願景與里程碑保留於[封存規劃](archive/README.md)，不代表已確認當前細節、已實作或承諾日期。
