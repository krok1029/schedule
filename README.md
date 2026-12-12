# Schedule

個人使用的週課表與主題筆記工具。先讓 Web 可日常使用，再擴充手機與桌機。

**目前：已完成開發環境、用量／恢復演練與 Web 登入；主題和課表功能尚未完成。功能開發暫停，先整理設計規範與交付方式。**

## 從這裡開始

| 你想知道                 | 閱讀入口                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 產品要做什麼、目前做到哪 | [產品與進度](docs/product.md)                                                                               |
| 程式怎麼設計、環境怎麼跑 | [架構與開發參考](docs/architecture.md) → [設計指南](docs/design-guide.md) → [本機開發](docs/development.md) |
| 如何協作、提交與驗收     | [開發流程](docs/workflow.md)                                                                                |

其他資料按需從[文件入口](docs/README.md)查找，不必先讀完全部文件。正式需求與進度以 [GitHub Issues](https://github.com/krok1029/schedule/issues) 為準；舊討論不作為現行規格。

## 啟動 Web

使用 Node 24、pnpm 10.17.0。先依[本機開發](docs/development.md)設定 Supabase 公開連線資訊，再執行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

預設入口 http://127.0.0.1:5173/。未設定登入服務時會顯示服務未就緒。

Agent 從 [AGENTS.md](AGENTS.md) 開始；領域詞彙見 [CONTEXT.md](CONTEXT.md)。
