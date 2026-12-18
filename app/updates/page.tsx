'use client';
export default function UpdatesPage() {
  return (
    <>
      <h1 className="page-title">📢 更新 / 下載</h1>
      <p className="page-sub">平台版本與後台程式碼下載。Apps Script 只有在區方完成備份、設定及驗收後才由區方自行部署。</p>
      <div className="info-card">
        <h3>v4.39.1 — 修正委任書到期日</h3>
        <p>兩年／四年期滿改為「屆滿前一日」，唔再取當月月底。例如 2026-10-01 加兩年，正確到期日係 2028-09-30。</p>
        <p>已錯誤存入 Sheet 嘅日期唔會自動覆寫。請喺 Warrants 直接改正，或清空 expiryDate 後喺管理頁補齊。更新完整 Code.gs 並重新部署 Web App，本次唔需要執行 setupSheets()。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.39.1</a>
      </div>
      <div className="info-card">
        <h3>v4.38.1 — 委任書日期、到期日及排序</h3>
        <p>姓名、旅團／區、職銜、委任日期、到期日及號碼獨立成欄。日期按香港曆日顯示，預設區職位先、按旅號數值排序，可按到期日排序及旅團篩選。</p>
        <p>職位代碼有 P 為兩年、無 P 為四年，取到期月份最後一日；舊資料明確到期日優先。已過期移出預設待辦及公開名單，但保留管理端歷史。到期當日仍有效。</p>
        <p>更新 GS 後執行 setupSheets()，只在 Warrants 尾部補 expiryDate 欄，不移動或清空舊資料。手動貼入舊紀錄後，可於管理頁補齊空白 ID、狀態及到期日；不覆寫已有交收資料。然後更新 Web App 部署及前端，原收信觸發器保留。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.38.1</a>
      </div>
      <div className="info-card">
        <h3>v4.38.0 — 委任書電郵登記及交收</h3>
        <p>由指定寄件人的 Word .docx 附件自動登記、分類及去重。管理頁可搜尋待領取／待頒發名單，輸入領取人並 Tick 完成，自動記錄香港時間及經手者。</p>
        <p>升級：備份後更新完整 Code.gs，執行 setupSheets()，確認 committee 職員編輯權限，再以 skwddbs 帳戶執行 installWarrantMailTrigger() 授權及安裝每10分鐘收信。最後更新 Web App 部署。圖片式 Word／PDF 不會 OCR；格式不符會記錄錯誤。尚需以實際 Word 電郵完成驗收。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.38.0</a>
      </div>
      <div className="info-card" style={{ borderColor: '#5eead4' }}>
        <h3>v4.36.0 — 🗓️ 區會行事曆合併顯示區總部借用</h3>
        <p>管理系統月曆以同一畫面取代原本只顯示區會活動的檢視：同時讀取 Teamup「區會行事曆」、「申請借用區總部」及「確認借用區總部」。</p>
        <ul>
          <li>區會活動可依既有 ADC 新增、DDC／STAFF／管理員編輯規則寫入專用子日曆。</li>
          <li>區總部申請中及已確認借用只讀顯示，以來源顏色／篩選區分；借場活動只能由借場流程修改，行事曆不能誤改或刪除。</li>
          <li>拒絕項目不顯示；借場 Teamup notes 和申請人聯絡資料不會被綜合行事曆 API 傳到前端。</li>
          <li>場地借用第一階段批核頁重新嵌入 Teamup 公開日曆，方便批核者核對申請中及已確認時段；這是前端／Vercel 顯示，不改 Apps Script／Sheet，也不需執行 setupSheets()。</li>
        </ul>
        <p>這次綜合顯示沒有新增 Sheet／欄位，單為顯示借用時段不需執行 <code>setupSheets()</code>。但 Apps Script 原本只回傳區會子日曆，故須部署更新後的 <code>Code.gs</code>，並設定 Teamup pending／approved 子日曆 ID，才會有借用資料。若首次啟用 v4.35 區會活動新增／修改／刪除功能，而稽核表尚不存在，才需要執行一次 <code>setupSheets()</code>。WordPress 公開頁面不在本 repo 內，仍須另行更新嵌入頁才會替換原公開頁。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.36.0</a>
      </div>
      <div className="info-card" style={{ borderColor: '#5eead4' }}>
        <h3>v4.35.0 — 🗓️ Teamup 區會行事曆</h3>
        <p>區會活動以 Teamup 為唯一資料來源：管理系統讀取專用 Teamup 子日曆，新增、修改及刪除直接經 Apps Script 後端呼叫 Teamup API。</p>
        <ul>
          <li>月曆及議程支援全日、香港時間、跨日、地點、類別及詳情。</li>
          <li>ADC 或以上（不包括 STAFF）可新增；DDC 或以上、STAFF 及管理員可修改／刪除。所有寫入 action 在後端重新驗證授權。</li>
          <li>參考 README 專案 <code>BUILD.md</code> §7／<code>docs/19</code> §8：用 ScriptLock、Teamup 版本戳樂觀鎖及受保護的 append-only 操作稽核 hash chain，記錄操作者、事件 ID、操作、時間及 before/after hash；匿名收件匣／2FA 不適用於既有登入管理系統；沒有另加活動待批流程。</li>
          <li>管理員從 Teamup 選專用子日曆；後端拒絕與借場 pending／approved／rejected 子日曆重疊。API Token 只在 Apps Script Config，不會傳到瀏覽器。</li>
          <li>示範版只操作本機示範資料，清楚標示不會寫入 Teamup。</li>
        </ul>
        <p>升級：先備份，更新完整 <code>gs/Code.gs</code>，執行 <code>setupSheets()</code> 建立受保護 <code>DistrictCalendarAudit</code> 表，設定 Teamup 後在行事曆頁選擇專用子日曆，再更新 Web App 部署。Teamup 未提供本流程可用的原子 compare-and-swap；系統會序列化自身寫入及檢查 <code>modify_dt</code>，但建議此專用子日曆只由管理系統編輯。自動測試以 mock API 驗證；真實 Teamup CRUD 尚須在測試日曆完成實測，未實測前不視為已驗收。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.35.0</a>
      </div>
      <div className="info-card">
        <h3>v4.33.0 — 🔗 常用外部連結・📅 重要日期／大型活動・🔢 實體密碼</h3>
        <p>主控台加咗三張新卡，全部區職員登入後都睇到（唔會經成員系統公開出去）：</p>
        <ul>
          <li>🔗 <b>常用外部連結</b> — 收埋成日要搵嘅外部網址（例如 HKIR 停車場登記表），可以分類、加備註、一撳複製網址。<b>ADC 或以上</b>可以新增／修改／刪除，其他區職員可看。</li>
          <li>📅 <b>重要日期／大型活動</b> — 以後唔使再喺 WhatsApp 群組碌返上去搵會議日期。填兩格就得：<b>活動</b>同<b>日期</b>。日期打得好隨意都得（<code>9Nov2026</code>、<code>17-18Apr2027</code>、<code>2027年3月23日</code>、<code>2027</code>、<code>待定</code>），後台會自動解析做排序用嘅日子，自動分「將來」同「已過去」，仲可以一次過複製成個清單或者下載 <code>.ics</code> 匯入日曆。一格打幾個日期（例如 <code>9Nov2026 2Mar2027 26Apr2027</code>）新增嗰陣會自動拆開逐項記低。<b>DDC 或以上</b>可以加，其他區職員可看。</li>
          <li>🔢 <b>實體密碼</b> — 淨係放要人喺現場先用得着嘅密碼（1802 房門鎖、影印機代碼等），按位置分組，一撳複製。後台會擋住電郵或網站登入資料，唔好當佢係密碼保險箱。<b>DDC 或以上</b>可以改，其他區職員可看。</li>
        </ul>
        <p>部署次序：先備份，跟住貼新 Code.gs 執行 <code>setupSheets()</code>（只會追加 <code>Links</code>、<code>KeyDates</code>、<code>Passcodes</code> 三張表、三張卡同三行權限，唔會郁現有資料同自訂權限），再更新原有 Web App 部署。三行新權限之後可以喺「⚙️ 權限／角色管理」逐個角色撳 👁／✏️ 再調整。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載目前最新版完整 Code.gs</a>
      </div>
      <div className="info-card">
        <h3>v4.32.0 — 🏕 旅團一卡三分頁・📇 聯絡簿私隠聯絡・📨 旅團聯絡區會</h3>
        <p>「旅團探訪」「旅團資料」「活動知會」合併做一張「旅團」卡：入去有三個大分頁，「📨 申請邀請」繼續留喺「旅團探訪」入面。旅團四個子分頁各自喺「⚙️ 權限／角色管理」有一行，由超管撳 👁／✏️ 設定；🔒 私隠旅團聯絡改歸「聯絡簿」，亦有獨立一行，以後唔使改程式都調整到邊個睇到、邊個改到。</p>
        <p>🔒 旅團聯絡係只限區幹部嘅私隠聯絡表，位於「聯絡簿 → 旅團」公開旅團清單下面，須同時有聯絡簿卡及獨立子權限先顯示：支部助理區總監只會見到自己支部嘅團長聯絡（如果嗰個支部暫時未有團長，就見到旅長）；成員系統／公開網站絕對攞唔到呢啲資料。📨 旅團可以喺成員系統申請區幹部探訪，或者邀請出席活動；要唔要留回覆聯絡方法由申請人自己揀（好似「你講我聽」咁），區方喺「申請邀請」小分頁跟進；申請經探訪後至好登記，唔會自動入探訪紀錄。</p>
        <p>探訪報告日期預設已對齊正式童軍年度（1 月–12 月）；原有 9 月–8 月預設保留但改名「學年」。舊書籤／連結（包括活動知會舊網址）會自動轉去新「旅團」頁對應分頁。</p>
        <p>部署次序：先備份，跟住貼新 Code.gs 執行 setupSheets()（會合併卡片、保留原有三行自訂權限、補新權限行同兩張新表，並刪除「旅團管理系統」），再更新原有 Web App 部署同前端。升級步驟見升級文件。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載完整 Code.gs v4.32.0</a>
      </div>
      <div className="info-card">
        <h3>v4.31.0 — 旅團資料／探訪獨立權限・只顯示已開設支部</h3>
        <p>旅團資料改用獨立卡片及頁面：區幹部均可看，ADC 或以上可修改。旅團探訪所有已登入用戶可新增，只有 DDC 或以上可修改／刪除已存紀錄，包括自己的。</p>
        <p>後台即時核對 Users；舊 Perms 的錯誤 edit 權限不能放寬限制。1745 僅童軍支部便只顯示一個標籤；已關閉支部的歷史設定保留但不顯示。</p>
        <p>先備份、更新 GS、執行 setupSheets() 追加獨立卡片及權限行，再更新原有 Web App 部署；舊個人卡片位置自動遷移。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載最新版完整 Code.gs</a>
      </div>
      <div className="info-card">
        <h3>v4.30.0 — 恢復 YMIS 帳密入口・個人排序・按旅分支部設定</h3>
        <p>YMIS 沿用已完成的帳密內頁，不再直接跳網站；SYSADMIN 亦可進入。所有卡片均可選擇排第幾位，位置只存於瀏覽器。</p>
        <p>旅團資料先選旅，再逐支部設定時間、地點及社交平台；儲存只影響該旅。請先備份並更新 GS、執行 setupSheets() 及更新原有部署，才能啟用安全的按旅儲存。</p>
        <a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">下載最新版完整 Code.gs</a>
      </div>
      <div className="info-card">
        <h3>v4.29.1 — 🧭 區內旅團升級做旅→團階層名錄（對齊港島總會官網）</h3>
        <p>成員系統「區內旅團」由每旅單一彈窗，升級為每旅一列顯示五支部團數，展開後可逐個團檢閱獨立集會時間、地點同社交帳戶。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.29.1</a></p>
        <ul>
          <li>🆕 新建 <code>UnitSections</code> 分頁（10 欄：旅號／支部／團代號／集會時間／地點／3 個網址／啟用／公開）；<code>setupSheets()</code> 自動補建，唔影響舊資料。</li>
          <li>🧩 <code>listDistrictTroops</code> 新 shape：每旅帶 <code>sectionCounts</code>（五支部團數字串）同 <code>units[]</code>（每團 8 個公開欄位，含集會地點）；內部備註同旗標唔外流。</li>
          <li>🏗 未維護嘅旅自動按團數字串產骨架（<code>1+A1</code>＝常規團＋空童軍團；A＝空、S＝海），詳情空白時成員端回落旅層級資料。</li>
          <li>✍️ 新 action <code>saveUnitSections</code>（需 visit 卡 edit 權限）：全表覆寫、dup key／網址／團代號伺服器端驗證；成員端維持只讀。</li>
          <li>🔧 同步修補：全部團隱藏時不重生骨架；不完整列會拒絕儲存，公開網址再次清洗。</li>
          <li>🛡️ 向後相容：舊版成員端可繼續讀旅層級 7 欄；上線次序係先貼新版 GS、再部署成員端。</li>
        </ul>
        <p><b>部署提示：</b>貼上新 Code.gs 後執行「🧱 補建缺失表」，確認 <code>UnitSections</code> 分頁出現；健康檢查版本應顯示 <code>4.29.1</code>。</p>
      </div>
      <div className="info-card">
        <h3>v4.26.0 — 💬「你講我聽」一般及 DC 保密意見箱</h3>
        <p>配合 member-portal 的公開留言提交合約，支援意見／支援分類、可選聯絡回覆，以及 DC 專用保密提交。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.26.0</a></p>
        <ul>
          <li>🗂 一般留言寫入主試算表 <code>DistrictFeedback</code>；管理後台意見箱由 Perms 授權的 ops 角色查閱。</li>
          <li>🔒 DC 留言寫入同一主試算表的 <code>DCConfidential</code> 分頁；管理平台卡片只授權 DC／SYSADMIN，讀取 API 亦直接核對目前角色。</li>
          <li>ℹ️ 權限限制適用於管理平台／API；主試算表的其他檢視者仍可直接閱讀 DC 分頁，因 Google Sheets 不提供分頁級閱讀權限。</li>
          <li>✉️ <code>DC_NOTIFY_EMAIL</code> 選填。通知信只含參考編號，不含留言或聯絡資料；未填仍正常收件及儲存。</li>
          <li>🛡️ <code>setupSheets()</code> 只補建分頁及欄位、不清除既有資料；健康檢查新增 <code>feedbackReady</code>、<code>dcFeedbackReady</code>。</li>
        </ul>
        <p><b>部署提示：</b>下載檔尚未部署到正式 Apps Script。更新前依只追加升級指引備份；確認 Users／Perms 的 DC 帳戶及卡片權限正確。</p>
      </div>
      <div className="info-card">
        <h3>v4.25.4 — 🗓 候批申請可重疊，已批時段自動攔截</h3>
        <p>提交申請前由後端只查 Teamup 紅色「已批」子日曆，避免把跨日曆的已批時段誤當空檔；藍色申請中不會互相阻擋。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.25.4</a></p>
        <ul>
          <li>🟦 藍色「申請中」事件可以互相重疊，讓多位申請人同時候批；Teamup 藍色子日曆需在 Settings → Calendars 將 <b>Allow Overlapping Events</b> 開啟。</li>
          <li>🟥 紅色「已批」事件會在伺服器端以香港時間逐分鐘區間檢查；有重疊就顯示「該時段已有已批借用」，不建立藍色事件，也不新增 pending 表格列。職員批核前亦會再檢查，避免兩筆候批申請最後都獲批重疊。</li>
          <li>🔒 Teamup 查詢紅色日曆失敗時採 fail-closed：不收件、不寫表，要求稍後再試；API Token 只留在伺服器端。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.25.3 — 🔐 阻止 TTLock 既有 ID 假成功、Teamup 安全換紅色事件</h3>
        <p>針對正式借場回報加強 TTLock 新建確認，並依指定方式以「建立紅色事件 → 刪除舊藍色事件」完成批核。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.25.3</a></p>
        <ul>
          <li>🔑 TTLock 只有回傳未重複的 <code>keyboardPwdId</code> 才算新建成功；即使 <code>errcode=0</code>，缺少 ID 或回傳既有 ID 都不會假報成功，會安全拒絕或按候選順序再試。</li>
          <li>🔢 保留頭4 → 尾4 → 頭尾均撞碼後才遞增的候選順序；活躍鍵碼（例如 10–12 時段的 6107）不可被後續申請誤認為已建立。</li>
          <li>🔵→🔴 批核先建立紅色事件，成功後才刪除原藍色事件；建立失敗保留藍色，刪除失敗則回滾紅色並告警，避免留下雙事件。</li>
          <li>✅ Teamup 撞期仍顯示友善訊息，失敗申請不會留下 pending 表格列。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.25.2 — 🗓 借場撞期提示、排程密碼不互相覆蓋</h3>
        <p>根據正式使用回饋，修正 Teamup 撞期提示、事件搬色 payload，以及尚未到期鍵碼被其他申請重用的問題。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.25.2</a></p>
        <ul>
          <li>⏰ Teamup 回報 event_overlapping 時，申請人會看到「該時段已有人使用或已有行事曆安排，請選擇其他時段後再申請」。失敗不會留下 pending 表格列。</li>
          <li>🔑 只有真正已到期的鍵碼可供重用；未到期的舊時段即使與新時段不重疊，也不會改寫它，避免兩筆申請共用同一 keyboardPwdId。撞碼順序仍為頭4 → 尾4 → 確認兩者都撞碼後才 +1。</li>
          <li>🔵→🔴 更新原 Teamup 事件時在 payload 明確包含 event id；更新錯誤只回報，不新增紅色重複事件。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.25.1 — 🔑 重用過期 TTLock 密碼並修正批核搬色</h3>
        <p>處理借場上線後發現的鎖匙重複、密碼撞碼及 Teamup 重複事件問題。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.25.1</a></p>
        <ul>
          <li>🔁 TTLock 先查現有鍵盤密碼：相同密碼已過期或有效期不重疊時，更新原有 keyboardPwdId，不另開新 key。</li>
          <li>🔢 同碼仍在申請時段使用時按頭4 → 尾4 → +1 順序選碼；不再因舊 key 記錄而錯誤跳過尾4。</li>
          <li>🔵→🔴 批核直接更新原 Teamup 事件；更新失敗只回報原因，不再另建紅色重複事件。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.25.0 — 🏕 借場活動資料寫入 Teamup 必填自訂欄位</h3>
        <p>成員系統借場表新增活動名稱及參加人數；GS 會將申請資料保存到 <code>VenueBookings</code>，並於藍色申請事件填入 Teamup 必填自訂欄位。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.25.0</a></p>
        <ul>
          <li>✅ 後端驗證活動名稱最多 120 字、參加人數為 1–9999 正整數；舊 <code>VenueBookings</code> 只追加 <code>activityName</code>／<code>attendeeCount</code> 欄。</li>
          <li>🔗 領袖姓名／職位寫入 Teamup 內建 <code>who</code> 欄位；參加人數寫入 <code>custom["1"]</code>。Config 的 <code>TEAMUP_FIELD_ATTENDEE_KEY</code> 填 <code>1</code>。</li>
          <li>🔴 批核轉紅時保留／更新 <code>who</code> 及參加人數自訂欄位；現有藍色申請→紅色批核流程不變。</li>
          <li>⚠️ 若參加人數欄位 key 未設定，GS 會清楚拒絕建立事件，避免表格收到未同步的申請。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.24.0 — 🔑 場地借用「一鍵批准＋製作電子鎖匙＋回傳」全流程打通</h3>
        <p>修復並打通 <code>/venue-regs</code> 一鍵批核、TTLock／Sciener 跨區連線建碼、Teamup 轉紅、電郵發送及 Google Sheet <code>VenueBookings</code> 完整回傳。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.24.0</a></p>
        <ul>
          <li>🌐 <b>跨區自動連線與帳號相容</b>：自動探測 <code>euapi.ttlock.com</code>／<code>api.ttlock.com</code>／<code>api.sciener.com</code>／<code>cnapi.ttlock.com</code> 及香港電話區號格式（<code>852</code>／<code>+852</code>），保留現有密碼生成規則（預設申請人電話頭 4 位，撞碼自動試尾 4 → +1）。</li>
          <li>📥 <b>完整純文字回傳與零掉字</b>：批核後自動補齊 <code>passcode</code>、<code>pwdRef</code>（電子鎖 <code>keyboardPwdId</code>）、<code>teamupEventId</code> 欄並以純文字 <code>@</code> 格式寫回 Sheet（保留前導 <code>0</code>），同時即時回傳至審批頁顯示及支援一鍵 WhatsApp 傳送密碼。</li>
          <li>🛡 <b>真實寫鎖把關＋補發鎖匙</b>：預設必須確認實體鎖／網關成功建碼先完成批核，不再靜默吞錯寄出無效隨機碼；對「僅確認未設鎖」或需重設時段之申請支援「🔑 補發／重製鎖匙」。</li>
          <li>⚙️ <b>審批頁內建連線診斷與設定</b>：<code>/venue-regs</code> 直接顯示後端版本、電子鎖帳密、門鎖 Lock ID 與 Gateway 狀態，支援頁內直接純文字寫入 <code>Config</code> 及一鍵綁定預設門鎖。</li>
          <li>⚠️ 部署：覆蓋更新 <code>Code.gs</code> → 執行一次 <code>setupSheets()</code>（只追加缺欄，零資料流失）→ 管理部署項目選「新版本」部署；健康檢查應回傳 <code>4.24.0</code>。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.23.1 — 🛠 DEBIT NOTE 修正 Script 維護超管及入頁驗證</h3>
        <p>直接由 Apps Script 登入、刻意不存在於 <code>Users</code> 表的維護超管，現在與其他最高權限帳戶一樣可穩定使用 DEBIT NOTE。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.23.1</a></p>
        <ul>
          <li>✅ 卡片及 <code>listDebitNotes／saveDebitNote／importDebitNotes</code> 一致放行 Script 維護超管，毋須亦不應為此帳戶新增 <code>Users</code> 列。</li>
          <li>🔒 一般帳戶仍須通過 <code>Users</code> 目前有效狀態及角色白名單；ADC、其他 DDC、領袖及自訂角色維持拒絕。</li>
          <li>↻ 入頁第二次卡片驗證只會在後台明確回傳「無此卡」時返回主控台；連線／API 異常會留頁顯示原因及「重新驗證」，不再無提示彈出。</li>
          <li>⚠️ 部署：更新 <code>Code.gs</code> 並建立新 Apps Script 部署版本；健康檢查應回傳 <code>4.23.1</code>。本次不改 Sheet 結構，毋須重設 <code>Users</code>、<code>Perms</code> 或帳簿。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.23.0 — 🛡 DEBIT NOTE 恢復超管最高權限</h3>
        <p><code>SYSADMIN</code> 現在與 DC、DDC_ADMIN 及區職員一樣可使用 DEBIT NOTE；超管不再需要額外 Perms 才能操作。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.23.0</a></p>
        <ul>
          <li>✅ 超管可見卡片、直接進入 <code>/debit-note</code>，並可使用帳簿 list／save／import API；前端權限管理及後端白名單已同步。</li>
          <li>🔒 其他 DDC、ADC、領袖及自訂角色限制維持不變，不能靠誤授 Perms 繞過。</li>
          <li>⚠️ 部署：更新 <code>Code.gs</code> → 執行 <code>setupSheets()</code>，只為現有 <code>Perms.debitNote</code> 行補 <code>SYSADMIN=edit</code>，不重寫其他角色權限或帳簿記錄 → 重新部署；健康檢查應回傳 <code>4.23.0</code>。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.22.0 — 🟥 DEBIT NOTE 可選 REMINDER 印＋整頁 A4 PDF</h3>
        <p>按正式單據樣式在標題右方加紅字紅框 REMINDER；整張文件可直接下載 PDF，或用瀏覽器以 A4 列印。</p>
        <ul>
          <li>☑️ 新增「加 REMINDER 印」剔格：有剔先顯示，舊單及舊 CSV 預設無印；狀態會隨後端記錄、重開舊單、完整 CSV／Excel 匯出保存，亦可取消並寫回 FALSE。</li>
          <li>⬇ 「下載整頁 PDF」直接輸出單頁 A4（210 × 297 mm），包括正式信頭、REMINDER、文件明細、FPS QR、TOTAL 及簽署欄；檔名跟 Ref No.，不會包含表單或帳簿按鈕。</li>
          <li>🖨 「瀏覽器列印（A4）」保留可搜尋文字；在系統列印視窗選「另存為 PDF」亦可儲存整張文件。建議 A4、直向、比例 100%。</li>
          <li>💾 新單或有改動時，直接 PDF 及瀏覽器列印都會先成功保存後端，避免文件與帳簿／QR 快照不一致。</li>
          <li>⚠️ 部署：更新 <code>Code.gs</code> → 執行 <code>setupSheets()</code> 為現有 <code>DebitNotes</code> 只追加 <code>reminder</code> 欄（不清空或重排舊資料）→ 重新部署；健康檢查應回傳 <code>4.22.0</code>。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.21.0 — 🧾 DEBIT NOTE 完整取代 Excel 帳簿</h3>
        <p>由正式單據、固定金額 FPS QR，到後端保存、舊單翻查及完整 Excel 下載，全部可在同一張卡片完成。</p>
        <ul>
          <li>💾 新增 <code>DebitNotes</code> 後端帳簿：保存完整文件、S/S、Remarks、FPS 戶口／QR 快照及建立／更新審計；列印新單或改動前會先成功儲存。</li>
          <li>🗂 「舊記錄」支援關鍵字、年份、狀態篩選及金額合計；可重開、修改及重印。手機改用逐筆卡片，操作按鈕不用再橫向捲動。</li>
          <li>⬇ 完整 Excel（.xlsx）及 CSV 下載每次先取最新全部記錄，不受篩選影響；保留原帳簿首八欄，另附 Attention、FPS 及審計資料。</li>
          <li>📥 現有 Excel 另存 CSV UTF-8 後可整批遷移；重複 Ref No. 不覆蓋，格式錯誤整批不寫入。後端會自行生成與前端一致的 FPS payload。</li>
          <li>🔐 三角色限制擴展至資料 API：<code>listDebitNotes／saveDebitNote／importDebitNotes</code> 都核對 Users 目前有效帳戶及角色，不能靠直接 URL 或誤授 Perms 繞過。</li>
          <li>⚠️ 部署：更新 <code>Code.gs</code> → 執行 <code>setupSheets()</code> 補建 <code>DebitNotes</code>（不清空舊資料）→ 重新部署；健康檢查應回傳 <code>4.21.0</code>。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.20.0 — 🧾 DEBIT NOTE 生成（DC／DDC_ADMIN／區職員專用）</h3>
        <p>按照區會提供的範本，填寫收款對象、日期、Ref No.、款項內容及金額，即時預覽並列印 A4 PDF；FPS QR 自動帶入指定金額及 Ref No.。</p>
        <p>此為初版功能記錄；完整帳簿由 v4.21.0 起提供，REMINDER 及直接 PDF 請使用上方 v4.22.0。</p>
        <ul>
          <li>🔐 <b>硬性只限 <code>DC</code>、<code>DDC_ADMIN</code>、<code>STAFF</code></b>：其他角色（包括 DDC_TRAINING、ADC、領袖及 SYSADMIN）即使誤授 Perms 都不能開啟。</li>
          <li>📥 支援同款 CSV 帶入舊記錄、千位金額、不同日期格式及建議下一個 Ref No.；CSV 只在瀏覽器分頁處理，不會上傳或儲存。</li>
          <li>🖨 列印只輸出 DEBIT NOTE 紙本，隱藏主控台外殼及表單；正式發出前請用銀行 App 試掃 QR 核對。</li>
          <li>⚠️ 部署：更新 <code>Code.gs</code> → 執行 <code>setupSheets()</code> 補新卡片及權限行（不清空舊資料）→ 重新部署；健康檢查應回傳 <code>4.20.0</code>。</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.19.1 — 後端嚴格只追加（YMIS／區總部月曆功能沿用）</h3>
        <p>已有區後台請<strong>沿用原本 Google Sheet 與同一個 Apps Script 專案</strong>，先備份，唔好開新表或執行訓練班模版 <code>setupCourseSheet()</code>。</p>
        <p><a className="btn-sm" href="/downloads/Code.gs.txt" download="Code.gs.txt">⬇ 下載完整後台 Code.gs v4.19.1</a></p>
        <ul>
          <li><code>setupSheets()</code> 只追加缺表、缺欄、缺行；<strong>不改寫／清除舊資料</strong>，包括原有 Users、Cards、Perms、AwardTypes、API Key、保護設定。舊 news／meeting／annual 卡片啟用狀態不變；如需隱藏，請由區方另行決定。</li>
          <li>房間全員查閱、借場審批及 YMIS／獎勵角色限制在讀取或操作時生效，唔使更改舊 Perms 格。已有 <code>API_KEY_HASH</code> 行若係空白亦不會自動填寫，須由區方另行明確生成 Key，並同步前端環境變數。</li>
          <li>Apps Script <b>Script Properties 必設</b>每區獨立嘅 <code>PORTAL_TOKEN_SECRET</code>（最少 32 字元）；舊 session 會失效。YMIS 新帳密須先輪換，再私下填入 Script Properties。沿用原部署選新版本，檢查 <code>getHealthCheck</code> 回傳 <code>4.19.1</code> 及 <code>apiKeySet: true</code>。<a href="https://github.com/playerkousas-rgb/scout-district-portal/blob/main/docs/gs-upgrade-no-data-loss.md" target="_blank" rel="noopener noreferrer">逐步備份及只追加升級指引 ↗</a></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.18.0 — 🔑 6.2.1 對接：靠班 GS 網址（fileId）＋區系統密匙（opsKey）對班、批核</h3>
        <ul>
          <li>🔑 <b>唔使再逐班搵／存公開課程ID</b>：CL 交嚟班 GS 網址 → 後台自動抽 <code>fileId</code> → 用 <code>opsKey</code>＋<code>fileId</code> 對班（白名單 action：<code>getCourseProfile／getCourseSummary／listRegs／listBudgetVersions／setPaymentCheck／setCourseRefund／approveBudgetVersion</code>）；舊路 <code>opsKey</code>＋<code>publicCourseId</code> 照用得，兩條路並存</li>
          <li>✔ <b>「區會批准」tick 自動化</b>：開唔到班 Sheet 嘅新制 hub 班，批准會經 <code>setParamLabel</code>（<code>opsKey</code>＋<code>fileId</code>）直接寫入——唔使再人手開 GS tick</li>
          <li>🩺 <b>能力檢查</b>：接駁時 <code>GET /exec</code> 確認 <code>hubVersion ≥ 6.2.1</code> 先行 fileId 路；舊後端唔識 fileId 會自動退回逐班 <code>apiKey</code>（零影響）</li>
          <li>🔍 <b>班列表配對</b>：新 action <code>listHubCourses</code>（公開 <code>listCourses</code> 攞班名＋公開課程ID）；「🔗 連結」分頁一撳「🔍 由班名配對」自動填公開課程ID（成員系統公開報名連結照舊用佢，冇變）</li>
          <li>📝 <b>報名表全欄轉發</b>（<code>submitCourseReg</code>）：<code>scoutId／scoutPosition／reason／consentParent＋gName/gRelation/gEmail/gPhone／consentLeader＋leaderName/leaderTitle/leaderEmail／payMethod/payer/payAccount／receiptDataUrl／formDataUrl／needReceipt／remark</code> 全部送（舊欄名照送，兩邊後端都收到，唔再靜默丟失）；截圖 <code>data:URL</code> 由訓練班系統自動存 Drive，成員系統唔使自己上載</li>
          <li>⚙️ Config 加 <code>COURSE_HUB_URL</code>（新制 hub /exec）＋<code>COURSE_OPS_KEY</code>（區系統密匙，喺訓練班系統「設定」分頁攞）。測試：<code>node scripts/test-course-621-gs.js</code>（11 項）＋全套全綠</li>
          <li>⚠️ 部署：換 <code>Code.gs</code>（v4.18.0）→ <code>setupSheets()</code>（補 CourseLinks <code>publicCourseId</code> 欄＋Config 兩列）→ 重新部署；Config 填 <code>COURSE_HUB_URL</code>＋<code>COURSE_OPS_KEY</code></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.17.0 — ⭐ 訓練班新版流程：訓練班系統先行，區會話事批核＋出通告＋收款核對</h3>
        <ul>
          <li>🔄 <b>流程倒轉晒</b>：CL 喺訓練班系統（course repo）開班（即刻起真 GS）＋填晒開班文件 → 交「GS＋SCRIPT 網址」→ 區管理系統接手批核。<b>「🆕 新制直入」分頁已改造成「⭐ 新版流程」指揮台</b>（舊直入版收埋做後備 tab，開班登記舊制原封不動）</li>
          <li>🔎 <b>批核一版睇晒</b>：貼上 CL 交嚟嘅網址（一格過貼 Script／Key／GS 都識分）→ 自動拉 coursev5 <code>getCourseSummary</code>：課程資料・節次・職員・預算 8 大類・通告要點・批准狀態・報名數</li>
          <li>✏️ <b>管理層改得到核心資料</b>（主要係預算＋通告會出現嘅內文；職員表／時間表鎖住唔准改）：每處改動記錄「原值 → 新值」<b>標亮</b>，寫返班 Sheet＋寫入「區會修訂」行＋CourseLinks 修訂紀錄——CL 喺 App／開 GS／email 都見到改咗咩</li>
          <li>✔ <b>批准＝寫「區會批准」格</b>（參數分頁 label 對位）＋順手填「訓練班電郵」，CL 個 APP 即時見 ✔；開唔到班 Sheet（唔同帳戶）自動改經 <code>/exec</code> 寫＋提示人手 tick</li>
          <li>📢 <b>通告由管理層出（唔再煩 CL）</b>：批完喺「📢 通告＋掛載」列印／存 PDF 交網頁管理員 → 上網後貼 URL 撳「🚀 掛載」自動讀料＋啟用 → 報名流入</li>
          <li>💰 <b>收款核對分頁</b>：報名截止後，對完區帳戶逐筆 tick（寫入班 Sheet AS–AU 已核對收款／核對人／時間；CL 個 APP 即時見 💰✔）；一鍵寄核對摘要俾 CL</li>
          <li>✉️ <b>CL 電郵通知</b>（批准／掛載／收款）：寄俾班領導人，<b>ReplyTo＝班信箱</b>（例 <code>blt2601@skwscout.org.hk</code>）——CL 回覆去班信箱，機房信箱（<code>skw@hkirscout.org.hk</code>）零班務信。班信箱管理建議 Gmail 委派存取＋Google Group（睇 <code>docs/course-email-drive-architecture.md</code>），唔再轉寄 CL 個人電郵</li>
          <li>🔗 <b>連結分頁</b>：GS／Script／Key／Drive 一版管晒＋「📨 俾 CL 嘅開班指引」一鍵複製（開班網址＋開班碼由 Config 帶出）</li>
          <li>🆕 後台新 action：<code>pullCourseSummary</code>／<code>saveCourseApproval</code>／<code>setCoursePaymentCheck</code>／<code>sendCourseEmail</code>／<code>getCourseOpsInfo</code>；CourseLinks 加 <code>gsUrl／approval／approvedAt／approvedBy／revisions</code> 5 欄（<code>setupSheets()</code> 自動補）；Config 加 <code>COURSE_EMAIL_FROM／COURSE_FACTORY_URL／COURSE_FACTORY_CODE</code>。測試：<code>node scripts/test-course-ops-gs.js</code>（15 項）</li>
          <li>↩ <b>已退款 tick（v4.17.2）</b>：<b>分工更正——管理層只理錢（核對收款＋標記退款），接納／唔接納由 CL 喺 App 決定</b>。收款核對每筆加「↩ 已退款」tick（寫班 Sheet AX/AY 已退款／退款核對人，可取消重 tick）——CL 個 APP 見到 ↩ 就知已退錢；班 Script 貼 <code>Refund.gs</code> 就支援 exec 模式</li>
          <li>✉ <b>CL App 寄通知書模組</b>：<code>RegNotice.gs</code> 已備好（course repo）——CL 喺 roster 按「發出接納及不接納通知書」→ 班 Script 自動組版（節次＋報到＋物品）MailApp 寄，ReplyTo＝班信箱，紀錄寫班 Sheet AZ/BA 防重複寄；portal「📬 收生通知」轉做<b>代寄後備</b></li>
          <li>📬 <b>收生通知（v4.17.1）</b>：CL 喺 App 批完收生，「📬 收生通知」分頁一撳寄<b>接納／不接納通知</b>俾申請人——節次＋報到時間＋攜帶物品自動由班 Sheet 帶出，ReplyTo＝班信箱＋副本 CC 班領導人，有通知紀錄＋批量寄</li>
          <li>📧 <b>班信箱唔使係 Gmail</b>：區 domain（skwscout.org.hk）寄存信箱照用——ReplyTo 天然有效；管理＝webmail/IMAP 共用密碼／免費 Gmail POP3（<code>docs/course-email-drive-architecture.md</code> 有逐步）；Config <code>COURSE_EMAIL_FROM_MODE=course</code> 可以連寄件人都用班信箱</li>
          <li>⚠️ 部署：換 <code>Code.gs</code>（v4.17.2）→ <code>setupSheets()</code>（補欄唔清空）→ 重新部署；Config 填 CourseFactory 網址＋開班碼</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.16.0 — 📋 通告全文欄：貼通告連結一次填晒＋成員睇到齊料</h3>
        <ul>
          <li>📋 <b>「由通告網址讀取」升級</b>：除咗原有嘅 通告名／收費（連原價）／名額／截止／資格／節次／場地／聯絡，加讀 <b>班領導人／服裝／備註全文／報名辦法／費用全文（連轉數快戶口）／資助說明</b>，再由標題同網頁標籤拆出<b>徽章／支部</b>——區通告有嘅項目系統齊晒</li>
          <li>🔗 <b>貼 PDF 定帖文頁都得</b>：貼帖文頁會自動跟入面條 PDF 讀正本（網頁管理員嘅擇要係刪減版，名額／服裝／備註等多數冇咗，系統會警告提你）；PDF 係「文字版」先讀到（掃瞄圖會警告）</li>
          <li>📤 <b>CourseLinks 加 5 欄</b>（<code>leader／uniform／remarks／signupText／feeNote</code>）：開班登記帶入 → <code>listCourseLinks</code> 公開回傳 → 成員系統訓練班列表顯示 班領導人／服裝／「付款須知及備註（通告全文）」。舊表 <code>setupSheets()</code> 自動補欄唔清資料；「由訓練班 Sheet 讀取」讀 Print_通告內文都會填同一批欄</li>
          <li>🧑‍🤝‍🧑 <b>多班同掛冇問題</b>：幾個班同時啟用，各自指向自己嘅收表 Script；成員報邊個班，報名就轉發去嗰個班嘅 Script（Key／入數紙夾各自歸屬），互唔干擾（有 10 項 GS 測試 <code>scripts/test-course-links-gs.js</code> 鎖住）</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.16.0）→ <code>setupSheets()</code>（自動補 CourseLinks 5 欄）→ 重新部署。member-portal 想顯示新欄位就套 <code>docs/member-portal-course-fields.patch</code>（一份 patch 包埋 FPS QR；唔套都唔會壞，舊欄照用）</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>🎯 開班登記精簡：淨貼三樣＋兩個讀取掣（舊制）</h3>
        <ul>
          <li>🧭 <b>表單淨返三樣嘢</b>：① 收表 Script（<code>/exec</code>＋Key，CL 交嚟兩行一次過貼都識自動分開）② 入數紙 Drive 資料夾 ③ 通告連結 → 撳「📥 由訓練班 Sheet 讀取」＋「📥 由通告網址讀取」→ 儲存</li>
          <li>📥 <b>「📥 由通告網址讀取」掣補返</b>：上版個 handler 仲喺度但表單掣唔見咗（淨返教學字眼），而家兩個讀取掣並排，加咗接線 regression 測試（<code>scripts/test-training-wiring.ts</code>）防再犯</li>
          <li>🔍 <b>自動填好嘅欄收埋晒</b>：名稱／收費／名額／截止／節次⋯⋯全部收喺「🔍 自動填好嘅資料」，讀取完自動展開俾你檢查先儲存，畫面唔再一嘢彈十幾個格</li>
          <li>🔢 <b>課程代碼唔使填</b>：吉住由後台自動編（<code>cl_…</code>），儲存後會話你知編咗咩；編輯舊班先至見到個代碼格</li>
          <li>ℹ️ 純前端改動；後台 <code>Code.gs</code>／訓練班模版／member-portal 都<b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>📥 舊制開班：通告網址自動讀料（唔使換後台）</h3>
        <ul>
          <li>📥 <b>「🎓 訓練班管理」加「由通告網址讀取」</b>：貼上區網通告 PDF 連結一撳，通告名／收費（連原價）／名額／截止／參加資格／節次／場地／查詢聯絡自動填好——職員唔使再對住通告逐格打字</li>
          <li>🔗 <b>開班登記淨貼三樣</b>：收表 <code>/exec</code>＋Key（CL 交嚟兩行一次過貼都識自動分開）＋入數紙資料夾＋通告連結 → Sheet 讀取＋通告讀取各撳一次 → 檢查 → 儲存即掛上成員系統</li>
          <li>🧾 帖文頁連結都得（會自動跟入面條 PDF）；掃瞄圖 PDF／讀唔到嘅欄會逐項警告，唔會死填。通告編號讀唔到會由檔名（例如 <code>2607.pdf</code>）估</li>
          <li>ℹ️ 純前端＋新 <code>/api/notice</code>（伺服器抓 PDF 解析，唔使再部署 Apps Script，health check 版本不變）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.15.0 — 🛡 寫入防呆：rev 樂觀鎖＋一次過儲存</h3>
        <ul>
          <li>🛡 <b>十個職員同時改都唔撞爛</b>：班 Sheet 加隱藏 <code>_Sync</code> 版本號；讀全文帶 <code>rev</code>，儲存帶返 <code>baseRev</code>——有人快咗一步就唔寫，直接話你邊個幾時改過，叫你重讀再存</li>
          <li>💾 <b>改完一次過存</b>：新 <code>saveCourseBatch</code> 一個 call 存晒（設定格＋完成報告＋證書＋支出）；成批驗證，有錯就乜都唔寫。唔好逐格 auto-save，每格打一次後端</li>
          <li>🔒 全部寫入加鎖排隊，唔會交錯寫爛；支出係 append-only（唔同職員自動唔同行）；區系統推送都會 bump rev</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.15.0）→ 重新部署（唔使跑 setupSheets，冇新表）；訓練班模版覆蓋貼上（新開班用新模版一鍵建表，舊班覆蓋唔好重跑 setup）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>📝 訓練班模版更新 — ✍️ 寫入 API（職員前端基本合約）</h3>
        <ul>
          <li>✍️ <b>每班 Script 加 4 個寫入 API</b>（全部要該班 API Key）：<code>setCourseCells</code> 通用寫格（上限 1000 格，唔識嘅頁自動 skip）／<code>setCompletionRow</code> 完成報告學員列（D 證書／E 合格與否／F 原因）／<code>setCertRow</code> 領取證書（E 證書編號／F 領取日期／G 簽收）／<code>addExpenseRow</code> 實際支出（自動搵下一個空收據行）。對位用學員編號優先、中文姓名後備</li>
          <li>🔄 <b>讀寫合約齊晒</b>：<code>getCourseSheetRaw</code> 讀全文 → 改 → 寫返班 Sheet。將來職員前端（每班獨立，唔入區系統）就係靠呢套；職員以後唔使再開 Google Sheet，班 Sheet 純做每班獨立數據庫</li>
          <li>ℹ️ 純訓練班模版更新，<b>唔使換主後台 Code.gs</b>（health check 維持 v4.14.0）。<b>新開班</b>用新模版一鍵建表；<b>舊班</b>要寫入功能先將新模版覆蓋貼上（千祈唔好重跑 setup，會清空）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.14.0 — 🆕 新制直入試驗：區系統填設定＋自動建班 Sheet＋12 張網頁列印</h3>
        <ul>
          <li>🆕 <b>訓練班管理加「新制直入」分頁</b>（同舊制並存）：成份開班設定（Input01／02／03＋通告人手格）喺區系統填，撳掣即由<b>總模版自動複製</b>班 Sheet＋寫入＋開班登記，仲可以自動分享畀班領導人——<b>連建表都慳返</b></li>
          <li>🔄 <b>雙向同步</b>：呢邊改 → 寫入返班 Sheet；職員喺 Sheet 改（名單／實支／證書）→ 呢邊「由班 Sheet 重讀」即時睇返。舊制人手班睇得＋印得（只讀）</li>
          <li>🖨 <b>12 張列印全部網頁版</b>：通告（複用傳統版式＋FPS QR）／取錄／合格／學員／出席／接納通知書／班職員／收支／財政預算／總會資助／完成報告／領取證書——直接列印 PDF，唔使開 Sheet</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.14.0）→ <code>setupSheets()</code>（自動補 CourseLinks 兩欄＋總模版 Config）→ 重新部署；另開一張空白 Sheet 跑訓練班模版 <code>setupCourseSheet()</code> 做<b>總模版</b>，ID 填入 Config <code>COURSE_TEMPLATE_ID</code>。收報名：CL 喺班 Sheet 用 🎓 選單「🔑 產生 API Key」→ 部署 → 貼返 <code>/exec</code>＋key（唔好跑一鍵建表，會清空）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.13.0 — 📘 訓練班工作簿跟足開班文件格式＋ CL 填一次</h3>
        <ul>
          <li>📘 <b>收表 Script 模版重寫做足全本工作簿</b>：Input01 預算（8 大開支分類＋公式）、Input02 資料（黃格自動帶入＋✓上通告剔格＋20 個預設職位）、Input03 時間表、Input04 支出表、12 張 Print（通告／取錄／合格／學員／出席／接納／收支／班職員／資助／完成報告／財政預算／領取證書，全部自動由 Input／報名數據帶入）、表格回應 36 欄、參數 22 欄（110 項專章＋區會＋地域＋職位等）—— 分頁名／欄位／行位跟足實物，日後其他系統接入都認得</li>
          <li>✍️ <b>CL 填一次流程</b>：ADC 下載模版交 CL → CL 填 Input＋執 Print_通告（標題／節數／名額／截止／報名辦法／查詢自動帶入，只補參加資格／費用／服裝／備註）→ 交區總監審批 → PDF 交網頁管理員上載 ＋ ADC 喺平台開班登記，收費／名額／截止<b>唔使重打</b></li>
          <li>📜 <b>「從訓練班帶入資料」升級</b>：即時由該班 Sheet pull 通告內文（參加資格／費用說明／服裝／備註／查詢／報名辦法／署名代行／檔案編號／發出日期），只填空欄；報名辦法預設成員系統（唔用 Google Form）。通告加兩個欄 <code>feeNote</code>／<code>signupNote</code></li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.13.0）→ <code>setupSheets()</code>（自動補兩欄）→ 重新部署；訓練班模版要更新：<b>新開班</b>用新模版一鍵建表，<b>舊班</b>將新模版覆蓋貼上就得（千祈唔好重跑 setup，會清空）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.12.0 — 📥 開班自動讀 Sheet + 📜 區通告列印 PDF</h3>
        <ul>
          <li>📥 <b>「🎓 訓練班管理」新增「由訓練班 Sheet 讀取」</b>：貼上該班收表 Script <code>/exec</code>＋API Key 一撳，名稱／名額／收費／日期場地／截止／班領導人聯絡等由 <code>Input01</code>／<code>Input02</code> 自動帶入，ADC 唔使再人手重打；已開班都可以用 <code>courseId</code> 重讀。主後台 <code>pullCourseProfile</code> → 該班 Script <code>getCourseProfile</code>（label 對位，容忍實填版同模版版行號差異）</li>
          <li>📜 <b>新卡片「區通告」</b>（職員專用，PDF only）：開新通告 → 掛接訓練班 →「⬇ 從訓練班帶入資料」預填節數／收費／名額／截止 → 補參加資格／備註 →「🖨 列印 PDF」出傳統通告格式（節數表／費用＋FPS QR／報名辦法／署名）→ 上載區網／交總會（圖書館自動收錄）→「↗ 回填訓練班」將區網 PDF 連結寫入 <code>noticeUrl</code>，成員系統該班即跳轉睇真通告</li>
          <li>🔢 <b>通告編號人手輸入</b>（跨類別共用，區內唔重複；只係建議下一個號碼）；報名辦法預設成員系統訓練班頁（Config <code>MEMBER_PORTAL_URL</code>），成員用內置報名表報名，唔再用 Google Form</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.12.0）→ <code>setupSheets()</code>（自動補 <code>Circulars</code> 表＋卡片＋權限）→ 重新部署；舊訓練班要將新收表模版覆蓋貼上先用到自動讀取（唔使重跑 setup）。member-portal <b>唔使改</b></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.11.0 — 🎓 訓練班開班教學 + 收表 Script 模版下載</h3>
        <ul>
          <li>📥 <b>「🎓 訓練班管理」頁頂新增「開班前：下載收表 Script 模版 + 教學」</b>：一撳下載該班專用收表 Script（<code>Code.gs.course.js</code>），照住 7 步做 — 下載 → 開空白 Sheet → 貼上 → RUN SETUP（<code>setupCourseSheet()</code>）→ 部署 → 返嚟貼上 <code>/exec</code> 網址 + API Key + Drive 資料夾 ID → 儲存即完成</li>
          <li>📢 <b>儲存（啟用）即自動掛通告上成員系統</b>：<code>active=TRUE</code> 且未過截止日，成員系統 <code>listCourseLinks</code> 即刻顯示該班（連通告連結），成員即可報名；截止日一過自動收埋</li>
          <li>📁 <b>收表 Script 模版加強</b>：<code>setupCourseSheet()</code> 彈窗而家除咗顯示入數紙資料夾網址，仲會一併顯示<b>資料夾 ID</b>，方便直接貼落「入數紙 Drive 資料夾 ID」欄</li>
          <li>ℹ️ 純前端 + 模版更新，<b>唔使換主後台 Code.gs</b>（後台 health check 版本維持不變）；改咗模版後用 <code>cp gs/Code.gs.course.js public/downloads/Code.gs.course.js.txt</code> 同步下載檔</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.10.0 — 🏢 旅團探訪報告改做總會格式（一鍵出 Excel 交總會）</h3>
        <ul>
          <li>🏢 <b>「📊 探訪報告」頂頂新增「總會季度匯報」</b>：跟香港童軍總會官方「<b>區職員探訪區內旅團匯報</b>」表格 — 標題、期間（例如 2026年1月-3月）、區會、旅團總數 + 八欄（旅號／支部／與旅領袖會面／探訪日期／探訪方式／區職員探訪人數／區已經提供之支援之項目／地域-總會需要跟進之項目），<b>一鍵匯出 .xlsx 就可以直接交總會</b>，唔使再逐格抄</li>
          <li>✍️ <b>總會匯報欄</b>：與旅領袖會面（旅長／副團長／支部團長，有建議值揀）、探訪方式（面談／電話／WhatsApp／Email／其他）、區職員探訪人數、區已經提供之支援之項目 — 快速撳方塊<b>自動填「面談、1 人」</b>（最大機會，唔啱先改）；面見邊個／支援／跟進事後喺「最近登記 → 編輯」先補都得</li>
          <li>📏 匯報格式全自動：日期出「18.1.2026」、冇跟進出「NA」、冇填人數當 1、旅號細到大排好；一筆記錄 = 一行（同旅同日電話一筆 Email 一筆都照分行，跟總會樣本）</li>
          <li>👥 <b>幹部努力統計照舊有</b>（邊個探咗幾多次、探過邊啲旅、未探名單）— 標明係<b>內部</b>，唔會出現喺交總會嗰份 Excel；內部詳細 CSV 都保留</li>
          <li>⚙️ 後台 <code>Visits</code> 表自動加 <code>leaderMet</code>／<code>method</code>／<code>officerCount</code>／<code>support</code> 四欄；<code>getVisitBoard</code> 回傳區會名做表頭。冇升級嘅舊後台都唔會壞（新欄自動略過）</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.10.0）→ 跑一次 <code>setupSheets()</code>（舊 <code>Visits</code> 表自動補四欄，舊資料全部保留）→ 重新部署</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.9.0 — 🎖 獎勵規則修訂 · 消息搬主控台頂 · 聯絡簿改姓名 · 月曆 · 卡片自排</h3>
        <ul>
          <li>🎖 <b>獎勵規則（用戶提供）</b>：長期服務改成 LAY 階梯 — <b>五年獎狀（服務 5 年）→ 十年獎狀（＋5）→ 長期服務獎章（共 15 年）→ 一／二／三星（每 10 年）</b>全部自動推算；<b>香港總監嘉許、高級嘉許、民青局局長嘉許、感謝狀</b>全部改為<b>自行申請，唔會自動推算</b>（高級嘉許唔再由總監嘉許年份計）。貼新 <code>Code.gs</code> → <code>setupSheets()</code> 會自動升級舊設定（你自己改過嘅數值唔會被掂，想套用新預設就喺年期設定撳「↺ 套用建議年期」）</li>
          <li>🗓 <b>民青局局長嘉許有提名期</b>：新提名期「hab」— 區→總會 01-15、總會→民青局 02-03（2026 年度實例 2/3 前交）— 喺「⚙️ 年期設定」可以改，提名頁同提示橫額會倒數</li>
          <li>🚫 名冊狀態新增「<b>沒有提名資格</b>」— 揀咗嘅人無論如何都唔會出現喺提名建議</li>
          <li>🔒 <b>獎勵提名只限 DDC 或以上</b>進入（超管／DC／DDC）；ADC／區職員／區長領袖由 v4.9.0 起睇唔到張卡</li>
          <li>📢 <b>消息發佈搬咗去主控台最頂</b>：一入管理系統就編到（<b>ADC 層級 3 或以上</b>直接新增／編輯／刪除／置頂／下架），唔使再搵卡片 — news 卡片已移除。刪除改為<b>軟刪除</b>：Sheet 留底曾經出現過嘅消息（deleted=TRUE），仲可以一撳還原；/news 變成「完整紀錄」頁</li>
          <li>📇 <b>「聯結簿」改名「聯絡簿」</b>；地域職員<b>姓名可以由 ADC+ 直接改</b>（電話唔變但人會轉）— 改完全區同步，留空即還原官方同步名（存後台 <code>ContactNames</code> 表）</li>
          <li>🏛 <b>地域架構</b>：7 區區總監合併做一個大格，一眼睇晒邊個區邊個做區總監</li>
          <li>🏢 <b>地域房間</b>：預設改為「<b>📅 月曆</b>」模式 — 成個月格仔逐日列晒邊個房邊段時間有人用（可以篩樓層、點日子睇詳情）；逐間房／今日總覽／原版日曆照舊</li>
          <li>🧩 <b>主控台卡片可以自己排次序</b>：拖拽或者 ▲▼ 掣，次序存喺瀏覽器（各用戶各自記住），有「↺ 還原預設次序」；手機版卡片加大更好撳</li>
          <li>🎭 <b>模擬示範版</b>：未登入都可以試晒成個系統 — 登入頁／「🌏 使用地區」有「🎭 模擬示範版」入口（或直接開 <code>?demo=1</code> 連結），一鍵以助理區總監（ADC）身份示範（管理系統大部分都係 ADC 處理），示範版權限全開，咩功能都試到。全部資料屬虛構示範、<b>只存喺你嘅瀏覽器</b>，絕對唔會寫入任何區方後台</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.9.0）→ <code>setupSheets()</code>（自動補 <code>ContactNames</code> 表同 News 新欄，舊資料全部保留）→ 重新部署</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.8.1 — 🏕 旅團探訪（揀方塊 → 儲存 · 一日一個旅一次）</h3>
        <ul>
          <li>🔒 <b>一日一個旅淨係一次</b>：同一日撳返同一個旅（就算轉支部）唔會再入多一筆 —— 方塊會鎖住兼標「呢日已登記」，後台都會擋。同一日探 X、Y、Z 幾個旅照樣得；下個月再探返同一個旅亦都得</li>
          <li>🗺 <b>探訪登記</b>：全區 28 個旅排成<b>方塊磚</b>，未探紅框、探過綠框。撳方塊 = 揀咗（藍色 ✔），一次過可以揀幾個旅，撳「💾 儲存登記」先會入數 —— <b>未撳 Save 唔會寫後台</b></li>
          <li>📆 日期預設今日，<b>Save 嗰日就係探訪日期</b>；聽日入返嚟就係新一日，方塊自動清零，同一個旅今個月探完下個月再探，再撳過就得</li>
          <li>🛡 防呆：揀咗未儲存想離開會提你、儲存前列清單畀你確認、寫唔入嗰啲會留返喺度再試；第二位幹部同一日探同一個旅會問清楚先加佢名下嗰筆</li>
          <li>🎯 <b>一入去只睇自己支部</b>：小童軍 ADC 就淨係見有小童軍團嘅旅，幼童軍／童軍同理；想睇其他支部頂部㩒一下就轉，會記住你嘅揀擇</li>
          <li>📊 <b>DC 報告</b>：揀「由幾月到幾月」（有本季／童軍年度／上下半年／學年快捷掣）→ 即刻有探訪 list、<b>邊個幹部探咗幾多次同探過邊啲旅</b>、仲有邊幾旅未探，一鍵匯出 CSV 交總會</li>
          <li>⚙️ <b>旅團名單</b>：預設已經入咗港島地域官網嘅筲箕灣區 28 個旅（連主辦機構、五個支部團數），可以自己改或者貼上；改完「活動知會」「聯絡簿」嘅旅號清單一齊更新</li>
          <li>⚠️ 要換新 <code>Code.gs</code>（v4.8.1）→ <code>setupSheets()</code>（會建立 <code>Units</code>／<code>Visits</code> 兩張表）→ 重新部署</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.7.3 — ✅ 頒完獎，打勾就登記到新獲獎人</h3>
        <ul>
          <li>✅ 「🏅 提名建議」每行前面多咗一個剔格：頒完獎打勾 → 撳「<b>登記 N 項獲獎</b>」，即刻寫返落名冊（獲獎年份 = 你揀嗰個頒獎年份），佢哋跟住自動跳去計下一級</li>
          <li>🧷 同一個人一次過攞多過一個獎都得，會合併一次過寫</li>
          <li>🛡 後台改為<b>只更新你有改嘅欄</b>：淨係登記獎項年份，唔會清走旅團／職位／服務開始年份／備註</li>
          <li>➕ 加新獲獎領袖仍然有齊三條路：提名建議打勾登記、名冊「＋ 新增成員／編輯」、「⬆️ 匯入名單」貼 Excel</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.7.2 — 🔔 一入獎勵頁就話你知邊個可以被提名</h3>
        <ul>
          <li>🔔 <b>提示橫額</b>：一撳入「🎖 獎勵提名」，最頂即刻話你「而家有 X 位領袖夠期，可以提名」，分開創辦人紀念日／大會操，仲會顯示<b>距區部死線幾多日</b>，🔥 逐個名列埋出嚟</li>
          <li>🔥 <b>名冊標亮</b>：夠期嗰啲人喺「📋 獎勵名冊」會<b>成行標紅</b>、掛住「🔥 可提名」牌，自動排最前；有「只睇夠期可提名」篩選，可以揀標亮邊一年；匯出 CSV 都有「可提名」一欄</li>
          <li>🎖 <b>長期服務獎章</b>：第一個（15 年）唔再自動推算，由你自己入紀錄；<b>一星之後</b>系統照樣每 10 年提你</li>
          <li>📆 「無 → 優良服務獎章」呢一級照設定住（服務滿 7 年），但要慢慢儲返全區領袖嘅<b>委任／服務開始年份</b>先計得到，未填嘅頁面會提你</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.7.1 — 🎖 獎勵年期修訂（跟返實際規則）</h3>
        <ul>
          <li>📆 名冊新增「<b>服務開始</b>」一欄（開始服務／首次委任年份）。<b>優良服務獎章</b>同<b>長期服務獎章</b>係由呢個年份計起，唔係跟上一級</li>
          <li>⏱ 年期跟返實際規則：服務滿 <b>7 年</b> → 優良服務獎章 → <b>5 年</b> → 優異服務獎章 → <b>7 年</b> → 功績榮譽獎章 → <b>5 年</b> → 功績榮譽十字章；獅勳章<b>冇固定年期</b>（有十字章就會列出，標「冇年期規定」）；長期服務獎章 <b>15 年</b>，其後每 <b>10 年</b>加一星</li>
          <li>⚠️ 提名頁會提你「<b>X 人未填服務開始年份</b>」——未填就計唔到入門級嘅獎</li>
          <li>↺ 年期設定加「<b>套用建議年期</b>」掣，一撳還原內建建議（要撳儲存先生效）</li>
          <li>⬆️ 匯入識讀「<code>86th since 2004/01/15</code>」呢類轉會註記做服務開始年份；表頭寫「服務開始」都得</li>
          <li>⚠️ 要換新 <code>Code.gs</code> → <code>setupSheets()</code>（自動補「服務開始」欄）→ 重新部署 → 再喺「⚙️ 年期設定」撳「↺ 套用建議年期」→ 儲存</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.7.0 — 🎖 獎勵提名（名冊 · 自動計夠期 · 年期自己改）</h3>
        <ul>
          <li>🏅 <b>提名建議</b>：揀年份，即刻列出邊個夠期可以提名下一級，分「創辦人紀念日獎勵」「童軍獎勵（大會操）」「自行申請」三組，等最耐嘅排最前，仲有提名截止日倒數同一鍵匯出名單</li>
          <li>📋 <b>獎勵名冊</b>：全區記錄一頁睇晒，可搜尋、按狀態／已有獎項篩選，新增編輯刪除；未確定年份可以寫「2025?」</li>
          <li>⚙️ <b>年期設定</b>：每個獎跟邊個、要相隔幾多年、屬邊個提名期，全部喺網頁改，改完即刻生效；仲可以自己加新獎項（Sheet 會自動補欄）</li>
          <li>⬆️ <b>匯入名單</b>：由你原本份 Excel 直接複製貼上，識得讀 <code>GSA1985</code>、<code>LSM*2005</code>、<code>CCM2025?</code>，亦支援「表頭 + 淨係年份」；可合併更新或清空重寫</li>
          <li>內建 18 個獎項（優良／優異服務獎章、功績榮譽獎章／十字章、銅銀金獅、長期服務獎章及一至四星、香港總監嘉許／高級嘉許、民政及青年事務局局長嘉許、五年／十年獎狀、感謝狀）</li>
          <li>後台 4.7.0：新增 <code>Awards</code> 同 <code>AwardTypes</code> 兩張表；貼新 <code>Code.gs</code> → <code>setupSheets()</code>（補建唔清空）→ 重新部署</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.6.2 — 消息欄位對齊成員系統（要換新 Code.gs）</h3>
        <ul>
          <li>📢 成員系統首頁「最新消息」而家<b>睇到內容同顏色</b>：佢嗰邊讀 <code>content</code> 同 <code>level = info / warning / important</code>，舊後台回嘅係 <code>body</code> 同 <code>warn / urgent</code> ——兩邊都唔會報錯，但成員只會見到<b>空白內容、全部藍色</b>。後台 4.6.2 已對齊</li>
          <li>🎨 <code>/news</code> 類別維持三揀一（🔵 一般／🟡 請留意／🔴 緊急），Sheet 舊資料唔使改，讀寫時自動對應</li>
          <li>🔔 成員系統新加嘅「通告圖書館推送」行 Supabase + Web Push，<b>唔經本後台</b>，區職員唔使做嘢</li>
          <li>🧪 新增 <code>node scripts/check-member-alignment.js</code>：成員系統每次更新後一跑，就知有冇 action 缺漏、欄位名對唔上、或者 proxy 放行咗唔應該公開嘅 action</li>
          <li>⚠️ 請下載新 <code>Code.gs</code> 貼上去 → 執行 <code>setupSheets()</code> → 重新部署，健康檢查應顯示 <code>version 4.6.2</code></li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.6.1 — 一次過借多款物資（一張申請一次批）</h3>
        <ul>
          <li>📦 成員系統一張表揀幾款物資，而家後台原生收（<code>submitStockBatchRequest</code>）：<b>全部夠貨先寫入</b>，任何一款唔夠貨就成批唔寫，唔會出現「寫咗一半」；同一款揀兩次自動合併數量</li>
          <li>🧾 <b>物資借用審批</b>頁面：同一張申請嘅幾款物資合成一組顯示，可以「✅ 一次過批准」「📥 整批歸還」「✕ 整批拒絕」——庫存逐款加減，申請人只收一封通知（唔會收 N 封）</li>
          <li>📨 區職員都只會收到一封「新借物資申請（N 款）」通知</li>
          <li>後台 4.6.1：<code>StockRequests</code> 加 <code>batchRef</code> 欄（<code>setupSheets()</code> 自動補，唔清空）、新增 <code>setStockBatchStatus</code>；單件申請一切照舊</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.6.0 — 消息發佈（成員系統首頁置頂）</h3>
        <ul>
          <li>📢 新卡片 <b>消息發佈</b>（/news）：寫標題＋內容就發到<b>成員系統 member-portal 首頁頂部置頂顯示</b>；呢邊一刪／一下架，嗰邊下次載入即刻消失（純拉取顯示，冇推送）</li>
          <li>🗓 可揀日期（填將來日期＝到嗰日先出現）、<b>自動落架日</b>（過咗自動消失）、類別（🔵 一般／🟡 請留意／🔴 緊急）、詳情連結</li>
          <li>👀 主控台頂部同樣顯示置頂消息，同成員睇到嘅係同一份資料，發完即刻核對到</li>
          <li>🔐 權限：卡片 <code>news</code> = ✏️ 先可以發佈／刪除（預設 DC／SYSADMIN／副區總監（行政・訓練）／區職員），其餘只可睇</li>
          <li>後台 4.6.0：新增 <code>News</code> 工作表 + 公開 action <code>listAnnouncements</code>（成員系統用），另 <code>getAnnouncements</code>／<code>saveAnnouncement</code>／<code>deleteAnnouncement</code>／<code>setAnnouncementPinned</code>／<code>setAnnouncementActive</code>；貼新 <code>Code.gs</code> → 執行 <code>setupSheets()</code>（補建唔清空）即可</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.5.0 — 區年度預算 + 地域房間使用情況 + 聯結簿自動同步 + 地域及總會架構</h3>
        <ul>
          <li>📑 <b>區年度預算</b>完成：直接讀區方 Google Sheet「2025-26 Year Plan」（月份／支部／活動／原收費／人數／區資助／CC 申報／狀態），按月份／按支部／全部活動三種睇法，頂部有全年資助、已完成金額、按類別／支部小計；DC 照舊喺 Sheet 改，10 分鐘內自動同步。換另一張表：Config <code>BUDGET_SHEET_URL</code></li>
          <li>🏢 新卡片 <b>地域房間使用情況</b>（/rooms）：17／18／19 樓逐間房揀，即見「現在使用中／空置」、未來 7／14／30 日逐日時段（活動、單位、人數、聯絡人由事件標題自動拆出）；打通房（1704A／B／1704／1704+1705）互相計入；另有「今日總覽」一頁睇晒 11 間房及「原版日曆」</li>
          <li>📇 <b>聯結簿・港島地域</b>分頁只剩職員直線電話（搵人解決問題用），並<b>自動由港島地域網頁同步</b>職員姓名／電話；<b>總會</b>各署電話電郵亦自動由總會網頁同步。頁尾顯示網頁更新日期及同步時間，讀唔到時自動用內建備援（會標明）</li>
          <li>🏛 新卡片 <b>地域及總會架構</b>（/orgchart）：港島地域總監架構（地域總監→副／助理地域總監→區總監→地域總部總監→助理地域總部總監）及總會（香港總監諮議會＋執行委員會主要職位），職位換人自動跟官網更新；有搜尋</li>
          <li>🗑 刪除「週年會議文件」卡片（<code>setupSheets()</code> 會同步移除 Cards／Perms 舊行）</li>
          <li>後台 4.5.0：Cards 補 <code>rooms</code>／<code>orgchart</code>（全員可看）、<code>budget</code> 由 todo 改 done、Config 補 <code>BUDGET_SHEET_URL</code>；外部網頁／Sheet／日曆全部由 Vercel <code>/api/external</code> 代抓，Apps Script 唔使改權限</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.4.0 — 天氣決策 + 聯結簿 + 帳戶層級／授權 + 隱藏卡片</h3>
        <ul>
          <li>🌦 <b>天氣決策</b>（意外／應變第一個分頁 + 主控台橫額）：自動拉天文台「現正生效警告」，揀戶內／戶外／海上即刻見到 ✅ 如常／⚠️ 留意／⛔ 取消同原因（活動指引通告 04/2018 表一）；可模擬「如果掛黃雨／3 號…」預先睇；AQHI 人手揀</li>
          <li>📇「旅團聯絡簿」改名 <b>聯結簿</b>，分 <b>旅團／港島地域／總會</b> 三個分頁：地域職員直線電話、總監架構、各區區總監、總會 11 個署電話電郵、五個地域辦事處、緊急通報電話；按電話即撥。旅團資料待區方提供後匯入</li>
          <li>🗑 刪除「會議行事曆」卡片（<code>setupSheets()</code> 會同步移除 Cards／Perms 舊行）</li>
          <li>↩️ 每張卡片頁頂及頁尾都有「← 返回主控台」</li>
          <li>👤 <b>帳戶層級</b>：L0 超管（隱藏）→ L1 區總監 → L2 副區總監 → L3 助理區總監 → L4 區職員 → L5 區長／領袖。預設 9 個 @skwscout.org.hk 帳戶（info／dc／ddc.admin／ddc.training／adc.gh／adc.cub／adc.scout／adc.venture／adc.rover），密碼 <code>1234</code>，<b>首次登入必須改密碼</b></li>
          <li>🔑 忘記密碼：寄重設連結去該帳戶登記電郵（24 小時有效、用一次即失效）；登入頁「記住我」；上級可把下級密碼重設回 1234</li>
          <li>🤝 <b>授權／收回</b>：上級把自己現有嘅卡片權限授予層級較低嘅角色協助處理；一鍵收回某角色或全部下級權限</li>
          <li>🙈 <b>卡片開啟／隱藏</b>：超管喺主控台每張卡直接切換；隱藏後其他人一律睇唔到，超管仍可進入（方便私下加功能／升級）</li>
          <li>後台新增 action：<code>requestPasswordReset</code>／<code>resetPassword</code>／<code>getDelegation</code>／<code>delegatePerms</code>／<code>revokePerms</code>；Users 表補 <code>level</code>／<code>mustChangePassword</code>／<code>delegatedBy</code>，Roles 表補 <code>level</code>（只補唔洗）</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.3.0 — 意外／應變完成 + 訓練班收費 QR + 主控台完成標示</h3>
        <ul>
          <li>🚨「意外／應變」卡片完成：<b>即時應變</b>（情境卡＋電話通報清單＋天氣警告對照表＋熱線，全部依總會通告）、<b>完整指引</b>（總會官方 PDF 全部連結）、<b>意外報告</b>（手機直接填，草稿只存本機，按「確定提交」先入後台 <code>IncidentReports</code>）</li>
          <li>意外報告列印／PDF 完全依總會行政署「意外報告」(ACC-RPT 2019/07) 兩頁版面，不適用選項自動加刪除線</li>
          <li>🎓 訓練班管理每班可生成收費 FPS QR（區會戶口＋學費＋課程編號），儲存到 <code>CourseLinks</code>；成員系統 <code>listCourseLinks</code> 會帶 <code>fpsQrPayload</code> 等欄位（member-portal 要改白名單先顯示，見 <code>docs/member-gs-handshake.md</code>）</li>
          <li>主控台卡片：<b>藍色實線框＝已完成</b>、灰色虛線框＝🚧 加入中，一眼睇到改進方向</li>
          <li>已核對活動知會雙向打通：成員系統填 → <code>ActivityNotices</code> → 管理系統 /activity-notices 即見</li>
          <li><code>setupSheets()</code> 會補 <code>IncidentReports</code> 表、CourseLinks 6 個 FPS 欄，並把意外卡片由 todo 改 done（只改仍是舊預設值嘅行）</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.2.4 — FPS QR 即時生成 + 圖片分享</h3>
        <ul>
          <li>主控台「💳 FPS QR Code 製作」：輸入銀碼後即時產生收款 QR，不用再前往外部產生器</li>
          <li>指定預設 FPS ID <code>102866183</code>；兼容 Google Sheet 將純數字帳戶回傳為數字的情況</li>
          <li>可直接複製 QR 圖片、手機系統分享、下載 PNG，並保留複製付款資料作備用</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.2.3 — 補建唔洗資料 + DDC 一鍵批場 + 主控台走馬燈</h3>
        <ul>
          <li><code>setupSheets()</code> 只補缺失表／欄／Config 列，唔清空、唔覆寫你已填嘅格</li>
          <li>DDC 或以上：一鍵批准（試寫鎖＋電郵，失敗自動改密碼）、職員代借、編輯、拒絕</li>
          <li>有權限登入後，主控台 HERO 有好明顯嘅待批走馬燈</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.1.1 — FPS 戶口內建 + 清理規則 URL</h3>
        <ul>
          <li>FPS QR 卡片內建區會戶口（SCOUT ASSOCIATION OF HONG KONG - SHAU KEI WAN DISTRICT / 102866183），Config 可覆蓋</li>
          <li>移除後台 VENUE_RULES_URL / VENUE_TERMS_URL / STOCK_RULES_URL（成員系統已內建，後台唔使再轉發）</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.1.0 — FPS QR 製作卡片</h3>
        <ul>
          <li>新增「💳 FPS QR 製作」卡片：綁定區會轉數快戶口（Config 的 FPS_ACCOUNT_NAME / FPS_ACCOUNT_NUMBER），填銀碼即生成收款 QR，可下載 PNG／複製內容</li>
          <li>setupSheets() 而家會自動「補建缺失卡片同權限行」，升級後重跑一次 setup 就會出現新卡片（唔會洗走資料）</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.0.1 — 訓練班報名修正</h3>
        <ul>
          <li>轉發報名 payload 補回「附加資料」欄（extra），每班收表 Script 現在會如常收到</li>
          <li>報名時後端重新檢查截止日期（deadline）：截止後直接 POST 亦會被拒絕，唔再淨係靠前端過濾</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>v4.0 — 統一後台</h3>
        <ul>
          <li>管理系統 + 成員系統共用一張 Sheet、一份 Code.gs、一個 /exec、一個 API Key</li>
          <li>統一前端 + 各區獨立後台（區目錄 mapping）</li>
          <li>借場一條龍：批准自動 TTLock 限時密碼 → Teamup 轉色 → 電郵申請人</li>
          <li>系統管理員角色 + 前端增改角色 / 權限、外掛市集、維護鎖定</li>
          <li>setup 補建唔清空：重跑唔會洗走已有資料</li>
        </ul>
      </div>
      <div className="info-card">
        <h3>後台程式碼</h3>
        <p style={{ fontSize: 13.5 }}>目前下載檔係完整 <a href="/downloads/Code.gs.txt" download="Code.gs.txt">Code.gs v4.19.1（只追加升級）</a>。已有區資料請先備份，再於原有 Script 覆蓋程式碼、執行 <code>setupSheets()</code> 只補缺並更新原有部署；唔好開新 Sheet 或貼入真實密碼。詳見本頁頂部升級指引。</p>
      </div>
    </>
  );
}
