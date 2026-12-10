/**
 * 🎭 模擬示範版引擎測試（v4.9.0）
 * 行法：node --experimental-strip-types scripts/test-demo-engine.ts
 * 示範身份統一：助理區總監（ADC）· 權限全開（mockAdmin；成人獎勵除外）— 驗證
 * demoCall／demoExternal 同真後台語義一致（軟刪除、一日一旅一次、死線儲存…）。
 */
import assert from 'node:assert';
import { demoCall, demoExternal, resetDemoData } from '../lib/demo/engine.ts';
import { DEMO_TOKEN, demoDefaultMatrix, freshDemoDb } from '../lib/demo/seed.ts';
import { canViewYmisRole } from '../lib/accountRoles.ts';

// 示範引擎會用 window.sessionStorage 存快照；喺 Node 度 stub 一個，順便測得到版本升級。
const demoStore = new Map<string, string>();
(globalThis as any).window = {
  sessionStorage: {
    getItem: (k: string) => (demoStore.has(k) ? (demoStore.get(k) as string) : null),
    setItem: (k: string, v: string) => { demoStore.set(k, String(v)); },
    removeItem: (k: string) => { demoStore.delete(k); },
  },
};
const SNAPSHOT_KEY = 'portal_demo_state_v1';

let pass = 0;
function check(name: string, fn: () => void) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${e instanceof Error ? e.message : e}`); process.exitCode = 1; }
}
async function checkAsync(name: string, fn: () => Promise<void>) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${e instanceof Error ? e.message : e}`); process.exitCode = 1; }
}

const T = { adc: 'demo-adc', bad: 'nope' };

resetDemoData();

// ── 1. 登入 ──
check('login：任何電郵密碼都入到同一個 ADC 示範身份（權限全開）', () => {
  const r = demoCall('login', { email: 'whatever@x', password: '' }, 'POST');
  assert.ok(r.ok);
  assert.strictEqual(r.data.role, 'ADC_SCOUT');
  assert.strictEqual(r.data.level, 3);
  assert.strictEqual(r.data.mockAdmin, true);
  assert.strictEqual(r.data.isAdmin, true);
  assert.strictEqual(r.data.canManageAccounts, true);
  assert.strictEqual(r.data.token, 'demo-adc');
});

// ── 2. 卡片 ──
check('getCards：權限全開 — 主卡全部 edit + 5 張子權限偽卡；冇 news／unit；連成人獎勵（awards）都收起；壞 token 被擋', () => {
  const r = demoCall('getCards', { token: T.adc }, 'GET');
  assert.ok(r.ok);
  const ids = r.data.map((c: any) => c.cardId);
  const mainCards = r.data.filter((c: any) => !c.subPerm);
  const subCards = r.data.filter((c: any) => c.subPerm);
  assert.strictEqual(mainCards.length, 18, 'v4.36.0 再加 Teamup 區會行事曆卡');
  assert.strictEqual(freshDemoDb().schemaVersion, 9, '新示範資料用 schema v9');
  assert.strictEqual(subCards.length, 5);
  assert.deepStrictEqual(subCards.map((c: any) => c.cardId).sort(), ['activity', 'troopContacts', 'troopDirectory', 'troopRequests', 'visit']);
  assert.ok(subCards.filter((c: any) => c.cardId !== 'troopContacts').every((c: any) => c.parentId === 'troop'));
  assert.strictEqual(subCards.find((c: any) => c.cardId === 'troopContacts').parentId, 'contacts');
  assert.ok(!mainCards.some((c: any) => c.cardId === 'activity' || c.cardId === 'unit'));
  assert.strictEqual(ids.indexOf('unit'), -1, '旅團管理系統已刪');
  assert.ok(mainCards.some((c: any) => c.cardId === 'troop' && c.url === '/troop'), '只有一張旅團入口卡');
  assert.ok(ids.indexOf('circulars') >= 0, '區通告卡要喺示範版出現');
  assert.ok(ids.indexOf('debitNote') >= 0, 'DEBIT NOTE 要喺示範版提供虛構預覽');
  assert.ok(ids.indexOf('districtCalendar') >= 0, '區會行事曆卡要喺示範版出現');
  assert.ok(r.data.every((c: any) => c.access === 'edit'));
  assert.strictEqual(ids.indexOf('awards'), -1, '成人獎勵提名唔喺示範範圍');
  assert.strictEqual(ids.indexOf('news'), -1, 'news 卡已移除（消息喺主控台頂）');
  assert.strictEqual(r.data.find((c: any) => c.cardId === 'rooms').title, '區總部及地域房間使用情況');
  const bad = demoCall('getCards', { token: T.bad }, 'GET');
  assert.strictEqual(bad.ok, false);
});

