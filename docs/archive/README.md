# 歷史封存

這些文件保留當時的討論、來源與探索，不代表現行規格或最新進度。日常閱讀請回[文件入口](../README.md)，正式產品需求查 [Spec #6](https://github.com/krok1029/schedule/issues/6)。

## 想追查什麼

| 類別 | 內容 |
|---|---|
| 舊規劃與願景 | [產品願景](planning/product-vision.md)、[里程碑](planning/roadmap.md) |
| 已發布規格／票的舊對照 | [Spec 索引](planning/spec-index.md)、[Ticket 索引](planning/ticket-index.md) |
| 當時拆票審查 | [M0／M0.5 review](planning/M0-M05-REVIEW.md)、[訪談](discussions/grill-m0-m05.md) |
| 舊決策與架構探索 | [Q／G 決策](discussions/open-questions.md)、[技術方向](discussions/technical-direction.md)、[工具鏈](discussions/toolchain.md)、[免費服務調查](discussions/free-services.md) |
| 舊開發規則 | [coding standards](discussions/coding-standards.md)、[交付流程](discussions/delivery-workflow.md)、[loop 草案](discussions/development-loop.md)；現行規則已整合至設計指南及開發流程 |
| 初期試跑 | [pilot 規劃](pilots/pilot.md)、[SETUP-001](pilots/SETUP-001.md)、[PILOT-001](pilots/PILOT-001.md)、[PILOT-002](pilots/PILOT-002.md)、[PILOT-003](pilots/PILOT-003.md) |
| 手寫模板快照 | [spec](templates/spec.md)、[ticket](templates/ticket.md)；正式拆票仍依指定技能，不以封存模板取代 |

## 這次整理做了什麼

- 移除 23 份 Ticket 與 6 份 Spec 的本機連結副本：它們各只有七行，來源 URL 與關係已在上述索引保存。原始內容仍可從 Git 歷史追查；檔案引用改為對應的 GitHub issue。
- 舊 root 文件移到本區保留脈絡；README 不再同時引導使用者閱讀互相重疊的版本。
- 「尚未實作」「可先開始 TKT-001」等是當時的狀態快照，不能當作現在的指令。
- 驗收紀錄保留原路徑，避免影響既有 PR 的證據連結；在獨立索引中按交付查找。
