const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { DOMParser } = require('@xmldom/xmldom');
function element(e) { return {
  getName: () => e.localName,
  getText: () => e.textContent,
  getChildren: (name) => Array.from(e.childNodes).filter(n => n.nodeType === 1 && (!name || n.localName === name)).map(element),
}; }
const ctx = vm.createContext({ console, XmlService: {
  getNamespace: () => ({}), parse: xml => ({getRootElement: () => element(new DOMParser().parseFromString(xml, 'text/xml').documentElement)})
}});
vm.runInContext(fs.readFileSync('gs/Code.gs', 'utf8'), ctx);
let tests = 0;
function test(name, f) { f(); console.log('✓', name); tests++; }
const record = ['測試甲', '港島第五十旅童軍團長', '15.11.2026', 'H/PSL004/2026'];
function parse(rows) {
 const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>${rows.map(row=>`<w:tr>${row.map(c=>`<w:tc><w:p><w:r><w:t>${c}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl></w:body></w:document>`;
 const blob = {getBytes:()=>[1], copyBlob(){return this;}, setContentType(){return this;}};
 ctx.Utilities = {unzip:()=>[{getName:()=> 'word/document.xml',getBytes:()=>[1],getDataAsString:()=>xml}]};
 return ctx.parseWarrantDocx_(blob);
}
test('只有年份是待頒發',()=>assert.equal(ctx.warrantKind_('H/DCSL004/2026'),'presentation'));
test('年份後一次續任是待領取',()=>assert.equal(ctx.warrantKind_('H/PASL147/20251'),'collection'));
test('年份後十次續任仍待領取',()=>assert.equal(ctx.warrantKind_('H/PASL147/202510'),'collection'));
test('拒絕無效號碼',()=>assert.throws(()=>ctx.warrantKind_('junk')));
test('日期轉 ISO',()=>assert.equal(ctx.warrantDate_('15.11.2026'),'2026-11-15'));
test('拒絕不存在日期',()=>assert.throws(()=>ctx.warrantDate_('31.02.2026')));
test('閏日',()=>assert.equal(ctx.warrantDate_('29.02.2024'),'2024-02-29'));
test('真 Word 表格含表頭',()=>{
 const r=parse([['姓名','職銜','委任日期','委任書號碼'],record]);
 assert.equal(r.length,1); assert.equal(r[0].name,'測試甲'); assert.equal(r[0].troop,'港島第五十旅');
});
test('區職位不要求旅號',()=>assert.equal(ctx.warrantRecord_(['測試乙','筲箕灣區幼童軍區長','15.11.2026','H/DCSL004/2026']).troop,'區職位'));
test('圖片式 Word 不會空白成功',()=>assert.throws(()=>parse([])));
test('缺欄整份拒絕',()=>assert.throws(()=>parse([record,['測試乙','H/ASL004/2026']])));
ctx.Utilities.formatDate=(date,zone,format)=> format === 'yyyy-MM-dd' ? new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date) : '2026-11-30 12:00:00';
let writes = [];
ctx.requireCardView_ = () => ({access:'view'});
ctx.requireCardEdit_ = () => ({error:'denied'});
ctx.ok = data=>({ok:true,data}); ctx.err = error=>({ok:false,error});
ctx.readSheet_ = () => [{...ctx.warrantRecord_(record),id:'a',recipient:'PRIVATE',sourceMessage:'SECRET'}, {...ctx.warrantRecord_(record),status:'completed',id:'b'}];
test('公開不含內部資料及已交收',()=>{
 const r=ctx.listPublicWarrants_(); assert.equal(r.data.length,1); assert.equal(r.data[0].recipient,undefined); assert.equal(r.data[0].sourceMessage,undefined); assert.equal(r.data[0].number,undefined);
});
test('無編輯權不能交收',()=>assert.equal(ctx.completeWarrant_('bad','a','測試').ok,false));
ctx.requireCardEdit_=()=>({email:'staff@example.invalid'});
ctx.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
ctx.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:()=>({})})};
ctx.rowIndexByCol_=()=>2;
ctx.setCellByHeader_=(_s,_i,k,v)=>writes.push([k,v]);
ctx.Utilities.formatDate=(date,zone,format)=> format === 'yyyy-MM-dd' ? new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date) : '2026-11-30 12:00:00';
test('領取人必填',()=>assert.equal(ctx.completeWarrant_('t','a',' ').ok,false));
test('交收記錄經手人及伺服器日期',()=>{assert.equal(ctx.completeWarrant_('t','a','測試代領人').ok,true); assert.ok(writes.some(([k,v])=>k==='completedBy'&&v==='staff@example.invalid')); assert.ok(writes.some(([k,v])=>k==='completedAt'&&v==='2026-11-30 12:00:00'));});
ctx.readSheet_=()=>[{id:'a',status:'completed'}];
test('重複交收不改舊紀錄',()=>{writes=[];assert.equal(ctx.completeWarrant_('t','a','另一人').ok,false);assert.equal(writes.length,0);});
console.log(`${tests} tests passed`);
// 收信整合：真實 parser 已於上面測試；以下隔離 Gmail/Sheet 邊界。
ctx.sheetHeadersBySheet_=()=>ctx.WARRANT_HEADERS;
const stored=[], logs=[];
ctx.readSheet_=name=>name==='Warrants'?stored:logs;
ctx.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:name=>({appendRow:values=>{
 if(name==='Warrants') stored.push(Object.fromEntries(ctx.WARRANT_HEADERS.map((k,i)=>[k,values[i]])));
 else logs.push(Object.fromEntries(['key','messageId','attachment','status','detail','at'].map((k,i)=>[k,values[i]])));
}})})};
ctx.LockService={getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})};
ctx.Utilities.getUuid=()=>`fake-${stored.length}`;
const attachment={getName:()=> 'test.docx'};
let sender='skwwarrant@gmail.com';
ctx.GmailApp={search:()=>[{getMessages:()=>[{
 getId:()=> 'mail-1',getFrom:()=>sender,getSubject:()=> 'FW: 會知：領取及簽收筲箕灣區之委任書',getAttachments:()=>[attachment]
}]}]};
ctx.parseWarrantDocx_=()=>[ctx.warrantRecord_(record)];
test('正式測試來源可入冊',()=>{ctx.processWarrantMail();assert.equal(stored.length,1);assert.equal(logs[0].status,'ok');});
test('同一電郵重跑不新增',()=>{ctx.processWarrantMail();assert.equal(stored.length,1);assert.equal(logs.length,1);});
logs.length=0;stored[0].status='completed';stored[0].recipient='原代領人';
test('重寄同一號碼不覆蓋已完成交收',()=>{ctx.processWarrantMail();assert.equal(stored.length,1);assert.equal(stored[0].recipient,'原代領人');assert.equal(stored[0].status,'completed');});
logs.length=0; sender='spam@example.invalid';
test('主旨相同但來源不符拒絕處理',()=>{ctx.processWarrantMail();assert.equal(logs.length,0);});
sender='skwwarrant@gmail.com';ctx.parseWarrantDocx_=()=>{throw Error('bad docx');};
test('解析失敗有錯誤紀錄且不入冊',()=>{ctx.processWarrantMail();assert.equal(logs[0].status,'error');assert.equal(stored.length,1);});
test('同一錯誤不會每10分鐘重複寫紀錄',()=>{ctx.processWarrantMail();assert.equal(logs.length,1);});
console.log(`Total ${tests} tests passed`);

test('香港日期不會退一天',()=>assert.equal(ctx.warrantDay_('2026-11-14T16:00:00.000Z'),'2026-11-15'));
test('Date 物件轉香港曆日',()=>assert.equal(ctx.warrantDay_(new Date('2026-11-14T16:00:00.000Z')),'2026-11-15'));
test('四年期到期日係屆滿前一日',()=>assert.equal(ctx.warrantExpiry_('2026-11-15','H/DCSL004/2026'),'2030-11-14'));
test('10 月 1 日兩年期到期日係 9 月 30 日',()=>assert.equal(ctx.warrantExpiry_('2026-10-01','H/PAVSL015/20262'),'2028-09-30'));
test('P 字首兩年並減一日',()=>assert.equal(ctx.warrantExpiry_('2025-10-01','H/PASL147/20256'),'2027-09-30'));
test('非閏年二月屆滿前一日',()=>assert.equal(ctx.warrantExpiry_('2024-02-29','H/PASL147/20241'),'2026-02-28'));
test('閏年二月屆滿前一日',()=>assert.equal(ctx.warrantExpiry_('2024-02-29','H/ASL147/2024'),'2028-02-28'));
test('跨閏年二月屆滿前一日',()=>assert.equal(ctx.warrantExpiry_('2024-03-01','H/ASL147/2024'),'2028-02-29'));
test('缺委任日期不可猜到期日',()=>assert.equal(ctx.warrantExpiry_('','H/ASL147/2024'),''));
test('保留明確舊到期日',()=>assert.equal(ctx.warrantRow_({id:'x',number:'H/PASL147/20256',appointmentDate:'2025-10-01',expiryDate:'2027-09-29',status:'collection'}).expiryDate,'2027-09-29'));
test('無效舊到期日要核對，不能覆寫',()=>assert.equal(ctx.warrantRow_({id:'x',number:'H/PASL147/20256',appointmentDate:'2025-10-01',expiryDate:'invalid',status:'collection'}).needsReview,true));
const formatDate = ctx.Utilities.formatDate;
ctx.Utilities.formatDate=()=> '2030-11-30';
test('到期當日仍有效',()=>assert.equal(ctx.warrantRow_({id:'x',expiryDate:'2030-11-30',status:'collection'}).expired,false));
ctx.Utilities.formatDate=()=> '2030-12-01';
test('翌日已過期',()=>assert.equal(ctx.warrantRow_({id:'x',expiryDate:'2030-11-30',status:'collection'}).expired,true));
ctx.readSheet_=()=>[{id:'x',name:'測試',position:'區職位',expiryDate:'2030-11-30',status:'collection'}];
test('過期資料不公開',()=>assert.equal(ctx.listPublicWarrants_().data.length,0));
ctx.rowIndexByCol_=()=>2;
test('後端拒絕過期交收',()=>assert.equal(ctx.completeWarrant_('t','x','代領人').ok,false));
ctx.Utilities.formatDate=formatDate;
console.log(`Total ${tests} tests passed`);
const headers=Array.from(ctx.WARRANT_HEADERS);
const sheetRows=[headers,
 headers.map(h=>({name:'舊測試甲',position:'港島第五十旅童軍團長',troop:'港島第五十旅',number:'H/PSL001/20251',expiryDate:'2027-09-30'}[h] || '')),
 headers.map(h=>({name:'舊測試乙',position:'區職位',troop:'筲箕灣區',number:'H/DCSL002/2026',appointmentDate:'2026-11-15',recipient:'舊代領人'}[h] || ''))];
ctx.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:()=>({getDataRange:()=>({getValues:()=>sheetRows})})})};
ctx.sheetHeadersBySheet_=()=>headers;
ctx.setCellByHeader_=(_s,row,k,value)=>{sheetRows[row-1][headers.indexOf(k)]=value;};
let uuid=0;ctx.Utilities.getUuid=()=>`new-${++uuid}`;
test('貼上資料只補空白、不覆蓋舊到期日',()=>{
 const result=ctx.prepareWarrantRows_('t');assert.equal(result.data.updated,2);assert.equal(result.data.errors.length,0);
 assert.equal(sheetRows[1][headers.indexOf('expiryDate')],'2027-09-30');
 assert.equal(sheetRows[1][headers.indexOf('status')],'collection');
 assert.equal(sheetRows[2][headers.indexOf('status')],'completed');
 assert.equal(sheetRows[2][headers.indexOf('expiryDate')],'2030-11-14');
});
test('補齊重跑不改已有欄位',()=>assert.equal(ctx.prepareWarrantRows_('t').data.updated,0));
sheetRows.push([...sheetRows[1]]);
test('貼入重複號碼／ID有行號錯誤',()=>assert.equal(ctx.prepareWarrantRows_('t').data.errors.length,2));
console.log(`Final ${tests} tests passed`);