check('示範權限矩陣：rooms 全員可看，審批卡唔畀 ADC；mockAdmin 仍可示範所有功能', () => {
  const matrix = demoDefaultMatrix();
  assert.strictEqual(matrix.visit.ADC_SCOUT, 'view');
  assert.strictEqual(matrix.visit.DDC_ADMIN, 'edit');
  assert.strictEqual(matrix.troopDirectory.ADC_SCOUT, 'edit');
  assert.strictEqual(matrix.troopDirectory.STAFF, 'view');
  assert.strictEqual(matrix.troopContacts.ADC_SCOUT, 'view', '私隱聯絡：ADC 預設唯讀');
  assert.strictEqual(matrix.troopContacts.STAFF, 'edit');
  assert.strictEqual(matrix.troopRequests.ADC_SCOUT, 'edit');
  assert.strictEqual(matrix.activity.ADC_SCOUT, 'view', '活動知會：ADC 預設唯讀');
  assert.strictEqual(matrix.activity.STAFF, 'edit');
  assert.strictEqual(matrix.activity.DDC_TRAINING, 'edit');
  assert.strictEqual(matrix.activity.SYSADMIN, 'edit');
  assert.strictEqual(matrix.districtCalendar.DDC_ADMIN, 'edit');
  assert.strictEqual(matrix.districtCalendar.STAFF, 'edit');
  assert.strictEqual(matrix.districtCalendar.ADC_SCOUT, 'view');
  assert.strictEqual(matrix.unit, undefined, '已刪卡不留權限行');
  assert.strictEqual(matrix.rooms.ADC_SCOUT, 'view');
  assert.strictEqual(matrix.rooms.STAFF, 'view');
  assert.strictEqual(matrix.venueReg.ADC_SCOUT, '');
  assert.strictEqual(matrix.venueReg.STAFF, 'edit');
  assert.strictEqual(matrix.venueReg.DDC_ADMIN, 'edit');
  assert.strictEqual(matrix.debitNote.DC, 'edit');
  assert.strictEqual(matrix.debitNote.SYSADMIN, 'edit');
  assert.strictEqual(matrix.debitNote.DDC_ADMIN, 'edit');
  assert.strictEqual(matrix.debitNote.STAFF, 'edit');
  assert.strictEqual(matrix.debitNote.DDC_TRAINING, '');
  assert.strictEqual(matrix.debitNote.ADC_SCOUT, '');
  assert.ok(demoCall('getCards', { token: T.adc }, 'GET').data.some((c: any) => c.cardId === 'venueReg'), '示範 mockAdmin 屬特權身份');
});

check('YMIS：卡片只給總監級／職員；示範按掣只回完全虛構登入資料', () => {
  for (const role of ['SYSADMIN', 'DC', 'DDC_ADMIN', 'DDC_TRAINING', 'ADC_SCOUT', 'ADC_GH', 'STAFF']) {
    assert.strictEqual(canViewYmisRole(role), true);
  }
  for (const role of ['DL', 'LEADER', 'AL', '']) assert.strictEqual(canViewYmisRole(role), false);
  const matrix = demoDefaultMatrix();
  assert.strictEqual(matrix.ymis.ADC_SCOUT, 'view');
  assert.strictEqual(matrix.ymis.STAFF, 'view');
  assert.strictEqual(matrix.ymis.LEADER, undefined);
  const card = demoCall('getCards', { token: T.adc }, 'GET').data.find((c: any) => c.cardId === 'ymis');
  assert.strictEqual(card.url, '/ymis');
  const r = demoCall('getYmisCredentials', { token: T.adc }, 'POST');
  assert.ok(r.ok && r.data.configured);
  assert.ok(r.data.username.startsWith('DEMO-') && r.data.password.startsWith('DEMO-'));
  assert.strictEqual(demoCall('getYmisCredentials', { token: T.bad }, 'POST').ok, false);
  assert.strictEqual(demoCall('getYmisCredentials', { token: T.adc }, 'GET').ok, false);
});

// ── 3. 消息：軟刪除＋公開過濾 ──
check('消息：發佈 → 軟刪除留底 → 還原；公開 list 永遠冇已刪／未到期', () => {
  const created = demoCall('saveAnnouncement', { token: T.adc, announcement: { title: '測試消息', body: '內容', date: '2099-01-01', pinned: false, level: 'info' } }, 'POST');
  assert.ok(created.ok && created.data.created);
  const id = created.data.id;

  const pub1 = demoCall('listAnnouncements', {}, 'GET');
  assert.strictEqual(pub1.data.some((a: any) => a.id === id), false, '將來日期唔應該出現喺公開 list');

  const del = demoCall('deleteAnnouncement', { token: T.adc, id }, 'POST');
  assert.ok(del.ok && del.data.deleted);
  const admin = demoCall('getAnnouncements', { token: T.adc }, 'GET');
  const row = admin.data.find((a: any) => a.id === id);
  assert.ok(row && row.deleted === true && row.deletedBy, '軟刪除要留底');

  const res = demoCall('restoreAnnouncement', { token: T.adc, id }, 'POST');
  assert.ok(res.ok && res.data.restored);
  const admin2 = demoCall('getAnnouncements', { token: T.adc }, 'GET');
  assert.strictEqual(admin2.data.find((a: any) => a.id === id).deleted, false);
});
check('消息：預設有一條已刪除示範行（an-04）；公開 list 過濾正確', () => {
  const admin = demoCall('getAnnouncements', { token: T.adc }, 'GET');
  const del = admin.data.find((a: any) => a.id === 'an-04');
  assert.ok(del && del.deleted === true && del.deletedAt && del.deletedBy);
  const pub = demoCall('listAnnouncements', {}, 'GET');
  assert.strictEqual(pub.data.some((a: any) => a.id === 'an-04'), false, '已刪消息唔可以出現喺公開 list');
  assert.ok(pub.data.some((a: any) => a.id === 'an-01' && a.pinned === true));
  const pinnedOnly = demoCall('listAnnouncements', { pinnedOnly: '1' }, 'GET');
  assert.ok(pinnedOnly.data.every((a: any) => a.pinned === true));
});
check('消息：未登入（壞 token）管理被擋', () => {
  const r = demoCall('saveAnnouncement', { token: T.bad, announcement: { title: 'x', body: 'y' } }, 'POST');
  assert.strictEqual(r.ok, false);
});

