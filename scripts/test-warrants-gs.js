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
ctx.Utilities.formatDate=()=> '2026-11-30 12:00:00';
test('領取人必填',()=>assert.equal(ctx.completeWarrant_('t','a',' ').ok,false));
test('交收記錄經手人及伺服器日期',()=>{assert.equal(ctx.completeWarrant_('t','a','測試代領人').ok,true); assert.ok(writes.some(([k,v])=>k==='completedBy'&&v==='staff@example.invalid')); assert.ok(writes.some(([k,v])=>k==='completedAt'&&v==='2026-11-30 12:00:00'));});
ctx.readSheet_=()=>[{id:'a',status:'completed'}];
test('重複交收不改舊紀錄',()=>{writes=[];assert.equal(ctx.completeWarrant_('t','a','另一人').ok,false);assert.equal(writes.length,0);});
console.log(`${tests} tests passed`);
// 收信整合：真實 parser 已於上面測試；以下隔離 Gmail/Sheet 邊界。
const stored=[], logs=[];
ctx.readSheet_=name=>name==='Warrants'?stored:logs;
ctx.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:name=>({appendRow:values=>{
 if(name==='Warrants') stored.push(Object.fromEntries(ctx.WARRANT_HEADERS.map((k,i)=>[k,values[i]])));
 else logs.push(Object.fromEntries(['key','messageId','attachment','status','detail','at'].map((k,i)=>[k,values[i]])));
}})})};
ctx.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};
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
