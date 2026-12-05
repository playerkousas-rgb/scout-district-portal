# member-portal ↔ 統一後台（GS）對接合約 v4.16.0

兩邊共用同一份 `gs/Code.gs`、同一張 Sheet、同一個 `/exec` + API Key。

> ## ⭐ 唯一後台原則（2026-09-08 定案）
> **`scout-district-portal/gs/Code.gs` 係唯一後台來源**：所有 Sheet 結構、action、權限、電郵、庫存邏輯一律喺呢邊改，
> member-portal **唔會**、亦**唔應該**自己養一份 Code.gs 或者自己 patch Sheet。
> 成員系統嗰邊只做三件事：① 揀區 ② 經自己 proxy 用**公開 action** 讀選項 ③ 提交表格。
> 佢個 proxy 嘅 action allowlist ／ 欄位白名單係**安全邊界**，唔係業務邏輯——後台加咗新 action，
> 成員端唔加白名單就淨係「用唔到」，唔會出錯。
>
> 例外：成員系統首頁連去嘅**通告圖書館**係外接系統（`scout-circulars.vercel.app`），
> 唔經 Sheet、唔經 GS，同本合約無關。
>
> **對齊檢查（每次成員系統更新後跑一次）：**
> ```bash
> node scripts/check-member-alignment.js               # 自動 clone 最新 member-portal
> node scripts/check-member-alignment.js ../member-portal
> ```
> 會列出：① 成員端叫緊但後台冇嘅 action（＝佢會收到「未知的 action」）② proxy GET 白名單對唔對得上
> ③ 有冇不小心放行咗需要登入／批核嘅 action。

> 2026-09-07 已直接讀過 `https://github.com/playerkousas-rgb/member-portal.git`（HEAD `149f910`，Next 16 / React 19）核對：
> 借場、借物資、活動知會、訓練班報名嘅欄名同呢邊 GS 一致。member-portal 自己嘅合約文件係 `docs/integration-contract.md`。

## 📦 一次過借多款物資 `submitStockBatchRequest`（v4.6.1 補上）

成員系統一張表揀幾款物資時會**先叫呢個 action**；舊版後台冇 → 佢要 fallback 逐件 POST
（N 次來回、可能寫一半、申請人收 N 封信）。而家統一由本檔處理，fallback 唔會再行到。

```
member-portal 一張表揀 3 款
   POST submitStockBatchRequest
   { name, phone, email, troop, position, purpose, borrowDate, returnDate, agreeRules,
     items: [{itemId, qty}, …], batchRef?（成員端自己生成亦可，格式 [A-Za-z0-9_-]{1,40}） }
        │
        ├─ 先**全部核對**（物資存在／數量>0／夠貨）——任何一款唔掂 → 成批唔寫
        ├─ 同一款物資揀兩次 → 自動合併數量
        └─ 每款寫一行 StockRequests（status=pending），**共用同一個 `batchRef`**
        │
        ▼
{ "ok": true, "refCode": "SB-…", "refCodes": ["SR-…","SR-…"], "data": { "batchRef": "SB-…",
  "submittedCount": 2, "requestedCount": 2 } }
```

- 只寄**一封**通知俾區職員（列晒全部物資），唔會逐件洗版。
- 提交唔扣庫存（同單件一樣，**批准先扣**）。
- 管理系統 `/stock-regs` 會將同一 `batchRef` 嘅行合成「🧾 一張申請 · N 款物資」，
  可以 `setStockBatchStatus`（POST `{token, batchRef, status}`，需 `canStock`）
  一次過批准／拒絕／歸還：庫存逐行加減（重複批唔會重複扣），申請人只收一封信。
- `StockRequests` 新增 `batchRef` 欄（`setupSheets()` 會自動補，唔清空）；舊資料留空 = 單件申請，行為完全不變。
- 單件 `submitStockRequest` 一切照舊；佢亦接受 `batchRef` 透傳。

## 📢 消息發佈（v4.6.0 新增；v4.9.0 改軟刪除＋搬主控台頂）— 管理系統發，成員系統首頁置頂顯示

做法＝**方案 2「一直置頂」（pull on open + pinned display）**：冇推送、冇 Service Worker、冇 badge。
member-portal 每次載入首頁 fetch 一次公開 action，有置頂消息就顯示，冇就隱藏。

