# CHANGELOG

## v4.39.1 — 2026-12-18 · 修正委任書到期日

- 兩年／四年委任期改為屆滿前一日到期，唔再取屆滿月份嘅最後一日。
- 2026-10-01 加兩年正確到期日為 2028-09-30；已加入相關回歸測試及閏年邊界測試。
- 已錯誤存入 Sheet 嘅 `expiryDate` 不會自動覆寫，需要人工改正或清空後補齊。
- 更新完整 `Code.gs` 並重新部署 Web App；本次冇 Sheet 結構變更，唔需要執行 `setupSheets()`。

## v4.39.0 — 2026-12-05 · 公開 endpoint 個資收窄（PDPO）＋ proxy action 白名單

> 本次**只**做兩件事：(A) 收窄公開回應欄位；(B) 補 `/api/proxy` action 白名單作加固。
> **冇改任何寫入邏輯、冇改 Sheet 結構、冇改任何資料、冇改 API Key／env／部署 URL、
> 冇改權限卡（Cards／Perms）機制、冇改 `checkToken_`／`requireLogin_`／`cardAccessOf_`。**

### 背景

2026-12-05 全倉審計發現：`gs/Code.gs` 嘅 `listActivityNotices_` 用
`Object.keys(r).forEach(function (k) { o[k] = r[k]; })` 原行回吐。
呢個 action 喺 `doGet` 嘅「公開（成員系統，唔使登入）」段落，
一等於**任何人帶住共用 API Key 打匿名 GET，就讀到所有提交過嘅活動知會嘅
領袖姓名／電話／電郵／備註**（PDPO 個資外洩）。

本系統唔屬「GAS 當 API Key 係用戶授權」那類（管理 action 全部另外要 token），
所以**唔可以**照抄「注入前擋無 token」嘅做法 —— 成員系統公開頁靠匿名 GET，
一刀切會整死首頁。

### A. 公開回應收窄

| 公開 action | 之前 | 之後 | 管理版 |
|---|---|---|---|
| `listActivityNotices` | 整行（含 `leaderName/leaderPhone/leaderEmail/note` ＋以後新增嘅任何欄） | 15 個白名單欄位（`id, refCode, year, section, sections, nature, troop, activityName, startDateTime, endDateTime, location, membersCount, leadersCount, parentsCount, submittedAt`） | `getActivityNotices`（要 token）＋`listActivityNotices_({}, { full: true })` 照舊回整行，**response 形狀不變** |
| `listVenues` | 含 `scienerLockId` | 剝走 `scienerLockId`（電子鎖裝置 ID 屬內部基建） | 新 `getVenues(token)` 路徑保留；管理頁 `/venue-regs` 已改用它 |
| `listCourseLinks` | `contact` 原字回吐通告「查詢」段（通常含班領導人**手機＋私人電郵＋姓名**） | 只保留公務電郵（`*.scout.org.hk`／`*.scout.hk`）＋固網（2／3 字頭）；其餘換成「請電郵至區會…」標準查詢方法 | `getCourseLinks` 照舊回原文 |
| `getConfig` / `getPublicInfo` | 不變 | 不變；新增測試鎖定「除 FPS 收款戶口外，不得含電話或電郵」 | — |

**白名單寫法**（唔用黑名單 `delete`）：`publicActivityNotice_` 只列明會公開嘅欄位，
所以將來 Sheet 新增任何 `*_name / *_phone / *_email / *_contact` 欄，
**都唔會自動流入公開回應**（測試 ⑦ 有模擬新增欄）。

`FPS_ACCOUNT_NAME`／`FPS_ACCOUNT_NUMBER` 仍然公開：兩者係**區會收款戶口**
（`SCOUT ASSOCIATION OF HONG KONG - SKW DISTRICT` ＋ 轉數快識別碼），
成員系統要用嚟畫收款 QR；屬機構資料、非個人個資。

### B. `/api/proxy` action 白名單（加固）

