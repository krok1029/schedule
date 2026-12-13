# 架構與開發參考

本文件是目前系統責任、目錄與依賴方向的主要參考。基準為 2026-12-12 已合併的 [PR #60](https://github.com/krok1029/schedule/pull/60)、[PR #61](https://github.com/krok1029/schedule/pull/61)、[PR #62](https://github.com/krok1029/schedule/pull/62)。後續變更架構時，在同一個功能 PR 更新本文件。

產品規則以 [Spec #6](https://github.com/krok1029/schedule/issues/6) 及對應 ticket 為準；coding style 查[設計指南](design-guide.md)，環境與命令查[本機開發](development.md)，交付方式查[開發流程](workflow.md)。

## 系統現況與邊界

Schedule 採 **TypeScript 客戶端四層架構＋Supabase 託管後端**。四層已用 Web Auth 落地；Application 與 Domain 目前執行在客戶端，資料安全由 Supabase 的伺服器端規則強制保障。

| 範圍     | 目前狀態                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------- |
| Web      | React＋Vite＋Tailwind；已有登入、驗證登入狀態、登出及錯誤提示，工作區透過 TopicReader 讀取本人主題 |
| 共用核心 | Domain／Application／Infrastructure 已分為 private workspace packages；目前能力以 Auth 為主        |
| 手機     | React Native＋Expo／Metro 的輸入預覽骨架；尚未串接共用 Auth                                        |
| 桌機     | Tauri＋共用網頁介面為歷史規劃，尚無 apps/desktop；Rust／Cargo 屬此平台規劃                         |
| 後端     | Supabase Auth、Data API、PostgreSQL／RLS；已有 isolation_probe 驗證表與 topics 清單與建立函式      |
| 雲端     | 本機與 PR CI 有驗證；未宣稱產品已部署或完成雲端驗收                                                |

```mermaid
flowchart TB
  subgraph Client[瀏覽器：現有 Web]
    UI[React 畫面] --> H[useAuth] --> Session[AuthSession]
    UI --> T[useTopicList] --> Reader[TopicReader]
    Session --> Adapter[Supabase Auth Adapter]
  end
  subgraph Backend[Supabase 託管後端]
    Auth[Auth：驗證身分與憑證]
    API[Data API：資料讀寫入口] --> DB[(PostgreSQL：約束與 RLS)]
  end
  Adapter --> Auth
  Reader --> API
  UI --> Create[useCreateTopic / TopicCreator] --> Edge[create-topic]
  UI --> Rename[useRenameTopic / TopicRenamer] --> R[rename-topic]
  R --> Auth
  R --> API
  Edge --> Auth
  Edge --> API
  Test[本機／CI 整合測試] --> API
```

Web 使用 RLS 讀取本人主題。建立遇到同名時，以使用者身分呼叫 existing_topic_id，沿用唯一索引的名稱比較規則，僅回傳本人的主題 ID。一般帳號沒有直接寫入權。建立與重新命名分別由 create-topic 和 rename-topic Edge Function 向 Auth 驗證使用者，核對請求帳號，使用共用 Domain 規則重新驗證名稱，再以伺服器權限寫入經驗證的身分。改名以已驗證帳號與主題 ID 同時篩選，只更新名稱，保留原有排序。資料庫以帳號及寬度、大小寫正規化的名稱建立唯一索引，防止並行重複。服務零新增費用的取捨見 [ADR-0001](adr/0001-supabase-free-backend.md)。

## 四層與依賴方向

| 層次             | 實際位置                                | 責任                                                               | 邊界                                                         |
| ---------------- | --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| Presentation     | apps/web/src/presentation               | React 畫面、表單、互動、錯誤文案；呼叫 Application 公開介面        | 不直接呼叫 Supabase、不建立具體 Adapter，也不直接引用 Domain |
| Application      | packages/application                    | AuthSession 協調、輸入契約、穩定錯誤代碼、Ports                    | 依賴 Domain；不依賴 React、Supabase、DOM／Node 或系統時鐘    |
| Domain           | packages/domain                         | 不可變身分模型與純到期規則                                         | 純 TypeScript，不依賴外層、框架或平台                        |
| Infrastructure   | packages/infrastructure                 | Supabase Adapter、公開連線設定驗證、系統時鐘                       | 實作 Application Ports；可引用 Domain，不引用 UI             |
| Composition Root | apps/web/src/main.tsx、apps/web/src/app | 建立具體物件、注入 gateway／clock／快取清理，連接 providers 與畫面 | 是平台入口；組裝程式放這裡，業務流程留在 Application         |

```mermaid
flowchart BT
  P[Presentation] --> A[Application]
  A --> D[Domain]
  I[Infrastructure] --> A
  I --> D
  C[Composition Root] --> P
  C --> A
  C --> I
  I --> S[Supabase]
```

這張圖的箭頭表示原始碼依賴／import，Infrastructure 指向 Application 是因為它實作內層定義的介面。執行時 Application 透過注入的 Port 呼叫 Adapter，不需要 import Infrastructure。四層取捨見 [ADR-0002](adr/0002-layered-architecture.md)。

### 公開介面與檢查範圍

- 跨 package 呼叫使用 package exports，例如 `@schedule/application`；不深層 import 另一套件的 src。Application 可公開轉出畫面需要的型別，Presentation 不因此直接依賴 Domain。
- Infrastructure 的 `public-config` 是目前另外公開的子入口，供 Vite build-time 公開 key 驗證使用。
- Domain 與 Application 的 tsconfig 只使用 ES2022，不依賴 DOM／Node types；各層由 `pnpm typecheck:layers` 獨立檢查。
- `.oxlintrc.json` 以原生 `no-restricted-imports` 限制既定路徑的跨層依賴，並禁止產品程式引用 tests；`pnpm lint` 執行這些規則。
- Lint 依檔案範圍及 import pattern 檢查，不能當作完整相依圖分析或安全沙箱。新增平台、來源副檔名、子入口或搬移目錄時，同步核對規則是否仍涵蓋；循環依賴與責任劃分仍需 review。

## Web 功能的依賴注入

所有功能沿用同一條路徑。組裝入口建立服務，Context 提供服務，功能 Hook 協調操作，元件呈現結果。

1. **組裝**。在 createWebApplication 以建構子或函式注入 Adapter。main.tsx 在 React render 外建立一次，透過 ApplicationProvider 注入。設定無效時直接顯示服務未就緒。
2. **提供依賴**。[application-context.ts](../apps/web/src/presentation/application-context.ts) 保持 Context 私有，只匯出 Provider 與回傳單一依賴的 Hook。不要公開整包服務，也不要把登入狀態、查詢結果或表單草稿放進服務 Context。
3. **功能 Hook**。依賴存取 Hook 只供功能 Hook 使用。[useAuth](../apps/web/src/presentation/auth/use-auth.ts) 在 AuthScreen 掛載一次，負責訂閱、啟停與焦點事件。[useTopicList](../apps/web/src/presentation/topics/use-topic-list.ts) 用目前帳號 ID 分隔查詢快取，回傳資料、顯示狀態與重試操作。業務流程與規則留在 Application 和 Domain。
4. **元件**。功能元件只從功能 Hook 取得操作與遠端資料。Props 傳畫面資料與事件，例如目前帳號 ID，不逐層轉交服務。純展示元件只用 Props。局部輸入可用 React state，無須為每個元件增加 Container。

## 從實際目錄閱讀程式

```text
apps/
  web/src/
    main.tsx                         React、QueryClient 與應用組裝入口
    app/create-web-application.ts    建立 Auth client、Adapter 與 AuthSession
    presentation/
      App.tsx                        應用入口與服務未就緒畫面
      application-context.ts         Provider 與單一服務存取 Hook
      auth/AuthScreen.tsx            登入表單與工作區
      auth/use-auth.ts               訂閱、登入操作與生命週期
      topics/TopicList.tsx           清單選取、右側主題與失敗畫面
      topics/use-topic-detail.ts     依帳號與主題 ID 分開快取，重試只讀取選取的主題
      topics/use-topic-list.ts       查詢、快取鍵與重試
      topics/CreateTopicDialog.tsx   建立彈窗
      topics/use-create-topic.ts      輸入驗證、送出與清單更新
      topics/use-rename-topic.ts      改名草稿、成功後更新與切換
      auth/auth-message.ts           穩定錯誤代碼轉使用者文案
  mobile/                            Expo 輸入預覽骨架
packages/
  domain/src/identity.ts             Identity 與純到期判斷
  application/src/auth/
    ports.ts                         AuthGateway、AuthClock、AuthState
    auth-session.ts                  登入生命週期與競態處理
    sign-in-input.ts                 登入輸入契約
    auth-failure.ts                  錯誤代碼與轉換
  infrastructure/src/
    auth/supabase-auth.ts            Supabase SDK 轉接
    supabase-topics.ts               本人主題讀取與建立
    public-key.ts                    公開 key 辨識
    system-clock.ts                  真實時鐘／排程的 Port 實作
  shared-input/                      手機骨架的舊輸入預覽用途
supabase/
  config.toml                        本機服務設定
  migrations/                        版本化 SQL、約束與 RLS
scripts/                             開發工具與品質／預算命令
tests/                              測試、設定及專用 helper
```

每個共用層另有 `src/index.ts`／package exports 作為公開入口。`shared-input` 的 1–80 字預覽規則不是正式主題規則；不得在新功能中直接沿用為產品限制。

## Auth 執行流程

啟動時，[main.tsx](../apps/web/src/main.tsx) 建立 QueryClient，把清除快取的操作交給 [createWebApplication](../apps/web/src/app/create-web-application.ts)。組裝入口建立 Supabase client，將 `supabaseAuth(client)`、`systemClock` 與快取清理注入 AuthSession；連線設定無效時回傳 `null`，畫面顯示服務未就緒。

```mermaid
sequenceDiagram
  actor U as 使用者
  participant P as AuthScreen / useAuth
  participant A as AuthSession
  participant I as Supabase Adapter
  participant S as Supabase Auth
  U->>P: 輸入帳密並登入
  P->>A: signIn(email, password)
  A->>A: 驗證輸入並更新狀態
  A->>I: AuthGateway.signIn(input)
  I->>S: signInWithPassword
  S-->>I: 登入結果
  I-->>A: 成功或穩定錯誤
  A->>I: current() 驗證目前身分
  I->>S: getSession／getUser
  S-->>I: 憑證與已驗證使用者
  I-->>A: Identity 或錯誤
  A-->>P: 狀態更新通知
  P-->>U: 更新畫面或錯誤文案
```

此圖為主要成功路徑；SDK 的 Auth 事件也會觸發重新檢查，不能假設永遠只有一個請求。

### 維護登入時要保留的契約

- SDK 負責憑證保存與自動更新；Adapter 的 `current()` 取得 session 後會呼叫 `getUser()` 驗證，不憑本機快取直接開放保護畫面。
- AuthSession 管理 checking／signed-out／signed-in／error。狀態是 readonly discriminated union：signed-in 必有身分，error 必有錯誤代碼。
- Domain 的 `isIdentityExpired(identity, nowMs)` 只判斷邊界；系統時間與延後執行由注入的 AuthClock 提供。登入到期時一定重新驗證。回前景、取得焦點時也會驗證，但已登入且瀏覽器回報斷線時略過該次焦點檢查，讓未到期的工作區可繼續編輯。Auth 失效事件仍會關閉工作區。
- `getSnapshot`／`subscribe` 提供狀態；Presentation 使用 `useSyncExternalStore` 訂閱。`start()` 回傳清理函式，useAuth 負責清除訂閱與瀏覽器事件。
- 登出、帳戶切換及重新檢查時清理帳戶快取；過時回應不得恢復舊身分或資料。修改非同步流程時保留 generation／intent 的競態保護。
- Auth 事件通知為同步 callback，Adapter 不等待呼叫端；需要再呼叫 Auth 時透過 defer 排到 callback 之外。
- 外部 SDK 型別與原始錯誤在 Infrastructure 轉換成 Identity／AuthFailureCode；Application 定義穩定代碼，Presentation 才轉成中文文案。
- AuthSession 是客戶端登入生命週期，不是後端 HTTP middleware；登入畫面與快取清理不能取代後端授權。

## 後端、資料與信任邊界

目前使用 Supabase 託管服務，沒有自建 Rust／Node 常駐 API。新增功能仍須提供對應的伺服器端資料規則。

| 需求／規則                            | 放置位置                                             |
| ------------------------------------- | ---------------------------------------------------- |
| 輸入提示、編輯草稿、顯示與互動        | Presentation；需要跨入口一致的輸入契約交 Application |
| 與平台無關的模型、純業務判斷          | Domain                                               |
| 用例步驟、Ports、穩定錯誤與跨操作協調 | Application                                          |
| SDK、網路、平台儲存、系統時鐘         | Infrastructure                                       |
| 資料所有權、匿名／一般帳號權限        | PostgreSQL grants／RLS，經 migration 管理            |
| 必須成立的持久化規則與唯一性          | 資料庫約束；前端驗證只協助操作                       |
| 多表必須一起成功或失敗的寫入          | 資料庫交易／RPC；不能靠前端串幾個請求冒充交易        |
| 私密憑證、可信任第三方交換            | 需求出現時評估 Edge Function 等伺服器端入口          |
| 長時間任務、可靠背景同步／推播        | 相應 spec 確認後評估排程、佇列或 worker；目前未交付  |

客戶端只使用 publishable key／舊 anon key；secret／service-role key 不得進客戶端或前端 build env。RLS／grants 必須能拒絕繞過 UI 的越權請求。既有 migration 不重寫；新的 schema 變更新增 migration。

目前 [SQL 契約測試](../tests/integration/supabase/schema.test.sql) 與[一般帳號 API 測試](../tests/integration/supabase/verify-isolation.mjs) 驗證的是 isolation_probe，包括匿名、雙帳戶、偽造 owner、grants、外鍵與 policies。未來每張正式產品表須另補契約與權限案例，不能用目前測試替全部資料表背書。

若新增真正伺服器端用例，依執行環境組裝 Adapter、管理請求身分與憑證；不得把持久保存瀏覽器 session 的 client 共用給所有伺服器請求。新增入口不是自動授權新增付費服務或常駐 API。

## Web 主題筆記的編輯器

[#78](https://github.com/krok1029/schedule/issues/78) 採用 [Tiptap](https://github.com/ueberdosis/tiptap) 3.35.2。已核對 Web 直接依賴的 Tiptap 套件均標示 MIT，編輯、區塊識別及輸入提示都能在瀏覽器執行，不需訂閱或雲端編輯服務。React 可自行安排介面，ProseMirror 的節點樹則能把段落順序與 UniqueID 產生的 UUID 一起存進 JSON。純文字序列化會遺失區塊身分。

[區塊擴充](../apps/web/src/presentation/notes/block-extensions.ts) 啟用 H1–H3、項目、編號與勾選清單。每層區塊含獨立 ID，勾選狀態只保存在筆記內的 taskItem。復原與重做由各編輯器實例管理，存檔只送出文件內容，不保存編輯歷史。

[斜線選單](../apps/web/src/presentation/notes/SlashMenu.tsx) 在游標輸入 `/` 時開啟。方向鍵選擇、Enter 套用、Escape 移除觸發字元。接著輸入一般文字則保留斜線。Markdown 僅啟用標題與項目清單的行首輸入規則，沿用編輯器的復原歷史。

[NoteEditor](../apps/web/src/presentation/notes/NoteEditor.tsx) 在開啟筆記時先用 [文件契約](../apps/web/src/presentation/notes/note-document.ts) 檢查節點、屬性與 ID 唯一性。未知格式會停止編輯，以免舊版介面忽略節點後覆寫原稿。擴充區塊時須一併更新編輯器擴充套件、ID 適用類型、讀取契約與重開測試。區塊 ID 只在單份文件內識別內容，資料庫仍以整份筆記檢查版本。手機端需要另行驗證編輯介面與文件相容性。

[文字格式](../apps/web/src/presentation/notes/note-text.ts) 只接受粗體、斜體與不含帳密的絕對 HTTP／HTTPS 連結，開啟外部頁面時隔離來源視窗。貼上 HTML 時先放進不載入資源的 template，再用白名單重建文字、格式和清單屬性，不傳入原始 HTML、圖片、附件或事件處理程式。直接提交的 JSON 重開時仍須通過文件契約。

[筆記草稿](../apps/web/src/presentation/notes/use-topic-note.ts) 在最後一次編輯後一秒送出，手動儲存會取消計時。每次只送一份快照，寫入期間的新編輯等伺服器確認前次版本後再送出。失敗時保留目前編輯器內容供重試，只有最新快照收到確認才顯示已儲存。

[版本選擇](../apps/web/src/presentation/notes/ConflictPanel.tsx) 使用唯讀編輯器並列本機草稿及伺服器版本。衝突尚未解決時停止自動寫入，取消只收合比較區。保留本機時以使用者已檢視的伺服器版本作為條件更新，採用伺服器內容時重新讀取並比對版本。決定期間版本變動時再次比較，不自動覆寫。

切換主題時，[TopicNotes](../apps/web/src/presentation/notes/TopicNote.tsx) 僅保留目前主題與仍有未存內容的編輯器。帳號切換會卸載整個主題清單，清單內每個主題 ID 對應獨立的編輯器、計時器與版本。背景儲存失敗時可依主題名稱重試，成功後卸載非作用中的編輯器，下次開啟重新讀取伺服器內容。

[本機草稿](../apps/web/src/presentation/notes/local-drafts.ts) 以登入帳號與主題 ID 分隔，每次編輯在 localStorage 保留一份最新文件和起始版本。復原時沿用原版本，遇到其他裝置更新仍須選擇版本。斷線時停止自動送出，恢復連線後由使用者手動重試。重開後提示復原或捨棄，伺服器確認後才清除對應快照。儲存空間被封鎖或不足時顯示警告，僅能保留記憶體內容。帳號隔離適用於應用畫面，同一瀏覽器設定檔的本機資料未加密，使用共用電腦時應分開瀏覽器設定檔。

[登出保護](../apps/web/src/presentation/notes/use-guarded-sign-out.ts) 涵蓋正在編輯、背景與重開後尚未選取的主題。取消登出或重試失敗保留登入及未儲存的快照。只有全部儲存成功或明確捨棄才主動登出。

## 後續功能怎麼接進來

以「保存主題筆記」作為放置方式示意，實際欄位、錯誤、衝突行為與名稱都由該 ticket 決定：

1. 先讀正式 spec／ticket 的驗收與已合併依賴，分清楚畫面行為、用例與後端強制規則。
2. 在 Domain 加入真正需要共用的純模型／規則；沒有純規則就不為操作建立空檔案。
3. 在 Application 定義保存輸入、結果／錯誤及必要 Port，協調操作；不在用例中建立 SDK client。
4. 在 Infrastructure 實作 Port，呼叫受 RLS 保護的資料 API 或必要 RPC，把外部型別與錯誤轉為內層契約。
5. 在 Presentation 製作編輯器、草稿與保存提示，透過功能 Hook 操作 Application 公開介面；需要的遠端產品資料快取由 TanStack Query 管理，避免 JSX 散佈 Supabase 查詢。
6. 在 Composition Root 注入具體 Adapter；新平台有自己的組裝入口，不直接搬用 Web 的 DOM／session 假設。
7. 若新增資料表或交易，加入 migration、RLS／約束與一般帳戶 API 驗證；先驗證權限，不能只測畫面成功儲存。
8. 測試依下表放進根目錄 tests；同步公開 exports、型別／lint 範圍與本文件中受影響的責任說明。

依功能在各層內組織；有真實變化才增加 Repository／Strategy 等模式，不要求每個按鈕都建立一套 class／介面／多層轉呼叫。新需求也不自動觸發全面重構。

## 測試與 CI 對照

| 驗證內容                            | 位置                                                               | 命令                             |
| ----------------------------------- | ------------------------------------------------------------------ | -------------------------------- |
| 身分與到期純規則                    | tests/unit/domain                                                  | pnpm test                        |
| 用例、輸入、競態、可注入時鐘        | tests/unit/application                                             | pnpm test                        |
| Adapter／連線設定與錯誤轉換         | tests/unit/infrastructure                                          | pnpm test                        |
| 舊輸入預覽、腳本純規則及 CLI        | tests/unit/shared-input、tests/unit/scripts、tests/integration/cli | pnpm test                        |
| 獨立層型別與 import 規則            | 各層 tsconfig、根目錄 .oxlintrc.json                               | pnpm typecheck:layers、pnpm lint |
| PostgreSQL schema／grants／RLS 契約 | tests/integration/supabase/schema.test.sql                         | pnpm db:test-contract            |
| 匿名、一般帳號與偽造所有權          | tests/integration/supabase/verify-isolation.mjs                    | pnpm db:verify-isolation         |
| 瀏覽器登入、恢復、登出與失敗        | tests/e2e/web                                                      | pnpm test:web-auth               |

測試案例、設定與專用 helper 集中根目錄 tests，具體目錄及檔名規則見[設計指南](design-guide.md#coding-style測試與一般程式分開已確認)。Mock 必須遵守 Port 的生命週期與失敗語意，真實 Adapter、後端權限與瀏覽器另做整合驗證。

- [Quality workflow](../.github/workflows/quality.yml)：frozen-lockfile 安裝後執行 `pnpm check`，涵蓋格式、lint、各層／Web／手機／測試型別、單元／CLI 測試與建置，不啟動 Supabase。
- [Integration tests workflow](../.github/workflows/integration.yml)：一次啟動本機 Supabase、套用 migration、執行 SQL 契約、兩次 RLS 與 Web Auth E2E，最後清理；job 名稱為 verify-isolation。
- 本機／CI 通過不代表已完成雲端部署、手機登入、真機通知或桌機驗收。操作條件只維護在[本機開發](development.md)。

## 變更架構時的審查重點

確認核心是否仍能在不載入 React／Supabase 的情況下理解與測試；畫面是否只消費公開 Application 介面；機密、所有權與交易是否留在可信任後端；新的非同步操作是否有明確失敗、重試與過時回應處理。

依需求選擇最小可用的抽象。重大取捨才新增或更新 ADR；目錄、公開介面、平台入口或 CI 責任變更時同步更新本文件及對應操作指南，讓下一張 ticket 可以直接沿用。產品功能仍依使用者授權與正式 spec 開始，本文件不授權開始 #25。
