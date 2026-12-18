# 委任書自動登記（GS 4.38.0／4.39.1）

## 範圍及狀態

只登記已收到的委任書及交收，不處理委任申請／續任審批；原到期日留空時才按委任日期及號碼推算。
來源為 Word `.docx` 的真正文字表格（姓名、職銜、委任日期、委任書號碼四欄），或同一段以 tab 分隔的四欄。
表格可有標題、表頭、頁尾；每列委任資料須四欄。圖片式 Word、舊 `.doc`、PDF 不會 OCR，也不會當成成功。
**尚未取得地域實際 Word 樣本**，目前以合成 Word XML 測試；如首封真實附件版式不同會顯示 error，需要調整 parser，不會猜填。

號碼最後一段只有四位年份 → `presentation` 待頒發；年份後有數字 → `collection` 待領取。
區職位可以沒有旅號。收到電郵即視為已領回，不延遲七日。

## 部署（由 skwddbs@gmail.com 操作）

1. 將本版 **整份 `gs/Code.gs`** 更新到既有、綁定管理系統試算表的 Apps Script 專案。不另建後台。
2. 儲存，執行 `setupSheets()`：新增 `Warrants`、`WarrantMail`，補欄保留原資料；committee 卡更新為完成。
3. 原有 Perms 不會擅自覆蓋。到管理系統權限矩陣，確認 `committee` 給 DC／SYSADMIN／DDC_ADMIN／**STAFF** `edit`。新建表的預設已包含 STAFF；舊表須自己授權。
4. 以 **skwddbs@gmail.com** 執行 `installWarrantMailTrigger()`，同意 Gmail 讀取及觸發器權限。若專案手動限制 OAuth scopes，需要允許 GmailApp 與 ScriptApp 所需權限；本功能不需 Drive API 或第三方 OCR。
5. Apps Script「部署 → 管理部署 → 編輯 → 新版本 → 部署」，沿用原 `/exec` 網址及原有部署存取方式。
6. 部署前端本分支版本；不需要新增 Vercel secret。開啟 `/committee` 確認可以載入空名單。
7. 完成以上再寄正式測試信（見下）。初次可以手動執行 `processWarrantMail()`；日後觸發器每10分鐘檢查。

**助手沒有登入 Gmail／部署正式 Apps Script，以上需帳戶擁有人執行。**

## 電郵規則及首封測試

正式寄件來源 `hkrca2@scout.org.hk`，經 `skwwarrant@gmail.com` 自動轉寄；直接測試寄件來源 `skwwarrant@gmail.com` 也允許，會**正式入冊**，不是假測試。
主旨需包含 `領取及簽收筲箕灣區之委任書`，容許 `FW:`／`Fwd:`。

測試：從 skwwarrant@gmail.com 寄到 skwddbs@gmail.com，主旨 `會知：領取及簽收筲箕灣區之委任書`，附上重建的真正 `.docx`。
預期：方健文／筲箕灣區幼童軍區長／2026-11-15／H/DCSL004/2026 → 待頒發。
這筆是真實紀錄，**不要為測試交收而 Tick**；只在實際交出時輸入領取人再 Tick。

檢查 `/committee` →「電郵處理紀錄」：`ok` 代表附件已解析（含重複跳過），`error` 顯示原因。Word 每附件先全部解析驗證再寫入。
重跑或重寄以號碼去重，絕不重設已交收資料。中途寫入故障重試亦跳過已寫入的號碼。
同一附件錯誤只記一次，之後仍可重試。修正附件後寄一封新信最清楚。

## 目前界限及停用

- 檢查最近90日、最新20個符合條件 threads；適合每月少量通知。若超過20個 threads 或需補更早資料，先調整查詢範圍／批次，不保證自動歷史回補。
- 不掃垃圾郵件／垃圾桶，不更改已讀狀態。來源檢查是 Gmail 寄件欄位白名單，不等於額外驗證 DKIM；不能當防偽文件系統。
- 每個 Word 最大5MB，主文件 XML 最大4MB。不下載外部連結、不執行巨集、不讀外部關聯。
- 無 DOCX 有錯誤紀錄；無符合寄件人／主旨的信不會出現處理紀錄。
- 手動轉寄必須由白名單 skwwarrant@gmail.com 發出。其他同事手動轉寄不會處理。
- 交收只允許 committee edit，伺服器寫入香港時間與經手者，完成後不能從此頁覆寫。錯誤交收由管理員按內部審計程序更正，前端不提供刪除。
- 停用：Apps Script「觸發條件」刪除 handler 為 `processWarrantMail` 的觸發器；不要刪其他功能觸發器。保留名冊。
- 公開名單及服務平台尚需由服務平台代理接駁；管理頁不等於服務平台已部署。