> **v4.9.0 變化**：管理端 news 卡片已移除，發佈／編輯／刪除搬咗去主控台最頂（`NewsTopPanel`，ADC 層級 3 或以上，`requireNewsEdit_`）。**刪除改為軟刪除**：News 表補 `deleted/deletedAt/deletedBy` 三欄，刪除只是 `deleted=TRUE` 留底（可喺 /news 完整紀錄還原）。`listAnnouncements`／`newsPublic_` **照舊**：已刪行同「已下架」一樣永遠唔會出現喺公開回應，成員端 API 形狀唔變，member-portal 唔使改。

```
管理系統 /news「＋ 發佈消息」→ saveAnnouncement（需 Perms 矩陣 news = edit）
        │
        ▼
主 Sheet 新工作表 News（setupSheets() 自動補建，唔清空）
        │
        ▼
GET listAnnouncements（成員端唔帶參數，全部拎，佢自己 filter pinned）← 公開、免登入、no-store
        │
        ▼
member-portal 首頁 <AnnouncementBanner /> 頂部置頂顯示
        │
管理系統刪除／下架／過咗自動落架日 → 呢邊下次載入即刻消失
```

### News 表欄位

| 欄 | 說明 |
|---|---|
| `id` | `nw_xxx`，後台自動生成 |
| `districtCode` | 自動填 |
| `title` / `body` | 標題／內容（必填）。公開回應會**同時**回一份 `content`（＝`body`），因為成員端讀 `content` |
| `date` | `yyyy-MM-dd` 顯示日期；**填將來日期＝到嗰日先出現（排期）** |
| `pinned` | `TRUE` = 成員系統首頁頂部一直顯示 |
| `level` | `info`（藍）／`warning`（黃）／`important`（紅）※ 舊資料 `warn`／`urgent` 讀寫時自動對應 |
| `link` / `linkLabel` | 選填「查看詳情」連結（member proxy 只放行 http(s)） |
| `notify` | 允許成員端彈系統通知（純顯示版可以唔理；升級做方案 1 先用） |
| `active` | `FALSE` = 下架（記錄仍在，成員端即刻唔見） |
| `expiresAt` | `yyyy-MM-dd` 自動落架日，過咗自動消失（留空 = 一直顯示） |
| `publishedAt` / `publishedBy` / `updatedAt` / `createdAt` | 系統自動 |

### Actions

| action | 方式 | 權限 | 用途 |
|---|---|---|---|
| `listAnnouncements` | GET | **公開** | 成員系統讀；參數 `pinnedOnly=1`／`limit`（≤50）／`since=ISO`（只回之後更新過嘅，用嚟做「有新消息」判斷） |
| `getAnnouncements` | GET `token` | 登入 | 管理系統列表：連已下架／已過期／排期中都回，另加 `expired` / `scheduled` / `live` |
| `saveAnnouncement` | POST `{token, announcement}` | `news` = edit | `announcement.id` 留空 = 新增；`id`／`publishedAt`／`publishedBy` 鎖欄唔改得 |
| `deleteAnnouncement` | POST `{token, id}` | `news` = edit | |
| `setAnnouncementPinned` | POST `{token, id, pinned}` | `news` = edit | |
| `setAnnouncementActive` | POST `{token, id, active}` | `news` = edit | 上架／下架 |

`listAnnouncements` 公開回應**唔會**有 `active` / `publishedBy`；已下架、已過期、未到日期嘅一律唔會出現。
未建 News 表（舊後台）→ 回空陣列，member-portal 唔會爆。

#### ⚠️ 欄位名／值域必須對齊（v4.6.2 修正）

成員端 `AnnouncementBanner` 只讀 **`{ id, title, content, date, pinned, level }`**，
而佢個 proxy `publicAnnouncement()` 係欄位白名單 —— 唔喺名單嘅 key（`link`／`linkLabel`／`notify`／`districtCode`／`body`）
會**靜靜哋被剝走**，唔會報錯。所以後台：

| 佢讀 | 後台回 | 備註 |
|---|---|---|
| `content` | `content`（v4.6.2 新增，＝`body`） | 以前只回 `body` → 成員端內容一片空白 |
| `level` | `info` / `warning` / `important` | 以前回 `warn` / `urgent` → 成員端唔認得，一律降級做藍色 `info` |
| `pinned` | boolean | 佢接受 `true` 或字串 `"TRUE"` |
| `date` | `yyyy-MM-dd` | 佢個 proxy 會再按 `date` 由新到舊排 |

