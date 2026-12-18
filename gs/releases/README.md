# GS 版本化快照（Apps Script 同步專用區）

呢個資料夾係**貼去 Apps Script 嘅正式 GS 檔案庫**，每個後台版本一個不可變快照，方便日後同步管理系統同追溯。

## 存放約定

| 位置 | 角色 | 可唔可以改 |
|---|---|---|
| `gs/Code.gs` | 唯一開發源（single source of truth），PR 改呢份 | ✅ 開發中改 |
| `gs/releases/Code-v<版本>.gs` | 該版本嘅**只讀快照**，部署 Apps Script 時貼呢份 | ❌ 版本一出版本號即凍結，唔再改 |
| `public/downloads/Code.gs.txt` | 管理系統 `/setup`、`/updates` 頁嘅「最新版」下載連結，永遠同 `gs/Code.gs` 同步 | 跟源同步 |

## 出新版本流程

1. 喺 `gs/Code.gs` 改邏輯，更新檔頭同健康檢查版本號。
2. 跑相關 `scripts/test-*-gs.js` 同 `npx tsc --noEmit`、`npm run build`。
3. 複製對應版本快照：`cp gs/Code.gs gs/releases/Code-v<版本>.gs`，並同步 `cp gs/Code.gs public/downloads/Code.gs.txt`。
4. `scripts/test-upgrade-gs.js` 會強制檢查現行快照同可下載 `Code.gs` 完全一致。
5. 開 PR 合併後，區方下載對應快照（或 `/downloads/Code.gs.txt`）貼入 Apps Script → 執行 `setupSheets()` → 重新部署 Web App。

## 對齊來源

`Code-v4.29.0.gs` 原封取自 member-portal MAIN `9dbe876`（PR #22）的 `backend/gs-releases/Code-v4.29.0.gs`。配套管理端 patch 已整合；不是另建獨立後台。現行 v4.29.1 保持同一公開 v1.3 合約，原始快照不改。

## 現有快照

- `Code-v4.39.1.gs` — 修正委任書兩年／四年期滿日期為屆滿前一日，唔再取當月月底；已存錯日期唔會自動覆寫。
- `Code-v4.36.0.gs` — 🗓️ 管理系統行事曆合併顯示區會活動、區總部申請中及已確認借用；借場項目唯讀，不回傳 notes／申請人聯絡資料；只有專用區會子日曆可寫。
- `Code-v4.35.0.gs` — 🗓️ Teamup 區會行事曆：Teamup 為唯一活動資料來源；ADC+（不包括 STAFF）新增，DDC+／STAFF／管理員編輯刪除；專用子日曆隔離借場流程，server-side re-auth、ScriptLock、樂觀版本檢查及 append-only hash-chain 操作稽核。
- `Code-v4.33.0.gs` — 三張新卡：🔗 常用外部連結（Links 表；全部區職員可看，ADC 或以上可改）、📅 重要日期／大型活動（KeyDates 表；全部區職員可看，DDC 或以上可加，後台自動解析日期文字做排序欄）、🔢 實體密碼（Passcodes 表；房門／影印機等實體密碼，全部區職員可看，DDC 或以上可改，後台擋低電郵／網站帳戶密碼）。
- `Code-v4.32.0.gs` — 旅團一卡三分頁：五行子分頁權限入 Perms 表（四行歸旅團、私隠聯絡歸聯絡簿；取代固定政策）、TroopContacts（ADC 支部範圍＋冇團長見旅長）、VisitRequests（公開提交、回覆可選）；刪除 `unit` 卡及 Perms 行。
- `Code-v4.31.0.gs` — 旅團資料與探訪獨立權限，新增／修改分開門禁；隱藏未開設支部而保留歷史資料。
- `Code-v4.30.0.gs` — 恢復 SYSADMIN 使用既有 YMIS 帳密功能；按旅儲存各支部資料及能力旗標，不覆寫其他旅。

- `Code-v4.29.1.gs` — 歷史快照：全隱藏團不重生骨架、公開網址清洗、不完整列拒絕；全表清空要求前端確認。
- `Code-v4.29.0.gs` — 旅→團階層名錄（UnitSections 表、`saveUnitSections`、團級集會時間／地點／社交帳戶）

> 歷史版本（v4.28.1 或之前）喺 Git history 入面可以搵返；由 v4.29.0 起先有獨立快照檔。