// ── 4. 獎勵（v4.9.0） ──
check('成人獎勵（awards）不設示範：全部動作統一擋（連讀取）', () => {
  const board = demoCall('getAwardsBoard', { token: T.adc }, 'GET');
  assert.strictEqual(board.ok, false);
  ['saveAwardMember', 'deleteAwardMember', 'importAwardMembers', 'saveAwardTypes', 'saveAwardDeadlines'].forEach(a => {
    const r = demoCall(a, { token: T.adc }, 'POST');
    assert.strictEqual(r.ok, false, `${a} 應該被擋`);
  });
});

// ── 5. 旅團探訪 ──
check('saveVisit：一日一個旅一次（同人）→ 唔會重複；第二位幹部就加一筆', () => {
  const before = demoCall('getVisitBoard', { token: T.adc }, 'GET').data.visits.length;
  const v = { troop: '60', section: 'scout', visitDate: '2026-10-01', kind: 'section', note: '首次' };
  const r1 = demoCall('saveVisit', { token: T.adc, visit: v }, 'POST');
  assert.ok(r1.ok);
  const after1 = demoCall('getVisitBoard', { token: T.adc }, 'GET').data.visits.length;
  assert.strictEqual(after1, before + 1);
  const again = demoCall('saveVisit', { token: T.adc, visit: { ...v, note: '再探' } }, 'POST');
  assert.strictEqual(again.ok, false, '不帶 id 的新增不得暗中更新既有紀錄');
  const edited = demoCall('saveVisit', { token: T.adc, visit: { ...v, id: r1.data.id, note: '明確修改' } }, 'POST');
  assert.strictEqual(edited.ok, true, '示範 mockAdmin 可明確帶 id 修改');
  const after2 = demoCall('getVisitBoard', { token: T.adc }, 'GET').data.visits.length;
  assert.strictEqual(after2, after1, '同一日同一旅再儲 → 合併，唔加筆');
  // 第二位幹部：另一個示範 token（照樣 map 做 ADC 身份，但 visitorEmail 同）→ 模擬唔到；
  // 引擎用 session 身份判斷，示範版一律同一人 → 合併（語義：同一示範用戶）
  demoCall('saveVisit', { token: 'demo-adc2', visit: v }, 'POST');
  const directory = demoCall('getTroopDirectoryBoard', { token: T.adc }, 'GET');
  assert.strictEqual(directory.data.permissionsVersion, 1);
  assert.ok(directory.data.canEdit && !('visits' in directory.data));
  assert.deepStrictEqual(directory.data.units.find((x: any) => x.troop === '1745').sections, { gh: '', cub: '', scout: '1', venture: '', rover: '' });
  const after3 = demoCall('getVisitBoard', { token: T.adc }, 'GET').data.visits.length;
  assert.strictEqual(after3, after2, '示範版只有一個身份：同日同旅再儲照合併');
});
check('getVisitBoard：ADC_SCOUT defaultSection=scout；旅在冊＋五支部', () => {
  const b = demoCall('getVisitBoard', { token: T.adc }, 'GET');
  assert.strictEqual(b.data.me.defaultSection, 'scout');
  assert.ok(b.data.units.length >= 9);
  assert.ok(b.data.sections.length === 5);
});
check('v4.29.0 團階層：getVisitBoard 帶 unitSectionsReady＋示範列；saveUnitSections 整份覆寫', () => {
  const b = demoCall('getVisitBoard', { token: T.adc }, 'GET');
  assert.strictEqual(b.data.unitSectionsReady, true);
  assert.strictEqual(b.data.unitSections.length, 3, '示範庫有 3 列（含 60 非公開）');
  const scout206 = b.data.unitSections.find((x: any) => x.troop === '206' && x.section === 'scout');
  assert.ok(scout206 && /禮堂/.test(scout206.location));
  const save = demoCall('saveUnitSections', {
    token: T.adc,
    rows: [{ troop: '17', section: 'cub', unitCode: '', meetingTime: '示範時間', location: '示範地點',
      instagramUrl: '', facebookUrl: '', websiteUrl: '', active: true, publicVisible: true }],
  }, 'POST');
  assert.ok(save.ok);
  assert.strictEqual(save.data.count, 1);
  const after = demoCall('getVisitBoard', { token: T.adc }, 'GET');
  assert.strictEqual(after.data.unitSections.length, 1);
  assert.strictEqual(after.data.unitSections[0].troop, '17');
  resetDemoData();
});