`saveAnnouncement` 亦接受 `content` 當內容（`body` 優先），方便兩邊共用同一份 payload。

> **對齊檢查（每次成員系統更新後跑）**：`node scripts/check-member-alignment.js`
> —— 第 [4]／[5] 項就係專門查呢兩類「唔會報錯但顯示錯」嘅問題。

### member-portal 現況（已上線，commit `bb44fe6`）

| 檔案 | 內容 |
|---|---|
| `app/api/proxy/route.ts` | `GET_ACTIONS` 加 `listAnnouncements` + `publicAnnouncement()` 欄位白名單 + 按 `date` 排序 |
| `lib/types.ts` / `lib/api.ts` | `Announcement`（`id/title/content/date/pinned/level`）＋ `api.listAnnouncements()`（唔帶參數） |
| `components/AnnouncementBanner.tsx` | 首頁最頂：pinned 全部展示、可展開內容；另用 `localStorage` 記低上次見過嘅最新 id，有新消息就彈一次 Notification |
| `app/page.tsx` | hero 上面 `<AnnouncementBanner />` |

管理端呢邊照舊：`/news` 發佈／置頂／下架／刪除 → 成員端下次載入即刻同步。

> 🔔 **通告圖書館 Web Push（member-portal `762e35a`）同本後台無關**：
> 佢用 Supabase（`SUPABASE_URL`／`SUPABASE_SERVICE_KEY`）+ VAPID key 直接同 scout-circulars 對接，
> 冇經 Apps Script、冇寫 Sheet。GS 呢邊**唔使加任何嘢**，只需要 `listAnnouncements`（已有）。


想升級做**方案 1（開 app 彈系統通知）**：唔使再改後台，`NewsBanner.tsx` 檔頭註釋已寫好嗰十行——
比較 `items[0].updatedAt` 同 `localStorage.news_seen`，新過就 `Notification.requestPermission()`。

## 訓練班收費 FPS QR（v4.3.0 新增）

```
管理系統 /training（訓練班管理）
   按該班「💳 收費 QR」→ 用 Config FPS 戶口 + fee + 課程編號即時生成
   → 「儲存 QR 到此班」= saveCourseLink（帶 fpsQrPayload 等 6 欄）
        │
        ▼
CourseLinks 多咗 6 欄：
   fpsQrPayload      已計好 CRC 嘅 FPS QR 字串（成員系統只需畫 QR）
   fpsAmount         固定銀碼（= 學費）
   fpsReference      參考編號（預設課程編號 courseNo）
   fpsAccountName    生成當刻嘅戶口名
   fpsAccountNumber  生成當刻嘅 FPS ID
   fpsUpdatedAt      ISO 時間
        │
        ▼
member-portal  GET listCourseLinks  → 每個 course 都會多呢 6 個 key（未生成 = 空字串）
```

**GS 行為：** `saveCourseLink` 只有 body 帶 `fpsQrPayload` 先會掂呢 6 欄（`undefined` = 保留舊值；空字串 = 移除 QR）。
舊版 member-portal 完全唔受影響（多咗 key 唔會 crash）。

### member-portal 要改嘅位（先可以喺報名頁顯示 QR）

member-portal 個 proxy 有 **公開欄位白名單**，新欄位會被剝走，所以要改 4 個檔：

| 檔案 | 改法 |
|---|---|
| `app/api/proxy/route.ts` → `publicCourse()` | 白名單加 `fpsQrPayload, fpsAmount, fpsReference, fpsAccountName, fpsAccountNumber` |
| `lib/types.ts` → `CourseLink` | 加同名 5 個 optional string |
| `lib/api.ts` → `mapCourse()` | 一併 map 過去 |
| `app/training/page.tsx` 付款區 | 有 `fpsQrPayload` 就用 `qrcode.react` 畫 QR（`npm i qrcode.react`），旁邊顯示 `fpsAccountName`、`fpsAccountNumber`、`HK$ fpsAmount`、`fpsReference`；冇就維持現有文字 |

顯示建議：報名成功頁 + 「未交費」提示都放同一個 QR 區塊，等申請人一眼搵到「掃邊個 QR、入邊個戶口、交幾多錢」。
`fpsQrPayload` 係 HKICL Common QR 標準字串，直接 `<QRCodeCanvas value={fpsQrPayload} />` 就掃得。