之前 GET／POST 冇任何白名單：**任何 action 都會被轉發並注入 `PORTAL_<區>_APIKEY`**，
全靠 Apps Script 每個 action 自己驗 token 頂住。一旦後台加了一個忘記驗 token 的
action，就會即刻外洩。現在加三張表（`app/api/proxy/route.ts`）：

1. **`GET_ACTIONS`** — ① 後台 `doGet` 嘅 15 個匿名可讀 action（含 `getHealthCheck`／`proxyDebug`）
   ② 本管理系統自己嘅 28 個「一定要 token」GET（唔可以一刀切 403，否則管理前端會死）。
   白名單以外 → **403**（唔會轉發、唔會注入 API Key）。
2. **`POST_ACTIONS`** — 本前端實際會用嘅 POST action（公開提交 7 個 ＋ 登入 6 個 ＋ 管理 action）。
   白名單以外 → **403**。
3. **`GET_PARAM_WHITELIST`** — 逐個 action 列明會轉發嘅查詢參數：
   - `listActivityNotices`: `year / section / nature`
   - `listAnnouncements`: `pinnedOnly / limit / since`
   - `getVisitBoard` / `getDistrictEvents`: `token / from / to`
   - 其餘管理 GET 預設只轉發 `token`
   - 公開 GET **唔會**轉發 `token`（防止有人用公開 URL 偷帶 token 入 log）

另外公開提交表單（`submitVenueRequest` / `submitStockRequest` /
`submitStockBatchRequest` / `submitActivityNotice` / `submitDistrictFeedback` /
`submitVisitRequest` / `submitCourseReg`）再加一層**欄位白名單**（`PUBLIC_SUBMIT_FIELDS`），
同 member-portal 一致：白名單以外嘅 key 唔會送到後台。

> ⚠️ 加新 action 前：先喺 `lib/api.ts` 加 caller，再喺 `route.ts` 加名，
> 否則 `scripts/test-proxy-allowlist.mjs` 測試 ⑥ 會 fail（防止漏）。

### 測試

| # | 測試 | 檔案 |
|---|---|---|
| 1 | 匿名 `listActivityNotices` **完全不含** `leaderName/leaderPhone/leaderEmail/note`（亦比對 `*_name/*_phone/*_email/*_contact` 模式） | `scripts/test-public-privacy-gs.js` ① |
| 1b | 公開欄位＝預期 15 個 key（逐個列出） | 同上 ①b |
| 2 | 匿名回應仍有 `refCode/activityName/troop/startDateTime`（＋過濾參數仍然有效） | 同上 ②、②b |
| 3 | 有 token ＋ `activity` 卡 → 仍有完整欄位（含 `districtCode`，形狀不變） | 同上 ③ |
| 4 | 匿名 `getConfig`／`getPublicInfo` 不含電話或電郵（FPS 戶口逐欄列出理由） | 同上 ④、④b |
| 5 | 匿名 `listVenues` 不含 `scienerLockId`；管理版仍有 | 同上 ⑤、⑧ |
| 6 | proxy：白名單以外 GET action → 403；白名單以內 → 正常轉發（管理 GET 帶 token 仍然通） | `scripts/test-proxy-allowlist.mjs` ①–③ |
| 7 | proxy：白名單以外 POST action → 403；公開提交只轉發白名單欄位 | 同上 ④–⑤ |
| 8 | **反向驗證**：把投影函數改回 `Object.keys` 全回 → 測試 ① 必須 fail | `node scripts/test-public-privacy-gs.js --reverse`（3 項 fail，exit 1） |

實機加驗（本機 mock GS `scripts/mock-gs-server.js` ＋ `next dev`）：
- 匿名 `listActivityNotices` 回傳 key 清單＝上述 15 個
- 匿名提交 `submitActivityNotice` 成功（`ok: true`）
- 管理 token 下 28 個 GET action 全部 200；`getActivityNotices` 回傳含 `leaderName/leaderPhone/leaderEmail/note`
- `?action=getAllRecords`（未申報）→ 403；POST `dropAll` → 403

### 本輪實測後追加嘅兩個修正

抽樣核對「改動有冇影響用戶」時，實測發現兩個問題（一個係既有、一個係本次引入），已一併修好：