check('🔒 旅團聯絡／📨 聯絡區會（示範）：seed 資料、新增聯絡、公開提交申請及處理狀態', () => {
  const perms = demoCall('getPerms', { token: T.adc }, 'GET');
  assert.strictEqual(perms.data.subPerms.length, 5, 'getPerms 要帶子分頁清單');
  assert.strictEqual(perms.data.subPerms.find((x: any) => x.id === 'activity').parentId, 'troop');
  assert.strictEqual(perms.data.subPerms.find((x: any) => x.id === 'troopContacts').parentId, 'contacts');
  const board = demoCall('getTroopContacts', { token: T.adc }, 'GET');
  assert.ok(board.ok);
  assert.strictEqual(board.data.contacts.length, 4);
  assert.strictEqual(board.data.scopeSection, '', '示範 mockAdmin 無支部範圍');
  assert.ok(board.data.canEdit);
  const saved = demoCall('saveTroopContact', { token: T.adc, contact: { troop: '17', contactRole: 'leader', section: 'scout', name: '新委任童軍團長（示範）', phone: '9000 1111', email: '' } }, 'POST');
  assert.ok(saved.ok);
  assert.strictEqual(demoCall('getTroopContacts', { token: T.adc }, 'GET').data.contacts.length, 5);
  assert.ok(demoCall('deleteTroopContact', { token: T.adc, id: saved.data.id }, 'POST').ok);
  const req = demoCall('submitVisitRequest', { type: 'invite', troop: '206', section: 'scout', activityName: '示範檢閱', purpose: '誠邀區幹部出席主禮', wantReply: false, contact: '唔應該保存' }, 'POST');
  assert.ok(req.ok && /^TR-/.test(req.data.refCode), '公開提交毋須登入');
  const inbox = demoCall('getVisitRequests', { token: T.adc }, 'GET');
  const mine = inbox.data.requests.find((x: any) => x.id === req.data.id);
  assert.ok(mine);
  assert.strictEqual(mine.contact, '', '唔要回覆就唔存聯絡方式');
  assert.ok(demoCall('setVisitRequestStatus', { token: T.adc, id: req.data.id, patch: { status: 'done' } }, 'POST').ok);
  resetDemoData();
});

// ── 6. 聯絡簿 ──
check('聯絡簿：改姓名 → round-trip；留空還原', () => {
  const s1 = demoCall('saveContactName', { token: T.adc, key: '地域秘書|2882 7001|0', name: '測試姓名' }, 'POST');
  assert.ok(s1.ok);
  const g1 = demoCall('getContactNames', { token: T.adc }, 'GET');
  assert.strictEqual(g1.data.names['地域秘書|2882 7001|0'], '測試姓名');
  demoCall('saveContactName', { token: T.adc, key: '地域秘書|2882 7001|0', name: '' }, 'POST');
  const g2 = demoCall('getContactNames', { token: T.adc }, 'GET');
  assert.strictEqual(g2.data.names['地域秘書|2882 7001|0'], undefined, '留空 = 還原同步名');
});

// ── 7. 帳戶／借場／借物資／收件箱 ──
check('帳戶管理：權限全開 — getUsers／batchCreateUsers 行到', () => {
  const g = demoCall('getUsers', { token: T.adc }, 'GET');
  assert.ok(g.ok && g.data.length >= 5);
  const c = demoCall('batchCreateUsers', { token: T.adc, users: [{ email: 'new1@demo', displayName: '新幹部', role: 'AL' }] }, 'POST');
  assert.ok(c.ok && c.data.created === 1);
});
check('借場：approve 出入場密碼；公開申請入 pending inbox', () => {
  const a = demoCall('approveVenueBooking', { token: T.adc, id: 'vb-01' }, 'POST');
  assert.ok(a.ok && /^\d{6}$/.test(a.data.password));
  const sub = demoCall('submitVenueRequest', { venueId: 'v-02', purpose: '測試借用', startDate: '2026-12-01', name: '測試人', phone: '9xxx', troop: '60' }, 'POST');
  assert.ok(sub.ok && sub.data.refCode);
  const inbox = demoCall('getPendingInbox', { token: T.adc }, 'GET');
  assert.ok(inbox.data.venue.some((v: any) => v.id === sub.data.id));
  const unlock = demoCall('venueUnlock', { token: T.adc }, 'POST');
  assert.ok(unlock.ok && unlock.data.simulated);
  assert.match(unlock.data.msg, /沒有發送實體開鎖指令/);
  assert.strictEqual(demoCall('venueUnlock', { token: T.bad }, 'POST').ok, false, '示範開鎖仍須有效登入');
});
check('借物資：批次狀態一次過更新兩筆（同一 batchRef）', () => {
  const r = demoCall('setStockBatchStatus', { token: T.adc, batchRef: 'B-26090201', status: 'approved' }, 'POST');
  assert.ok(r.ok && r.data.count === 2);
  const reqs = demoCall('getStockRequests', { token: T.adc }, 'GET');
  assert.ok(reqs.data.filter((x: any) => x.batchRef === 'B-26090201').every((x: any) => x.status === 'approved'));
});