**現成 patch：** [`docs/member-portal-course-fields.patch`](member-portal-course-fields.patch)
（**v4.16.0 起取代舊 `member-portal-fps-qr.patch`**——一份 patch 同時包含 FPS QR ＋ 通告全文欄；
已對 member-portal HEAD `7c5f013` 做過 `tsc` 通過。舊 patch 已刪，要翻舊版睇 git 歷史。）
喺 member-portal repo 入面：

```bash
git am path/to/member-portal-course-fields.patch   # 或 git apply
npm install                                        # 會裝 qrcode.react
```

包含：proxy 白名單（FPS 5 欄＋通告全文 5 欄）、`CourseLink` 型別、`mapCourse`、
新元件 `components/CourseFpsQr.tsx`（繳費區＋報名成功頁）、`/training` 列行同報名表顯示
班領導人／服裝／付款須知／備註、`docs/integration-contract.md` 一段。

## 📋 訓練班通告全文欄（v4.16.0 新增）

```
管理系統 /training「📥 由通告網址讀取」
   貼通告 PDF 連結（或帖文頁連結——會自動跟去 PDF 正本，兼讀埋網頁標籤）
        │
        ▼
   伺服器抓 PDF → 抽文字 → 解析通告固定欄位
        （通告名／收費／原價／資助說明／名額／截止／資格／節次／場地／
          班領導人／聯絡／服裝／備註／報名辦法／費用全文／徽章／支部）
        │
        ▼
   開班登記表單一次過填晒 → saveCourseLink
        │
        ▼
CourseLinks 多 5 欄：leader / uniform / remarks / signupText / feeNote
        │
        ▼
member-portal  GET listCourseLinks  → 每個 course 多呢 5 個 key（未填 = 空字串）
```

| 欄 | 通告段 | 成員系統顯示 |
|---|---|---|
| `leader` | 班領導人 | 列行「👔 班領導人」 |
| `uniform` | 服裝 | 列行「👕 服裝」 |
| `remarks` | 備註（多行） | 「📋 付款須知及備註（通告全文）」展開 |
| `signupText` | 報名辦法 | 同上（成員照舊用內置報名表） |
| `feeNote` | 費用全文（含轉數快戶口） | 同上＋報名表所選班面板 |

**GS 行為：** `setupSheets()` 自動補呢 5 欄（舊表追加欄，唔清資料）；
`saveCourseLink` 照寫；`courseLinkPublic_`（即 `listCourseLinks`／`getCourseLinks`）照回。
舊 member-portal 唔改都唔會壞（多咗 key 會被佢個 proxy 白名單剝走，要顯示就套上面個 patch）。

**舊制流程不變：** CL 交 Sheet /exec＋Key → ADC 貼上 →「由訓練班 Sheet 讀取」
（Print_通告內文會帶入同一批欄）→ 儲存（啟用）→ 班即時掛上成員系統。
**多班同掛冇問題**：每班各自指向自己嘅收表 Script，`submitCourseReg` 按 `courseId`
對號轉發（apiKey／driveFolderId 各自歸屬），報名互唔干擾。

**v6.2.1 對接（報名欄位轉發，唔再靜默丟失）：** 區系統 `submitCourseReg` 而家會將報名表
**全部欄位**轉發去訓練班後端（canonical 名＋舊制別名兩套都送）：

| 欄位 | 入參（canonical） | 舊制別名（照送） |
|---|---|---|
| 童軍成員編號／職位 | `scoutId`／`scoutPosition` | `scoutRank` |
| 附加資料 | `reason` | `extra` |
| 家長同意＋資料 | `consentParent`＋`gName/gRelation/gEmail/gPhone` | `guardianConsent`＋`guardian*` |
| 領袖同意＋資料 | `consentLeader`＋`leaderName/leaderTitle/leaderEmail` | `leaderConsent`＋`leaderPosition` |
| 付款 | `payMethod`／`payer`／`payAccount` | `payerName` |
| 截圖 | `receiptDataUrl`／`formDataUrl` | `formShotDataUrl`／`formScreenshot`／`formUrl` |
| 收據／備註 | `needReceipt`／`remark` | `comment`／`note` |

- 同意／收據 truthy 由**訓練班後端**自動變 `✔`；兩類截圖 `data:URL` 由**訓練班後端**自動存 Drive
  （「{班名}_付款證明」／「{班名}_表格截圖」分開資料夾）——成員系統**唔使自己上載 Drive**。