**(1) `proxyDebug` 對外洩漏 API Key 片段（既有風險，已修）**

```
之前：GET /api/proxy?districtCode=SKW&action=proxyDebug        ← 唔需要任何登入
      → { apiKeyFound: true, apiKeyPrefix: "ak_REA...", apiKeyLength: 30,
          allEnvKeys: [...], apiBase: "https://script.google.com/..." }
之後：GET  → 403（已移出公開 GET 白名單）
      POST /api/proxy { action:'proxyDebug', token }  ← 要有效登入 + 超管／SYSADMIN
      → { apiKeyFound: true, apiBaseHost: "script.google.com", envKeysConfigured: [...] }
         （唔再回任何 key 字元、唔回 key 長度、唔回完整上游網址）
```
`apiKeyFound: true` 本身未至於洩漏 key（只得 3 個字元前綴 ＋ 長度），
但配合 `apiBase` 就幫攻擊者確認「呢個區有冇配 key、去邊個 Apps Script」，
對偵察有幫助，屬應該收嘅資訊。**呢個唔喺原 issue 範圍，係我實測時順手發現。**

**(2) `/venue-regs` 代借表單會列出「已停用」場地（本次改動引入，已修）**

公開 `listVenues_` 會濾走 `active=FALSE`；新改嘅管理版 `getVenues_` **唔會**（回原表）。
原本 `/venue-regs` 兩處 dropdown 都用同一份清單，改用 `getVenues` 之後停用場地會出現喺
「代借」同「改申請」表單，等於可以為停用場地建立申請（後台 `submitVenueRequest_` 唔會再驗 active）。

修法：管理**清單**照舊顯示停用場地（方便重新啟用），但兩處 dropdown 改用
`activeVenues`（`active !== 'FALSE'`），同舊行為一致。

### 未做／已知限制（不在本次範圍）

- `submitActivityNotice` 本身仍然係**匿名可寫**（成員系統設計如此）。本輪只收窄「讀」，
  冇加登入或改寫入流程。
- `listActivityNotices` 公開投影**仍然回活動名稱／旅團／地點／時間**。呢啲係
  公開活動資訊（同通告／行事曆一致），但如果有領袖認為連活動名稱都算個資，
  要另外拍板再收。
- `courseLinkPublic_` 仍然公開 `leader`（通告「班領導人」正式姓名，屬公務身份）。
  `remarks / signupText / feeNote / sessionsText / eligibility` 係通告原文自由文字，
  **區方貼文時要自己確認冇混入私人手機／私人電郵**（程式已剝 `contact`，但呢幾個欄冇做 regex 過濾）。
- proxy 白名單係「第二道閘」，**唔取代**後台每個 action 自己嘅 token／Perms 檢查。

### 升級步驟

1. 備份 Sheet。
2. 貼 `gs/Code.gs`（v4.39.0）→ 執行 `setupSheets()`（本次**冇**新增表／欄，只係安全起見）。
3. 重新部署 Web App（沿用原 `/exec`）。
4. 部署前端（`/api/proxy` 白名單 + `ActivityNoticesPanel` 改用 `getActivityNotices`
   + `/venue-regs` 改用 `getVenues`）。

**部署次序（已實測，兩個方向都唔會爛）**：

| 次序 | 結果 |
|---|---|
| 先 GS 後前端 | ✅ 舊前端叫 `listActivityNotices` 只會拿到公開欄位（唔會報錯，但管理員暫時睇唔到領袖聯絡方法） |
| 先前端後 GS | ✅ `getActivityNotices`／`getVenues` 喺 **v4.29.0 起**已經存在（已核對全部 gs/releases 快照），舊 GS 亦會正常回傳 |

> 註：早前版本嘅 CHANGELOG 曾寫「舊 GS 冇 `getActivityNotices`，所以請一齊部署」，
> 經實測核對 v4.29.0／v4.30.0／v4.32.0／v4.33.0／v4.35.0／v4.36.0 全部快照後已更正 ——
> 兩個 action 一直都喺 doGet 路由表，只係回完整欄位／回 active=FALSE 場地。