// ── 8. 外部資料 ──
check('extRegionStaff／extRegionOrg：示範資料形狀正確', () => {
  const st = demoExternal('regionStaff', {});
  assert.strictEqual(st.data.rows.length, 5);
  assert.ok(st.data.rows[0].post && st.data.rows[0].name && st.data.rows[0].tel);
  const org = demoExternal('regionOrg', {});
  assert.strictEqual(org.data.groups.length, 3);
  const dcGroup = org.data.groups.find((g: any) => g.id === 'reg-dc');
  assert.strictEqual(dcGroup.members.length, 7, '7 區總監合一大格嘅資料源');
});
check('extRooms：11 間房、每房 3 個示範事件；月曆日期以香港時間處理', () => {
  const todayHk = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const r = demoExternal('rooms', { from: todayHk, days: '14' });
  assert.strictEqual(r.data.rooms.length, 11);
  assert.strictEqual(r.data.from, Date.parse(`${todayHk}T00:00:00+08:00`));
  r.data.rooms.forEach((room: any) => {
    assert.ok(room.ok && room.events.length >= 3);
  });
});
check('區總部確認借用：獨立 Teamup 示範時段、要 rooms 權限同合法日期', () => {
  const todayHk = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const allowed = demoCall('getDistrictHqBookings', { token: T.adc, from: todayHk, days: 14 }, 'POST');
  assert.ok(allowed.ok && allowed.data.configured);
  assert.ok(allowed.data.events.some((e: any) => e.uid.includes('manual')), '包括直接喺 Teamup 加嘅時段');
  assert.ok(allowed.data.events.every((e: any) => e.summary === '已確認借用'));
  assert.strictEqual(demoCall('getDistrictHqBookings', { token: T.bad, from: todayHk, days: 14 }, 'POST').ok, false);
  assert.strictEqual(demoCall('getDistrictHqBookings', { token: T.adc, from: '2026-02-30', days: 61 }, 'POST').ok, false);
});
check('extBudget：rows＋summary', () => {
  const b = demoExternal('budget', {});
  assert.ok(b.data.rows.length >= 5 && b.data.summary.length >= 3);
});

// ── 9. 區通告＋開班自動帶入 ──
check('通告：3 張種子＋suggestedNo＝最大編號＋1；published 未過期＝接受報名中＋掛接班 snapshot', () => {
  const b = demoCall('getCirculars', { token: T.adc }, 'GET');
  assert.ok(b.ok);
  assert.strictEqual(b.data.items.length, 3);
  assert.strictEqual(b.data.suggestedNo, '2613');
  const pub = b.data.items.find((n: any) => n.id === 'cr-01');
  assert.ok(pub && pub.isOpen === true);
  assert.ok(pub.course && pub.course.courseId === 'cl-01', '掛接訓練班 snapshot');
  assert.strictEqual(typeof pub.url, 'undefined', 'PDF-only：唔再有公開 url 欄');
  const bad = demoCall('getCirculars', { token: T.bad }, 'GET');
  assert.strictEqual(bad.ok, false);
});
check('通告：編號重複被擋；開草稿→發佈（publishedAt 只設一次）→截止→封存→刪除', () => {
  const dup = demoCall('saveCircular', { token: T.adc, circular: { circularNo: '2607', title: '撞號' } }, 'POST');
  assert.strictEqual(dup.ok, false);
  const created = demoCall('saveCircular', { token: T.adc, circular: { circularNo: '2613', title: '測試通告', category: '訓練班', sessions: [{ date: 'd', time: 't', venue: 'v' }], feeNote: '費用說明', signupNote: '報名辦法', status: 'draft' } }, 'POST');
  assert.ok(created.ok && created.data.created);
  const id = created.data.id;
  const gotNew = demoCall('getCirculars', { token: T.adc }, 'GET').data.items.find((n: any) => n.id === id);
  assert.strictEqual(gotNew.feeNote, '費用說明');
  assert.strictEqual(gotNew.signupNote, '報名辦法');
  const p1 = demoCall('setCircularStatus', { token: T.adc, id, status: 'published' }, 'POST');
  assert.ok(p1.ok);
  const at1 = demoCall('getCirculars', { token: T.adc }, 'GET').data.items.find((n: any) => n.id === id).publishedAt;
  assert.ok(at1, '首次發佈要設 publishedAt');
  demoCall('setCircularStatus', { token: T.adc, id, status: 'closed' }, 'POST');
  const at2 = demoCall('getCirculars', { token: T.adc }, 'GET').data.items.find((n: any) => n.id === id).publishedAt;
  assert.strictEqual(at2, at1, '之後轉 status 唔可以再郁 publishedAt');
  assert.ok(demoCall('setCircularStatus', { token: T.adc, id, status: 'archived' }, 'POST').ok);
  assert.strictEqual(demoCall('setCircularStatus', { token: T.adc, id, status: 'bogus' }, 'POST').ok, false);
  assert.ok(demoCall('deleteCircular', { token: T.adc, id }, 'POST').ok);
  assert.strictEqual(demoCall('deleteCircular', { token: T.adc, id }, 'POST').ok, false, '刪咗再刪要報錯');
});
check('pullCourseProfile：冇 URL 被擋；有 URL 回示範 profile（Input02 結構：節次顯示＋班領導人）', () => {
  assert.strictEqual(demoCall('pullCourseProfile', { token: T.adc }, 'POST').ok, false);
  const r = demoCall('pullCourseProfile', { token: T.adc, scriptExecUrl: 'https://script.google.com/x/exec', scriptApiKey: 'k' }, 'POST');
  assert.ok(r.ok);
  assert.ok(r.data.courseName && r.data.deadline && r.data.quota && r.data.fee);
  assert.ok(Array.isArray(r.data.sessions) && r.data.sessions.length >= 2);
  assert.ok(r.data.sessions.some((x: any) => x.showOnCircular && x.displayDate), '至少一節上通告');
  assert.ok(r.data.leader && /班領導人/.test(r.data.leader.role), '要有班領導人');
  assert.ok(r.data.circular && r.data.circular.feeText && r.data.circular.signupText, '要有 Print_通告內文');
  assert.ok(Array.isArray(r.data.circular.remarks) && r.data.circular.remarks.length >= 1);
});