- 新制 hub 班：`submitCourseReg` 會改用**公開課程ID**（`publicCourseId`，write-only、唔送 key）轉發去
  hub /exec 嘅 `addReg`；舊班照舊用逐班 `apiKey`。成員系統報名表**唔使改**——區系統會自動對應欄名。

## 活動知會（已核對雙向打通）

```
member-portal /activity 填表
   POST action=submitActivityNotice
   { year, section, nature, troop, activityName, startDateTime, endDateTime, location,
     membersCount, leadersCount, parentsCount, leaderName, leaderPhone, leaderEmail, note }
        │
        ▼
GS submitActivityNotice_ → ActivityNotices 新增一行（refCode AN-yyyyMMdd-nnnn）
   + AllRecords 一筆 + NOTIFY_STAFF_EMAIL 電郵
        │
        ▼
管理系統 /troop?tab=activity（舊 /activity-notices 自動轉向） → listActivityNotices（年份／支部／性質過濾；Perms `activity` 行 👁 查看、✏️ 可手動新增／刪除）
```

必填：`troop, activityName, leaderName, leaderPhone`。
⚠️ 如 Config 有填 `ACTIVITY_SCRIPT_URL`，GS 會轉發去外部 Script 而**唔寫本表**，管理系統就會睇唔到；要雙向就留空。
member-portal 個 proxy 讀 `listActivityNotices` 時會剝走 `leaderName / leaderPhone / leaderEmail / note`（公開端唔顯示個人資料）；管理系統經自己 proxy 讀就係全欄。

### v4.39.0（2026-12-05，PDPO）：後台自己都收窄，唔再靠前端擋

**問題**：匿名 `GET listActivityNotices` 之前係原行回吐（`Object.keys(r).forEach(...)`），
任何人帶住共用 API Key 打呢個公開 action，就讀到所有提交過嘅知會嘅
**領袖姓名／電話／電郵／備註**。成員端 proxy 有欄位白名單，但後台無，等於只靠一邊擋。

**修正**：

| | 匿名（公開投影） | 登入＋`activity` 卡權限 |
|---|---|---|
| action | `listActivityNotices` | `getActivityNotices`（`token`） |
| 實作 | `publicActivityNotice_(r)` 白名單投影 | `listActivityNotices_({}, { full: true })` |
| 欄位 | `id, refCode, year, section, sections, nature, troop, activityName, startDateTime, endDateTime, location, membersCount, leadersCount, parentsCount, submittedAt` | 整行（`leaderName/leaderPhone/leaderEmail/note` ＋ `districtCode`） |

- **白名單寫法**：以後 Sheet 新增任何 `*_name / *_phone / *_email / *_contact` 欄，
  都唔會自動流入公開回應；要公開就要喺 `publicActivityNotice_` 明確加。
- **response 形狀不變**：`getActivityNotices` 仍然係 `{ ok, data: [整行] }`。
- 管理系統前端（`components/ActivityNoticesPanel`）已改為呼叫 `getActivityNotices`。
- 測試：`scripts/test-public-privacy-gs.js`（13 項）＋ `--reverse` 反向驗證
  （把投影函數改回 `Object.keys`，測試 ① 會 fail，證明擋得住）。

### v4.39.0 同批收窄（公開回應）

| 公開 action | 收窄 | 理由 |
|---|---|---|
| `listActivityNotices` | 剝走領袖姓名／電話／電郵／備註 | PDPO：申報人個資 |
| `listVenues` | 剝走 `scienerLockId` | 電子鎖裝置 ID 屬內部基建，公開借場表用唔着；管理版 `getVenues` 保留 |
| `listCourseLinks` | `contact` 只保留公務電郵（`*.scout.org.hk`／`*.scout.hk`）＋固網（2/3 字頭）；個人手機（5/6/9）／私人電郵／姓名一律換成標準查詢方法 | 通告「查詢」段係自動抽取，通常含班領導人手機＋私人電郵 |
| `getConfig` / `getPublicInfo` | 不變（測試鎖定：除 FPS 收款戶口外，不得含電話或電郵） | FPS 戶口＝區會收款用，公開 QR 付款必需 |

`getCourseLinks`（管理版）照舊回 `contact` 通告原文，方便區職員核對。

## 意外／應變：意外報告（v4.3.0，管理系統專用）

