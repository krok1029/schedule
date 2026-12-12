# 文件入口

平常從根目錄 [README](../README.md) 的三個閱讀入口開始。這裡供需要查細節時使用。

## 現行指南

| 文件 | 回答的問題 | 誰需要讀 |
|---|---|---|
| [產品與進度](product.md) | 做什麼、目前狀態、正式規格在哪 | 所有人 |
| [設計指南](design-guide.md) | 程式責任、依賴、狀態與測試怎麼安排 | 寫程式／審查時；新增設計部分待確認 |
| [本機開發](development.md) | 安裝、登入設定、命令與環境限制 | 操作環境／測試時 |
| [開發流程](workflow.md) | 規格、ticket、commit、PR、驗收怎麼交付 | 協作／交付時 |
| [Agent 預算](agent-budget.md) | 用量帳本、停止與結算 | Agent；使用者需要核帳時 |

正式已發布需求／AC／狀態在 GitHub，這裡只提供導覽與操作規則，不再為每張 issue 建立一份只有連結的 Markdown 副本。新增文件前，先判斷能否放進上述指南的一節。

## 有需要才查

- [CONTEXT.md](../CONTEXT.md)：領域詞彙，避免同詞不同義。
- 架構決策 ADR：[Supabase 後端](adr/0001-supabase-free-backend.md)、[四層架構](adr/0002-layered-architecture.md)。保存取捨理由，不重複設計指南。
- [驗收紀錄](verification/README.md)：查某次交付的版本、命令、結果與限制。
- [歷史封存](archive/README.md)：舊提案、訪談、遠期規劃與模板；追查原因時才讀。
- `docs/agents/`：Agent 的 tracker／標籤／詞彙操作設定，日常使用不必閱讀。

## 文件維護規則

- README 只做入口；同一條規則只維護一份正文，其餘以連結引用。
- 已發布 spec／ticket 以 GitHub 正文與 comments 為來源；文件不複製一份會過期的狀態看板。
- 驗收紀錄描述當時版本，不作為現在的功能契約。
- 已被取代的內容移到 archive，明示歷史性質；保留有用脈絡，不要求讀者自行分辨多份相衝突的文件。
- 設計提案明示「待確認」，不能因放入指南就宣稱程式已完成重構。