check('新制直入：createCourseSheet 冇班名被擋；成功回 sheetId＋開班登記', () => {
  assert.strictEqual(demoCall('createCourseSheet', { token: T.adc, setup: {}, cells: [] }, 'POST').ok, false);
  const r = demoCall('createCourseSheet', {
    token: T.adc, link: { courseId: 'cl-n1', title: '示範新班' },
    setup: { courseName: '示範新班', clEmail: 'cl@demo' }, cells: [{ tab: 'Input01 訓練班預算', row: 1, col: 2, value: '示範新班' }],
  }, 'POST');
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.data.courseId, 'cl-n1');
  assert.ok(String(r.data.sheetId).startsWith('demo-sheet-'));
  assert.strictEqual(r.data.cellsApplied, 1);
  assert.strictEqual(r.data.sharedTo, 'cl@demo');
  const g = demoCall('getCourseSetup', { token: T.adc, courseId: 'cl-n1' }, 'POST');
  assert.ok(g.ok);
  assert.strictEqual(g.data.setup.courseName, '示範新班');
});

check('新制直入：push 要有 sheetId；成功更新 setupJson', () => {
  const noSheet = demoCall('pushCourseSetup', { token: T.adc, courseId: 'cl-02', setup: {}, cells: [] }, 'POST');
  assert.strictEqual(noSheet.ok, false);
  assert.ok(/人手建表/.test(noSheet.error || ''));
  const r = demoCall('pushCourseSetup', { token: T.adc, courseId: 'cl-01', setup: { courseName: '改咗' }, cells: [] }, 'POST');
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.data.pushed, true);
  const g = demoCall('getCourseSetup', { token: T.adc, courseId: 'cl-01' }, 'POST');
  assert.strictEqual(g.data.setup.courseName, '改咗');
});

check('新制直入：pullCourseSheetRaw 回 12 tabs；getCourseSetup 冇 setup 回 null', () => {
  assert.strictEqual(demoCall('pullCourseSheetRaw', { token: T.adc }, 'POST').ok, false);
  const r = demoCall('pullCourseSheetRaw', { token: T.adc, courseId: 'cl-01' }, 'POST');
  assert.ok(r.ok, JSON.stringify(r));
  ['input01', 'input02', 'input03', 'input04', 'resp', 'paramsWX', 'notice', 'accept',
    'finance', 'completion', 'cert', 'subsidy', 'pulledAt'].forEach(k => assert.ok(k in r.data, '缺 ' + k));
  assert.ok(r.data.input02.length > 40 && r.data.input01.length > 100);
  const g = demoCall('getCourseSetup', { token: T.adc, courseId: 'cl-02' }, 'POST');
  assert.ok(g.ok);
  assert.strictEqual(g.data.setup, null);
  const bad = demoCall('getCourseSetup', { token: T.bad, courseId: 'cl-01' }, 'POST');
  assert.strictEqual(bad.ok, false);
});

// ── DEBIT NOTE 後端帳簿對應的本地示範引擎 ──
check('DEBIT NOTE：示範帳簿有虛構舊單，新增／更新後可重讀且擋重複 Ref', () => {
  const initial = demoCall('listDebitNotes', { token: T.adc }, 'GET');
  assert.ok(initial.ok);
  assert.strictEqual(initial.data.length, 2);
  const draft = {
    ref: 'DEMO-901', to: '示範收款人', attention: '', date: '2026-10-19', amount: '4,950.00',
    particulars: '示範保存流程', status: 'Pending payment', remarks: '不可付款', reminder: true,
  };
  const saved = demoCall('saveDebitNote', { token: T.adc, note: draft }, 'POST');
  assert.ok(saved.ok, saved.error);
  assert.strictEqual(saved.data.record.amount, '4950.00');
  assert.strictEqual(saved.data.record.reminder, true);
  assert.ok(saved.data.record.fpsQrPayload.startsWith('DEMO-FPS-QR|DEMO-901|'));
  assert.strictEqual(demoCall('saveDebitNote', { token: T.adc, note: draft }, 'POST').ok, false);
  const updated = demoCall('saveDebitNote', { token: T.adc, note: { ...draft, id: saved.data.record.id, status: 'Paid', reminder: false } }, 'POST');
  assert.ok(updated.ok);
  assert.strictEqual(updated.data.record.status, 'Paid');
  assert.strictEqual(updated.data.record.reminder, false);
  assert.strictEqual(updated.data.record.createdAt, saved.data.record.createdAt);
  assert.strictEqual(demoCall('listDebitNotes', { token: T.adc }, 'GET').data.length, 3);
  assert.strictEqual(demoCall('listDebitNotes', { token: T.bad }, 'GET').ok, false);
});

check('DEBIT NOTE：示範整批匯入略過重複；有錯批次整批不寫', () => {
  const base = { to: '批次測試', attention: '', date: '2026-10-20', particulars: '批次匯入', status: '', remarks: '' };
  const imported = demoCall('importDebitNotes', { token: T.adc, rows: [
    { ...base, ref: 'DEMO-901', amount: '10' },
    { ...base, ref: 'DEMO-902', amount: '20' },
    { ...base, ref: 'DEMO-902', amount: '21' },
  ] }, 'POST');
  assert.ok(imported.ok);
  assert.strictEqual(imported.data.imported, 1);
  assert.strictEqual(imported.data.duplicates, 2);
  const before = demoCall('listDebitNotes', { token: T.adc }, 'GET').data.length;
  const invalid = demoCall('importDebitNotes', { token: T.adc, rows: [
    { ...base, ref: 'DEMO-903', amount: '30' },
    { ...base, ref: 'DEMO-904', amount: '0' },
  ] }, 'POST');
  assert.ok(invalid.ok);
  assert.strictEqual(invalid.data.aborted, true);
  assert.strictEqual(demoCall('listDebitNotes', { token: T.adc }, 'GET').data.length, before);
});