`IncidentReports` 表 = 香港童軍總會行政署「意外報告」(ACC-RPT 2019/07) 兩頁全部欄位（camelCase），
另加 `id, districtCode, refCode(IR-…), status(submitted/reviewed), submittedAt, submittedBy, serious, createdAt`。
`details` / `followUps` 係 JSON 字串 `[{when, text}]`。

| action | 權限 | 用途 |
|---|---|---|
| `submitIncidentReport` (POST `{token, report}`) | 登入 | 前端按「確定提交」先呼叫；草稿只存本機 localStorage |
| `listIncidentReports` (GET `token`) | 登入 | 最新在前 |
| `updateIncidentReport` (POST `{token, id, patch}`) | canVenue | 單位主管省閱、補跟進；`id/refCode/submittedAt` 等鎖欄唔改得 |
| `deleteIncidentReport` (POST `{token, id}`) | canVenue | |

`IncidentReports` 已加入 `protectSensitiveSheets_`（個人資料）。member-portal **唔應該**接呢組 action。

## 借物資（而家打通）

```
member-portal 填表
   POST action=submitStockRequest（別名 addStockRequest）
        │
        ▼
StockRequests 新增一行 status=pending
   （Items.availableQty 此時唔扣）
        │
        ▼
區職員 /stock-regs → setStockRequestStatus
   approved  → 扣庫存 + 電郵申請人
   rejected / cancelled / returned → 回補（如之前已扣）+ 電郵
```

### 提交欄位

| 主欄名 | 兼容別名 | 必填 |
|---|---|---|
| `itemId` | `item_id` / `item` | ✅（或 `items[]`） |
| `qty` | `quantity` / `amount` / `count` | ✅ |
| `name` | `applicant` / `who` | ✅ |
| `phone` | `tel` / `mobile` | ✅ |
| `email` | `mail` | 建議（有先收到批核信） |
| `troop` | `unit` / `group` | |
| `position` | `rank` / `title` | |
| `purpose` | `reason` / `note` / `remarks` | |
| `borrowDate` | `startDate` / `start` / `date` | |
| `returnDate` | `endDate` / `end` | |
| `agreeRules` | `agree` / `accepted` | |
| `items` / `cart` / `lines` | `[{itemId, qty}, …]` | 一次借多件 |

公開讀物資：`GET listItems`（回 `itemId, name, category, totalQty, availableQty, unit, note, location`）。

成功回應兩邊都讀到：

```json
{ "ok": true, "refCode": "SR-20260818-1234", "data": { "refCode": "SR-20260818-1234", "refCodes": ["SR-…"] } }
```

## 借場（member-portal → GS → Teamup → 區管理系統批核）

```
member-portal 借場表提交
   POST action=submitVenueRequest（別名 addVenueRequest）
   { venueId, name, position, phone, email, troop, purpose, activityName, attendeeCount,
     startDate, endDate, agreeRules }
        │
        ├─ GS 驗證活動名稱（≤120 字）及參加人數（1–9999 正整數）
        ├─ 先在 Teamup 藍色「申請中」建立事件：
        │    who = 姓名＋職位（Teamup 內建欄位）
        │    custom["1"] = 參加人數（Config key: TEAMUP_FIELD_ATTENDEE_KEY）
        └─ 成功後才新增 VenueBookings（status=pending），記錄 activityName／attendeeCount／teamupEventId
        │   Teamup 失敗會回錯誤，不會只收表或留下沒有 Teamup ID 的申請列
        ▼
區職員 /venue-regs
   DDC+ → approveVenueBooking（一鍵：鎖密碼 + 同一 Teamup 事件轉紅 + 電郵）
   其他有權限 → confirmVenueBooking（狀態 + Teamup，唔掂鎖）
   拒絕 → rejectVenueBooking
   編輯內容 → updateVenueBooking
```

**Teamup 欄位對照（依管理員提供的事件 JSON）：**領袖姓名／職位走內建 `who`；參加人數位於 `custom["1"]`，主 Sheet Config 的 `TEAMUP_FIELD_ATTENDEE_KEY` 填 `1`。成員系統不接觸 `TEAMUP_API_KEY`。

**已接前端（4.2.3）**：DDC+「⚡ 一鍵批准」行 `approveVenueBooking`。鎖未通唔擋批核。

### 提交欄位

