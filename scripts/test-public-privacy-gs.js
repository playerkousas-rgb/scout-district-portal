#!/usr/bin/env node
/**
 * 公開 endpoint 個資（PDPO）測試 — 2026-12-05 全倉審計跟進
 *   node scripts/test-public-privacy-gs.js
 *
 * 涵蓋：
 *   ① 匿名 listActivityNotices（doGet 公開路由）【完全唔含】
 *      leaderName／leaderPhone／leaderEmail／note，以及任何新增嘅
 *      *_name／*_phone／*_email／*_contact 欄位（白名單投影）
 *   ② 匿名回應仍有 refCode／activityName／troop／startDateTime（功能未退化）
 *   ③ 有 token（getActivityNotices_）仍然攞到完整欄位，response 形狀不變
 *   ④ 匿名 getConfig／getPublicInfo 不含手機／電郵（FPS 戶口逐欄列出理由）
 *   ⑤ 匿名 listVenues 不含 scienerLockId；管理版仍回
 *   ⑥ 匿名 listCourseLinks 嘅 contact 只餘公務聯絡方式（個人手機／私人電郵剝走）
 *   反向驗證（--reverse）：把投影函數改回 Object.keys 全回，測試 ① 必須 fail。
 *
 * 零真實資料：所有姓名／電話／電郵都係測試用假值（example.invalid 等）。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const CODE_PATH = path.join(__dirname, '..', 'gs', 'Code.gs');
let code = fs.readFileSync(CODE_PATH, 'utf8');

const REVERSE = process.argv.includes('--reverse');
if (REVERSE) {
  // 反向驗證：模擬「未修之前」— publicActivityNotice_ 原行回吐
  // （＝舊 code 嘅 Object.keys(r).forEach(function (k) { o[k] = r[k]; })）
  code = code.replace(
    /function publicActivityNotice_\(r\) \{[\s\S]*?\n\}\n/,
    'function publicActivityNotice_(r) {\n  var o = {};\n  Object.keys(r || {}).forEach(function (k) { o[k] = r[k]; });\n  return o;\n}\n'
  );
}

function makeSheet(name, rows) {
  const data = rows.map(r => r.slice());
  const sh = {
    _name: name,
    _data: data,
    getName: () => name,
    getLastRow: () => data.length,
    getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
    getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }),
    getRange(row, col, numRows = 1, numCols = 1) {
      return {
        getValues: () => data.slice(row - 1, row - 1 + numRows).map(r => r.slice(col - 1, col - 1 + numCols)),
        getValue: () => (data[row - 1] || [])[col - 1],
        setValue: (v) => { while (data.length < row) data.push([]); data[row - 1][col - 1] = v; },
        setValues: (vals) => { vals.forEach((r, i) => r.forEach((v, j) => { data[row - 1 + i][col - 1 + j] = v; })); },
        setFontWeight: () => ({ setBackground: () => {} }),
        setBackground: () => {}, setNumberFormat: () => {}, setWrap: () => {},
      };
    },
    appendRow: (row) => { data.push(row.slice()); },
    deleteRow: (idx) => { data.splice(idx - 1, 1); },
    setFrozenRows: () => {}, setFrozenColumns: () => {}, clear: () => { data.length = 0; },
  };
  return sh;
}

// 活動知會 Sheet：除咗現有欄，仲故意加新增嘅疑似個資欄，
// 確保「白名單」寫法唔會漏（黑名單寫法就會漏）。
const ACTIVITY_HEADERS = [
  'id', 'districtCode', 'refCode', 'submittedAt', 'createdAt', 'year', 'section', 'sections',
  'nature', 'troop', 'activityName', 'startDateTime', 'endDateTime', 'location',
  'membersCount', 'leadersCount', 'parentsCount',
  'leaderName', 'leaderPhone', 'leaderEmail', 'note',
  // 「未來新增」欄位（唔應該流出公開）：模擬後台加欄
  'assistantLeaderName', 'assistantLeaderPhone', 'assistantLeaderEmail',
  'emergencyContact', 'schoolContactPhone', 'parentEmail',
];
const ACTIVITY_ROW = {
  id: 'an_test1', districtCode: 'SKW', refCode: 'AN-20261205-0001',
  submittedAt: '2026-12-05T01:00:00.000Z', createdAt: '2026-12-05T01:00:00.000Z',
  year: 2026, section: '童軍', sections: '童軍', nature: '訓練班', troop: '港島第五十旅',
  activityName: '測試用海外章訓練班', startDateTime: '2026-12-20 09:00', endDateTime: '2026-12-20 17:00',
  location: '測試營地', membersCount: 12, leadersCount: 2, parentsCount: 0,
  // ↓ 全部假值，唔係任何真人資料
  leaderName: '測試領袖甲', leaderPhone: '0000 0000', leaderEmail: 'leader@example.invalid',
  note: '測試備註（唔應該公開）',
  assistantLeaderName: '測試副領袖', assistantLeaderPhone: '0000 0001',
  assistantLeaderEmail: 'assistant@example.invalid', emergencyContact: '0000 0002',
  schoolContactPhone: '0000 0003', parentEmail: 'parent@example.invalid',
};

const sheets = {
  Config: makeSheet('Config', [
    ['key', 'value', '說明'],
    ['districtCode', 'SKW', ''],
    ['districtName', '筲箕灣區', ''],
    ['NOTIFY_STAFF_EMAIL', 'dc@example.invalid', ''],
    ['MEMBER_PORTAL_URL', 'https://member.example.invalid', ''],
    ['FPS_ACCOUNT_NAME', 'SCOUT ASSOCIATION OF HONG KONG - SKW DISTRICT', ''],
    ['FPS_ACCOUNT_NUMBER', '000000000', ''],
  ]),
  Perms: makeSheet('Perms', [['cardId', 'DC', 'STAFF', 'AL'], ['activity', 'edit', 'view', '']]),
  Users: makeSheet('Users', [['email', 'role', 'active', 'level'], ['dc@example.invalid', 'DC', 'TRUE', 1]]),
  Roles: makeSheet('Roles', [['role', 'label', 'protected', 'level'], ['DC', '區總監', 'TRUE', 1]]),
  System: makeSheet('System', [['key', 'value'], ['locked', 'FALSE']]),
  ActivityNotices: makeSheet('ActivityNotices', [ACTIVITY_HEADERS, ACTIVITY_HEADERS.map(h => (ACTIVITY_ROW[h] === undefined ? '' : ACTIVITY_ROW[h]))]),
  Venues: makeSheet('Venues', [
    ['venueId', 'districtCode', 'name', 'location', 'capacity', 'scienerLockId', 'note', 'active'],
    ['v_hall', 'SKW', '測試禮堂', '區總部 2 樓', 60, '987654321', '', 'TRUE'],
  ]),
  CourseLinks: makeSheet('CourseLinks', [
    ['courseId', 'districtCode', 'title', 'badgeName', 'section', 'courseNo', 'sessionsText',
      'eligibility', 'fee', 'originalFee', 'subsidyNote', 'deadline', 'quota', 'filled',
      'venue', 'noticeUrl', 'contact', 'leader', 'uniform', 'remarks', 'signupText', 'feeNote',
      'scriptExecUrl', 'scriptApiKey', 'driveFolderId', 'apiBase', 'apiKey', 'active', 'createdAt',
      'fpsQrPayload', 'fpsAmount', 'fpsReference', 'fpsAccountName', 'fpsAccountNumber', 'fpsUpdatedAt',
      'sheetId', 'setupJson', 'publicCourseId'],
    ['cl_test', 'SKW', '測試用訓練班', '測試章', '童軍', '9999', '測試節次', '童軍成員',
      100, 200, '', '2099-12-31', 20, 1, '測試場地', 'https://example.invalid/n.pdf',
      // 通告原文「查詢」段：公務電郵＋公務固網＋個人手機＋私人電郵＋姓名
      '測試職員 0000 0000 private@example.invalid 2578 0000 test@skwscout.org.hk',
      '測試班領導人', '制服', '備註', '報名辦法', '費用說明',
      '', '', '', '', '', 'TRUE', '',
      '', '', '', '', '', '',
      '', '', 'pub-1'],
  ]),
};

let urlFetches = [];
const ctx = {
  console,
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheets[n] || null,
      insertSheet: (n) => (sheets[n] = makeSheet(n, [])),
    }),
  },
  Session: { getScriptTimeZone: () => 'Asia/Hong_Kong', getActiveUser: () => ({ getEmail: () => '' }) },
  Utilities: {
    formatDate: (d, tz, fmt) => {
      const iso = new Date(d.getTime() + 8 * 3600 * 1000).toISOString();
      if (fmt === 'yyyy-MM-dd') return iso.slice(0, 10);
      if (fmt === 'yyyyMMdd') return iso.slice(0, 10).replace(/-/g, '');
      return iso;
    },
    getUuid: () => 'uuid-' + Math.random().toString(36).slice(2),
    base64EncodeWebSafe: (str) => Buffer.from(String(str), 'utf8').toString('base64url'),
    base64DecodeWebSafe: (str) => Buffer.from(String(str), 'base64url'),
    newBlob: (buf) => ({ getDataAsString: () => Buffer.from(buf).toString('utf8') }),
    computeDigest: (_alg, str) => Array.from(String(str)).map(c => c.charCodeAt(0) % 128),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } },
  MailApp: { sendEmail: () => {} },
  UrlFetchApp: { fetch: (url, opt) => { urlFetches.push({ url, opt }); return { getContentText: () => '{}', getResponseCode: () => 200 }; } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'PORTAL_TOKEN_SECRET' ? 'FAKE_UNIT_TEST_PRIVATE_TOKEN_SECRET_0123456789' : '', setProperty: () => {} }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  HtmlService: { createHtmlOutput: () => ({ setWidth: () => ({ setHeight: () => ({}) }) }) },
};
vm.createContext(ctx);
vm.runInContext(code, ctx, { filename: 'Code.gs' });

const testApiKey = 'public-privacy-test-api-key';
sheets.Config.appendRow(['API_KEY_HASH', ctx.sha256_(testApiKey), 'test only']);

function doGet(parameter) {
  return JSON.parse(ctx.doGet({ parameter: { apiKey: testApiKey, ...parameter } }));
}
function tokenFor(email, role) { return ctx.makeToken_(email, role, 12); }

const PII_KEYS = [
  'leaderName', 'leaderPhone', 'leaderEmail', 'note',
  'assistantLeaderName', 'assistantLeaderPhone', 'assistantLeaderEmail',
  'emergencyContact', 'schoolContactPhone', 'parentEmail',
];
const PUBLIC_KEYS = [
  'id', 'refCode', 'year', 'section', 'sections', 'nature', 'troop', 'activityName',
  'startDateTime', 'endDateTime', 'location', 'membersCount', 'leadersCount', 'parentsCount',
  'submittedAt',
];

const PHONE_RE = /(\+?852[\s-]?)?[2-9]\d{3}[\s-]?\d{4}/;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

let pass = 0;
let fail = 0;
function check(label, fn) {
  try { fn(); pass++; console.log('  ✓ ' + label); }
  catch (e) { fail++; console.log('  ✗ ' + label + '\n      ' + (e && e.message ? e.message : e)); }
}

console.log(REVERSE
  ? '公開個資（PDPO）測試 — 反向驗證模式（投影函數已改回 Object.keys 全回）'
  : '公開個資（PDPO）測試');

// ── ① 匿名 listActivityNotices 唔含個資 ──────────────────────
check('① 匿名 listActivityNotices 回應完全不含 leaderName／leaderPhone／leaderEmail／note', () => {
  const r = doGet({ action: 'listActivityNotices' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.ok(Array.isArray(r.data) && r.data.length === 1, '應有一筆知會');
  const keys = Object.keys(r.data[0]);
  for (const k of ['leaderName', 'leaderPhone', 'leaderEmail', 'note']) {
    assert.ok(!k in r.data[0] || !Object.prototype.hasOwnProperty.call(r.data[0], k), `公開回應仍然有 ${k}`);
  }
  const leaked = keys.filter(k => PII_KEYS.indexOf(k) >= 0);
  assert.deepStrictEqual(leaked, [], '公開回應有疑似個資欄位：' + leaked.join('、'));
  // 亦唔准有任何 *_name／*_phone／*_email／*_contact 結尾嘅欄位
  const suspicious = keys.filter(k => /(_name|_phone|_email|_contact|Contact)$/.test(k));
  assert.deepStrictEqual(suspicious, [], '公開回應有疑似個資欄位（模式比對）：' + suspicious.join('、'));
  // 值都唔准出現（防止改名後漏出）
  const json = JSON.stringify(r.data);
  assert.ok(!/example\.invalid/.test(json), '公開回應仍含測試電郵值');
});

check('①b 公開欄位白名單＝預期 15 個 key（逐個列出）', () => {
  const r = doGet({ action: 'listActivityNotices' });
  assert.deepStrictEqual(Object.keys(r.data[0]).sort(), PUBLIC_KEYS.slice().sort());
});

// ── ② 功能未退化 ────────────────────────────────────────────
check('② 匿名回應仍有 refCode／activityName／troop／startDateTime', () => {
  const r = doGet({ action: 'listActivityNotices' });
  const row = r.data[0];
  assert.strictEqual(row.refCode, ACTIVITY_ROW.refCode);
  assert.strictEqual(row.activityName, ACTIVITY_ROW.activityName);
  assert.strictEqual(row.troop, ACTIVITY_ROW.troop);
  assert.strictEqual(row.startDateTime, ACTIVITY_ROW.startDateTime);
  assert.strictEqual(row.submittedAt, ACTIVITY_ROW.submittedAt);
});

check('②b 公開過濾參數 year／section／nature 仍然有效', () => {
  assert.strictEqual(doGet({ action: 'listActivityNotices', year: '2026' }).data.length, 1);
  assert.strictEqual(doGet({ action: 'listActivityNotices', year: '2025' }).data.length, 0);
  assert.strictEqual(doGet({ action: 'listActivityNotices', section: '童軍' }).data.length, 1);
  assert.strictEqual(doGet({ action: 'listActivityNotices', section: '幼童軍' }).data.length, 0);
  assert.strictEqual(doGet({ action: 'listActivityNotices', nature: '訓練班' }).data.length, 1);
  assert.strictEqual(doGet({ action: 'listActivityNotices', nature: '會議' }).data.length, 0);
});

// ── ③ 登入＋權限路徑仍有完整欄位 ────────────────────────────
check('③ 有 token（getActivityNotices）仍可取到完整欄位', () => {
  const t = tokenFor('dc@example.invalid', 'DC');
  const r = doGet({ action: 'getActivityNotices', token: t });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const row = r.data[0];
  assert.strictEqual(row.leaderName, ACTIVITY_ROW.leaderName);
  assert.strictEqual(row.leaderPhone, ACTIVITY_ROW.leaderPhone);
  assert.strictEqual(row.leaderEmail, ACTIVITY_ROW.leaderEmail);
  assert.strictEqual(row.note, ACTIVITY_ROW.note);
  assert.strictEqual(row.districtCode, 'SKW', '舊 response 形狀（districtCode）要保留');
});

check('③b 冇 token／假 token 唔可以經 getActivityNotices 讀個資', () => {
  const r = doGet({ action: 'getActivityNotices', token: 'not-a-real-token' });
  assert.strictEqual(r.ok, false);
  assert.ok(!/測試領袖/.test(JSON.stringify(r)));
});

// ── ④ 匿名 getConfig／getPublicInfo 唔含手機／電郵 ──────────
check('④ 匿名 getConfig 不含電話或電郵（FPS 戶口除外，逐欄列出理由）', () => {
  const r = doGet({ action: 'getConfig' });
  assert.strictEqual(r.ok, true);
  const keys = Object.keys(r.data);
  // 逐欄核對：除 FPS 收款戶口外，全部值都唔可以似電話／電郵
  const FPS_ALLOW = ['fpsAccountName', 'fpsAccountNumber'];
  const offenders = keys.filter(k => {
    if (FPS_ALLOW.indexOf(k) >= 0) return false;
    const v = String(r.data[k] == null ? '' : r.data[k]);
    return EMAIL_RE.test(v) || PHONE_RE.test(v);
  });
  assert.deepStrictEqual(offenders, [], 'getConfig 公開欄位含電話／電郵：' + offenders.join('、'));
  // 申報用：列出 FPS 兩個例外欄位
  console.log('      ℹ getConfig 例外欄（區會收款戶口，公開 QR 付款必需）：' + FPS_ALLOW.join('、'));
});

check('④b 匿名 getPublicInfo 不含電話或電郵（FPS 戶口除外）', () => {
  const r = doGet({ action: 'getPublicInfo' });
  assert.strictEqual(r.ok, true);
  const FPS_ALLOW = ['fpsAccountName', 'fpsAccountNumber'];
  const offenders = Object.keys(r.data).filter(k => {
    if (FPS_ALLOW.indexOf(k) >= 0) return false;
    const v = String(r.data[k] == null ? '' : r.data[k]);
    return EMAIL_RE.test(v) || PHONE_RE.test(v);
  });
  assert.deepStrictEqual(offenders, [], 'getPublicInfo 公開欄位含電話／電郵：' + offenders.join('、'));
  console.log('      ℹ getPublicInfo 例外欄（同上）：' + FPS_ALLOW.join('、'));
});

// ── ⑤ listVenues 唔含 scienerLockId ────────────────────────
check('⑤ 匿名 listVenues 不含 scienerLockId（管理版仍回）', () => {
  const r = doGet({ action: 'listVenues' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.data.length, 1);
  assert.ok(!Object.prototype.hasOwnProperty.call(r.data[0], 'scienerLockId'), '公開場地仍有 scienerLockId');
  assert.ok(!/987654321/.test(JSON.stringify(r.data)), '公開場地仍有鎖 ID 值');
  assert.strictEqual(r.data[0].name, '測試禮堂', '場地名稱仍要回（功能未退化）');
});

// ── ⑥ listCourseLinks 查詢段收窄 ───────────────────────────
check('⑥ 匿名 listCourseLinks：contact 只餘公務聯絡（個人手機／私人電郵剝走）', () => {
  const r = doGet({ action: 'listCourseLinks' });
  assert.strictEqual(r.ok, true);
  const c = r.data[0];
  assert.ok(c, '應有一個開放中嘅班');
  assert.ok(!/private@example\.invalid/.test(c.contact), '私人電郵仍然公開：' + c.contact);
  assert.ok(!/0000 0000/.test(c.contact), '個人手機仍然公開：' + c.contact);
  assert.ok(/skwscout\.org\.hk/.test(c.contact), '公務電郵應保留（區會查詢方法）');
  console.log('      ℹ 公開 contact 範例（假資料）：' + c.contact);
});

check('⑥b 管理版 getCourseLinks 照舊回通告原文查詢段', () => {
  const t = tokenFor('dc@example.invalid', 'DC');
  const r = doGet({ action: 'getCourseLinks', token: t });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const c = r.data[0];
  assert.strictEqual(c.contact, '測試職員 0000 0000 private@example.invalid 2578 0000 test@skwscout.org.hk');
});

// ── ⑦ 白名單寫法：新增 Sheet 欄唔會自動流出公開 ──────────────
check('⑦ 後台新增 Sheet 欄（新 *_phone／*_email）後，公開回應仍然只有 15 個 key', () => {
  const headers = sheets.ActivityNotices._data[0];
  const row = sheets.ActivityNotices._data[1];
  ['newCoachName', 'newCoachPhone', 'newCoachEmail', 'guardianContact'].forEach((h) => {
    headers.push(h);
    row.push('測試值');
  });
  const r = doGet({ action: 'listActivityNotices' });
  assert.deepStrictEqual(Object.keys(r.data[0]).sort(), PUBLIC_KEYS.slice().sort());
  assert.ok(!/測試值/.test(JSON.stringify(r.data)));
});

// ── ⑧ 管理版 getVenues_ 仍然保留 scienerLockId（前端「🔒 專屬鎖」用） ──
check('⑧ 管理版 getVenues 仍然有 scienerLockId', () => {
  ctx.requirePermRead_ = () => ({ ok: true, email: 'dc@example.invalid', role: 'DC' });
  const r = ctx.getVenues_(tokenFor('dc@example.invalid', 'DC'));
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.data[0].scienerLockId, '987654321');
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