// ── 9.5 v4.33.0–v4.36.0 新卡 ──
check('LINKS：示範有樣本連結，加／改／刪都行得通；網址一定要 http(s)', () => {
  const first = demoCall('getLinks', { token: T.adc }, 'GET');
  assert.ok(first.ok);
  assert.strictEqual(first.data.access, 'edit');
  assert.ok(first.data.items.length >= 3, '示範版要有樣本連結');
  assert.ok(first.data.items.some((i: any) => /^https?:\/\//.test(i.url)));

  assert.strictEqual(demoCall('saveLink', { token: T.adc, link: { title: '壞網址', url: 'bit.ly/x' } }, 'POST').ok, false);
  assert.strictEqual(demoCall('saveLink', { token: T.adc, link: { title: '', url: 'https://a.org' } }, 'POST').ok, false);

  const made = demoCall('saveLink', { token: T.adc, link: { title: 'HKIR 停車場', url: 'http://bit.ly/HKIRCarPark', category: '港島地域' } }, 'POST');
  assert.ok(made.ok);
  assert.strictEqual(made.data.created, true);
  const edited = demoCall('saveLink', { token: T.adc, link: { id: made.data.id, title: 'HKIR 停車場登記', url: 'http://bit.ly/HKIRCarPark' } }, 'POST');
  assert.strictEqual(edited.data.created, false);
  const after = demoCall('getLinks', { token: T.adc }, 'GET').data.items;
  assert.strictEqual(after.find((i: any) => i.id === made.data.id).title, 'HKIR 停車場登記');
  assert.ok(demoCall('deleteLink', { token: T.adc, id: made.data.id }, 'POST').ok);
  assert.strictEqual(demoCall('deleteLink', { token: T.adc, id: made.data.id }, 'POST').ok, false);
  assert.strictEqual(demoCall('getLinks', { token: T.bad }, 'GET').ok, false);
});

check('KEY DATES：日期文字自動解析成排序用日子，解唔到都收（排最後）', () => {
  const board = demoCall('getKeyDates', { token: T.adc }, 'GET');
  assert.ok(board.ok && board.data.items.length >= 3);

  const one = demoCall('saveKeyDate', { token: T.adc, keyDate: { title: '青少年委員會會議', dateText: '9Nov2026' } }, 'POST');
  assert.ok(one.ok);
  const range = demoCall('saveKeyDate', { token: T.adc, keyDate: { title: 'HKIR Retreat', dateText: '17-18Apr2027' } }, 'POST');
  const yearOnly = demoCall('saveKeyDate', { token: T.adc, keyDate: { title: '區大露營', dateText: '2027' } }, 'POST');
  const tbd = demoCall('saveKeyDate', { token: T.adc, keyDate: { title: '區執委會會議', dateText: '待定' } }, 'POST');
  assert.ok(tbd.ok, '未定日期都要收得');

  const items = demoCall('getKeyDates', { token: T.adc }, 'GET').data.items;
  const pick = (id: string) => items.find((i: any) => i.id === id);
  assert.strictEqual(pick(one.data.id).startDate, '2026-11-09');
  assert.strictEqual(pick(range.data.id).startDate, '2027-04-17');
  assert.strictEqual(pick(range.data.id).endDate, '2027-04-18');
  assert.strictEqual(pick(yearOnly.data.id).precision, 'year');
  assert.strictEqual(pick(tbd.data.id).startDate, '');
  assert.strictEqual(items[items.length - 1].id, tbd.data.id, '未定日期排最後');
  const dated = items.filter((i: any) => i.startDate).map((i: any) => i.startDate);
  assert.deepStrictEqual(dated, dated.slice().sort(), '有日期嘅由早到遲');

  assert.strictEqual(demoCall('saveKeyDate', { token: T.adc, keyDate: { title: '冇日期' } }, 'POST').ok, false);
  assert.strictEqual(demoCall('saveKeyDate', { token: T.adc, keyDate: { dateText: '9Nov2026' } }, 'POST').ok, false);
  assert.ok(demoCall('deleteKeyDate', { token: T.adc, id: tbd.data.id }, 'POST').ok);
});

check('DISTRICT CALENDAR：示範資料明確標示不會寫 Teamup；本地示範 CRUD', () => {
  const board = demoCall('getDistrictEvents', { token: T.adc }, 'GET');
  assert.ok(board.ok && board.data.items.length >= 3);
  assert.strictEqual(board.data.source, 'demo');
  assert.strictEqual(board.data.configured, true);
  assert.strictEqual(demoCall('getDistrictCalendarSubcalendars', { token: T.adc }, 'POST').ok, false, 'Demo 不可宣稱 Teamup 已連線');
  assert.strictEqual(board.data.canCreate, true);
  assert.strictEqual(board.data.canEdit, true, '示範身份 mockAdmin 權限全開');
  const made = demoCall('saveDistrictEvent', { token: T.adc, event: { title: '測試行事曆活動', startDate: '2027-06-12', endDate: '2027-06-12', startTime: '09:00', endTime: '10:30', allDay: false, location: '區總部', category: '會議' } }, 'POST');
  assert.ok(made.ok && made.data.created);
  const edited = demoCall('saveDistrictEvent', { token: T.adc, event: { id: made.data.id, title: '修改後活動', startDate: '2027-06-12', endDate: '2027-06-13', allDay: true } }, 'POST');
  assert.ok(edited.ok && !edited.data.created);
  const after = demoCall('getDistrictEvents', { token: T.adc }, 'GET').data.items;
  assert.strictEqual(after.find((event: any) => event.id === made.data.id).title, '修改後活動');
  assert.strictEqual(demoCall('saveDistrictEvent', { token: T.adc, event: { title: '無效日期', startDate: '2027-02-30', endDate: '2027-02-30', allDay: true } }, 'POST').ok, false);
  assert.ok(demoCall('deleteDistrictEvent', { token: T.adc, id: made.data.id }, 'POST').ok);
  const archived = demoCall('getDistrictEvents', { token: T.adc }, 'GET').data.items;
  assert.ok(!archived.some((event: any) => event.id === made.data.id), '軟刪除活動不再顯示於行事曆');
});

check('PASSCODES：實體密碼加得；但唔准放電郵／網站帳戶密碼', () => {
  const board = demoCall('getPasscodes', { token: T.adc }, 'GET');
  assert.ok(board.ok && board.data.items.length >= 3);
  assert.ok(board.data.items.every((i: any) => i.code));

  assert.strictEqual(demoCall('savePasscode', { token: T.adc, passcode: { name: 'Gmail', code: 'adc@demo.org' } }, 'POST').ok, false);
  assert.strictEqual(demoCall('savePasscode', { token: T.adc, passcode: { name: '網站', code: 'https://ymis.scout.org.hk' } }, 'POST').ok, false);
  assert.strictEqual(demoCall('savePasscode', { token: T.adc, passcode: { name: '', code: '1234' } }, 'POST').ok, false);

  const made = demoCall('savePasscode', { token: T.adc, passcode: { name: '1802 房門', code: '1802#', location: '地域總部 18 樓' } }, 'POST');
  assert.ok(made.ok);
  demoCall('savePasscode', { token: T.adc, passcode: { id: made.data.id, name: '1802 房門', code: '1803#' } }, 'POST');
  const items = demoCall('getPasscodes', { token: T.adc }, 'GET').data.items;
  assert.strictEqual(items.find((i: any) => i.id === made.data.id).code, '1803#');
  assert.ok(demoCall('deletePasscode', { token: T.adc, id: made.data.id }, 'POST').ok);
});

await checkAsync('舊示範 session（schema v7）升級：自動補四張卡及日曆資料，舊資料唔郁', async () => {
  resetDemoData();
  const raw = JSON.parse(JSON.stringify(freshDemoDb()));
  raw.schemaVersion = 7;
  delete raw.links; delete raw.keyDates; delete raw.passcodes; delete raw.districtEvents;
  raw.cards = raw.cards.filter((c: any) => !['links', 'keyDates', 'passcodes', 'districtCalendar'].includes(c.cardId));
  ['links', 'keyDates', 'passcodes', 'districtCalendar'].forEach((id) => { delete raw.matrix[id]; });
  raw.announcements[0].title = '舊 session 嘅消息';
  demoStore.set(SNAPSHOT_KEY, JSON.stringify(raw));

  // 另開一個模組實例：記憶體冇 db，會照舊 session 快照行升級路徑
  const aged = await import('../lib/demo/engine.ts?schema=7');
  const cards = aged.demoCall('getCards', { token: T.adc }, 'GET').data.map((c: any) => c.cardId);
  ['links', 'keyDates', 'passcodes', 'districtCalendar'].forEach(id => assert.ok(cards.includes(id), `升級後應該有 ${id} 卡`));
  assert.ok(aged.demoCall('getLinks', { token: T.adc }, 'GET').data.items.length > 0);
  assert.ok(aged.demoCall('getKeyDates', { token: T.adc }, 'GET').data.items.length > 0);
  assert.ok(aged.demoCall('getPasscodes', { token: T.adc }, 'GET').data.items.length > 0);
  assert.ok(aged.demoCall('getDistrictEvents', { token: T.adc }, 'GET').data.items.length > 0);
  assert.strictEqual(
    aged.demoCall('getAnnouncements', { token: T.adc }, 'GET').data[0].title, '舊 session 嘅消息',
    '升級唔應該洗走舊示範資料',
  );
  assert.strictEqual(JSON.parse(demoStore.get(SNAPSHOT_KEY) as string).schemaVersion, 9, '升級後快照要寫返 v9');
  resetDemoData();
});

// ── 10. 重設 ──
check('resetDemoData：加完消息重設返 4 條示範消息', () => {
  demoCall('saveAnnouncement', { token: T.adc, announcement: { title: '臨時消息', body: '' } }, 'POST');
  resetDemoData();
  const list = demoCall('getAnnouncements', { token: T.adc }, 'GET');
  assert.strictEqual(list.data.length, 4);
});

console.log(process.exitCode ? '\n部分測試失敗 ✗' : `\n全部通過（${pass} 項）✓`);