| 主欄名 | 兼容別名 | 必填 |
|---|---|---|
| `venueId` | `venue_id` / `venue`（可用場地名稱） | ✅ |
| `name` | `applicant` / `who` | ✅ |
| `phone` | `tel` / `mobile` | ✅ |
| `startDate` | `start` / `from` / `date` + 可選 `startTime` | ✅ |
| `endDate` | `end` / `to` + 可選 `endTime` | ✅ |
| `email` | `mail` | 建議 |
| `activityName` | `eventName` | ✅ 必填，最多 120 字 |
| `attendeeCount` | `participants` / `participantsCount` | ✅ 必填，1–9999 正整數 |
| `agreeRules` | `agree` / `accepted` | ✅ 必須為 `true` |
| `troop` / `position` / `purpose` | 同上 | |
| `teamupEventId` | `eventId` | 回傳欄位；成員端毋須提供 |

成功：

```json
{ "ok": true, "refCode": "VR-…", "teamupEventId": "1234567890", "data": { … } }
```

### Teamup Config（測試借場必填）

| Config key | 用途 |
|---|---|
| `TEAMUP_API_KEY` | Teamup API Token |
| `TEAMUP_CALENDAR_KEY` | 分享金鑰 `ks…` |
| `TEAMUP_PENDING_SUBCAL_ID` | **申請中**子日曆（填表建事件） |
| `TEAMUP_APPROVED_SUBCAL_ID` | **確認借用**子日曆（批准轉色） |
| `TEAMUP_REJECTED_SUBCAL_ID` | 選填：拒絕／取消 |

**重疊設定（v4.25.4）**：Teamup Settings → Calendars → 藍色「申請中」子日曆，開啟 **Allow Overlapping Events**，令未批申請可以重疊；紅色「確認借用」子日曆則保持關閉。Teamup 的防重疊設定只在同一子日曆內生效；GS 會另外查紅色已批事件，重疊時回覆「該時段已有已批借用」，不建事件、不新增 pending 列。紅色日曆查詢失敗會拒絕提交，避免誤當空檔。

健康檢查 `?action=getHealthCheck`（免 Key）會回：

```json
{ "version": "4.25.4", "teamupReady": true, "teamupPendingSet": true, "teamupApprovedSet": true }
```

確認改動已部署後，health check 應回傳 `version: "4.25.4"`。

## 部署

1. 將本 repo `gs/Code.gs` **全部覆蓋**貼去 Apps Script → 儲存。
2. 執行 `setupSheets()`（補建唔清空）。
3. Config 填齊 TEAMUP_*（至少 API Key、日曆、pending、approved 四個）。
4. **部署 → 新部署**（或「管理部署」更新現有 Web App）。
5. `Venues` / `Items` 表要有資料，member-portal 下拉先有得揀。
6. 兩邊 Vercel 用同一個 `/exec` + 同一個 API Key。

## 📜 區通告 PDF＋開班自動讀 Sheet（v4.12.0；member-portal 唔使改）

- 管理系統新增 `pullCourseProfile`（讀訓練班 Sheet 自動開班）同 `circulars` 卡
  （通告草稿 → 列印傳統格式 PDF → 上載區網 → 回填 `CourseLinks.noticeUrl`）。
- 成員系統繼續用現有 `listCourseLinks`：`noticeUrl` 照舊指向**區網 PDF 真通告**；
  報名用現有內置表（`submitCourseReg`）；通告「報名辦法」印成員系統 `/training` 網址。
- 通告圖書館由區網／總會網站自動收錄，唔經本系統。詳見 `docs/course-sheet-pull.md`。
- v4.13.0（工作簿格式＋通告內文 pull）係管理系統＋訓練班 Script 單邊改動，member-portal **唔使改**。
- v4.14.0（新制直入＋網頁列印）同樣係管理系統＋訓練班 Script 單邊改動，member-portal **唔使改**（收表照舊經每班 /exec；試驗期收表唔變）。
- ✅ 2026-09-09 已核對 live 站全站（`/`／`/training`／`/venue`／`/stock`／`/activity`／`/contact`）：內置報名表完整（入數紙必填；註明「按課程通告提供嘅付款資料」繳費——即係我哋通告 PDF 印嘅 FPS 資料）；首頁通告入口指去圖書館，同 PDF-only 設計一致；其餘四頁唔掂訓練班，零影響。

## 🏕 區內旅團公開名錄（管理端及 GS v4.28.0）