## 公開合約（服務平台 agent）

GS GET action `listPublicWarrants`，沿用既有伺服器端 API Key／district 路由；API Key 不可交到瀏覽器。
回傳 `{ok:true,data:[{name,position,troop,appointmentDate,status}]}`；只回 collection／presentation，不回完成紀錄、號碼、領取人、經手人、郵件ID。
服務平台顯示全部名單，可按姓名／旅團搜尋。collection：區總部辦公時間領取；presentation：聯絡區職員安排頒發。
無記錄不等於尚未獲批。服務平台需把 action 加到自己 proxy 白名單並用 no-store，不能自行讀取管理端完整名冊。

## 本機檢查

`node scripts/test-warrants-gs.js`、`npx tsc --noEmit`、`npm run build`。
測試用假姓名，不包含真實個人資料或 Word 附件。Node stub 不等同實際 Gmail 授權／Apps Script Utilities.unzip／XmlService 生產驗證。

## 4.38.1／4.39.1 日期及手動貼入欄位

更新完整 GS → `setupSheets()` → 更新 Web App 部署及前端。原觸發器不需要重裝，不會清空現有記錄。
`expiryDate` 只追加在最後（N 欄），不移動既有欄位。若你的表已自行加欄，以首列英文欄名為準。

| 欄 | 欄名 | 手動貼入說明 |
|---|---|---|
| A | id | 唯一值；可留空，貼完按管理頁「貼入資料後補齊空白欄位」產生 |
| B | name | 姓名，必填 |
| C | position | 職銜，必填 |
| D | troop | 旅團或筲箕灣區（區職位）；建議必填，供篩選／排序 |
| E | appointmentDate | 委任日期，YYYY-MM-DD；未知可留空，有原到期日即可保留 |
| F | number | 完整委任書號碼，必填且不能重複 |
| G | status | collection 待領取、presentation 待頒發、completed 已完成。留空補齊時按號碼分類；已有領取人／完成時間／經手人則保守視為 completed |
| H | receivedAt | 收到通知時間，舊資料可留空 |
| I | sourceMessage | 電郵來源 ID，手貼可留空 |
| J | sourceAttachment | 附件名稱，手貼可留空 |
| K | recipient | 領取人／代領人，舊交收資料照填 |
| L | completedAt | 交收時間，舊資料照填；不可為測試假填 |
| M | completedBy | 經手職員，舊資料未知可留空 |
| N | expiryDate | 委任到期日 YYYY-MM-DD，舊資料原日期優先；留空才按 E、F 計算 |

日期可貼 Google Sheet 日期格，後端一律轉為香港 YYYY-MM-DD。ISO timestamp 亦按香港曆日轉換。
v4.39.1 起，到期算法只看中間職位代碼是否有 P（兩年／四年），與尾段判斷續任是獨立規則；加年後再減一日，即委任期屆滿前一日，唔再取該月月底。
例如 2026-10-01 + P → 2028-09-30；H/DCSL004/2026 的 2026-11-15 → 2030-11-14。

補齊只寫空白 ID／狀態／到期日，拒絕重複號碼或重複 ID 的列並列出行號，不覆寫既有值。v4.39.0 已錯誤存入 N 欄嘅日期亦會保留，需要人工改正；例如 H/PAVSL015/20262 應由 `2028-10-31` 改為 `2028-09-30`。可以直接改正，亦可清空 N 欄後喺管理頁補齊，但唔會自動覆寫其他人工填寫嘅日期。
已有電子郵件入冊、N 欄尚空的記錄，API 會即時計算顯示；可按補齊將結果存入 Sheet。
無法確定到期日或缺 ID／有效狀態的記錄出現在「資料待核對」，不公開、不允許交收。
已過期的未完成記錄仍保留 collection／presentation 原狀態，以「已過期」篩選查看；不改寫成 completed。
到期當日仍有效，翌日按香港日期排除。後端亦拒絕過期交收，避免前端舊頁面誤操作。

公開 API 新增 `expiryDate`，過期或待核對列不再回傳；公開 API 欄位及權限規則不變。
排序測試：`node --experimental-strip-types scripts/test-warrant-sorting.mjs`。