管理系統 `Units` 表已擴充可選的 `meetingTime`、`instagramUrl`、`facebookUrl`、`websiteUrl` 及 `publicVisible` 欄位；主辦機構沿用 `org`。管理員於 `/troop?tab=directory` 編輯公開名錄（舊 `/visit?tab=units` 會轉向），空白欄位在成員端不顯示；`active=FALSE` 或 `publicVisible=FALSE` 不公開，後者獨立於旅團啟用狀態。公開 GET action `listDistrictTroops` 回傳 `{ districtCode, districtName, troops:[{ troop, label, organizer, meetingTime, instagramUrl, facebookUrl, websiteUrl }] }`，不回傳探訪支部團數或內部備註。

member-portal 需將 `listDistrictTroops` 加入自己的 server-side proxy GET action allowlist 及欄位白名單，新增「區內旅團」卡片／頁面與詳情彈窗。完整 API 合約及前端未完成項目見 [`member-portal-troop-directory.md`](member-portal-troop-directory.md)。
## 📨 旅團聯絡區會 `submitVisitRequest`（GS v4.32.0 新增，公開提交）

成員端「聯絡區會」表單：旅團可以 (1) 申請區幹部探訪，或 (2) 邀請區幹部出席活動。
同「你講我聽」`submitDistrictFeedback` 一樣：公開 POST（毋須登入、要帶 API Key 經 proxy）、區鎖定期間拒絕、成功後電郵通知區職員。

### 提交欄位（POST body，`action: 'submitVisitRequest'`）

| 欄位 | 必填 | 說明 |
|---|---|---|
| `type` | ✓ | `visit`（申請探訪）／`invite`（邀請出席） |
| `troop` | ✓ | 旅號（必須係在冊啟用旅團，同 `listDistrictTroops` 口徑） |
| `section` | | `gh`／`cub`／`scout`／`venture`／`rover`；全旅申請留空 |
| `activityName` | invite 必填 | 活動名稱（≤200 字） |
| `preferredDate` | | `yyyy-MM-dd` |
| `preferredTime` | | 自由文字（≤40 字） |
| `location` | | 地點（≤200 字） |
| `purpose` | ✓ | 目的／需要咩支援（5–2000 字） |
| `attendeeCount` | | 預計人數（正整數） |
| `wantReply` | | `true` 先會儲存下面三欄；`false` 或留空＝唔留聯絡方法（傳咗都會清空） |
| `contactName` | wantReply 時選填 | 聯絡人稱呼（≤80 字） |
| `contactType` | wantReply 必填 | `phone`／`email`／`ig`／`fb`（同「你講我聽」一致） |
| `contact` | wantReply 必填 | 電話／電郵／帳號（≤160 字） |

成功回傳 `{ id, refCode }`（`refCode` 格式 `TR-{yyyyMMdd}-{序號}`，可顯示俾申請人作參考編號）。

### 後續處理（區管理端，成員端唔使理）

- 申請寫入 `VisitRequests` 表（`source='member-portal'`、`status='new'`），**不會**自動寫入探訪紀錄 `Visits`。
- 區幹部喺管理端「旅團」卡 →「旅團探訪」→「📨 申請邀請」跟進（`getVisitRequests`／`setVisitRequestStatus`，需登入＋Perms `troopRequests` 行；支部 ADC 只見自己支部同全旅申請），實際探訪後照常人手登記。
- ⚠️ 旅團領袖私人聯絡（電話／電郵）只存區管理端 `TroopContacts` 私隠表，**唔會**經任何公開 action（包括 `listDistrictTroops`）回傳俾成員端；成員端只可以「提交申請等區方回覆」，唔好設計任何讀取領袖聯絡嘅功能。

### 委任書公開名單（GS 4.38.0）
新增 `listPublicWarrants`（GET、既有 API key）。只回未完成名單白名單欄位，不公開領取人等內部資料。
完整 schema、狀態及接駁注意：[`warrant-mail-setup.md`](warrant-mail-setup.md#公開合約服務平台-agent)。
服務平台須自行新增 proxy 白名單與完整名單／搜尋 UI；本次沒有修改 member-portal repository。

GS 4.38.1：`listPublicWarrants` 每筆另有 `expiryDate: YYYY-MM-DD`，日期欄一律香港曆日字串；到期翌日不再回傳該筆。公開名單不包含缺 ID／無法確定到期日／狀態不符的待核對記錄。完整名冊及交收資訊仍只限管理 API。
