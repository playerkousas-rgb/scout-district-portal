#!/usr/bin/env node
/**
 * /api/proxy action 白名單測試（v4.39.0）
 *   node scripts/test-proxy-allowlist.mjs
 *
 * 用一個 local HTTP server 扮 Apps Script 後台，然後直接 import
 * app/api/proxy/route.ts 嘅 GET／POST handler（經 node type-stripping），
 * 驗證：
 *   ① 白名單以外 GET action → 403，而且【唔會】轉發到後台
 *   ② 白名單以內 GET action → 正常轉發（200），並注入 apiKey
 *   ③ 非白名單查詢參數唔會轉發（只放行每個 action 明列嘅參數）
 *   ④ 白名單以外 POST action → 403，而且唔會轉發
 *   ⑤ 白名單以內 POST（公開提交）→ 正常轉發，欄位再收窄
 *
 * 唔需要 Next runtime：用最小 NextRequest／NextResponse 替代品。
 * 零真實資料：全部假值。
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// ── 1. 假 Apps Script 後台 ───────────────────────────────────
const received = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    received.push({ method: req.method, url: req.url, body });
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, data: { echo: req.method } }));
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const apiBase = `http://127.0.0.1:${port}/exec`;

// route.ts 只在 NODE_ENV !== 'production' 時才用 PORTAL_DEV_APIBASE
// （production 一律用 lib/district.ts 嘅正式 apiBase，唔會畀人亂指）。
process.env.NODE_ENV = 'development';
process.env.PORTAL_DEV_APIBASE = apiBase;
process.env.PORTAL_SKW_APIKEY = 'test-api-key-not-real';

// ── 2. 最小 NextRequest / NextResponse 替身 ───────────────────
class FakeResponse {
  constructor(payload, init = {}) {
    this.payload = payload;
    this.status = init.status || 200;
    this.headers = new Map(Object.entries(init.headers || {}));
  }
  static json(payload, init = {}) {
    const res = new FakeResponse(payload, init);
    res.headers.set('content-type', 'application/json');
    return res;
  }
  async json() { return this.payload; }
}
class FakeRequest {
  constructor(url, init = {}) {
    this.url = url;
    this.method = init.method || 'GET';
    this._body = init.body;
  }
  async json() { return JSON.parse(this._body || '{}'); }
}

// route.ts 用 `import { NextRequest, NextResponse } from 'next/server'`；
// 用 loader hook 將 next/server 指去替身。
const stubDir = path.join(process.cwd(), 'scripts', '.proxy-test-stub');
const fs = await import('node:fs');
fs.mkdirSync(stubDir, { recursive: true });
fs.writeFileSync(path.join(stubDir, 'next-server.mjs'),
  `export class NextResponse extends globalThis.__ProxyTestResponse {\n` +
  `  static json(payload, init) { return new this(payload, init); }\n}\n` +
  `export class NextRequest {}\n`);
globalThis.__ProxyTestResponse = FakeResponse;

const hookFile = path.join(stubDir, 'hook.mjs');
fs.writeFileSync(hookFile, `
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const STUB = ${JSON.stringify(path.join(stubDir, 'next-server.mjs'))};

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/server') {
    return { url: pathToFileURL(STUB).href, shortCircuit: true };
  }
  if (specifier.startsWith('@/')) {
    const full = path.join(process.cwd(), specifier.slice(2));
    for (const candidate of [full + '.ts', full + '.tsx', path.join(full, 'index.ts'), full]) {
      if (fs.existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}
`);
const { register } = await import('node:module');
register(pathToFileURL(hookFile).href);

const mod = await import(pathToFileURL(path.join(process.cwd(), 'app/api/proxy/route.ts')).href);
const { GET, POST } = mod;

function getReq(query) {
  return new FakeRequest(`https://portal.example.invalid/api/proxy?${query}`);
}
function postReq(payload) {
  return new FakeRequest('https://portal.example.invalid/api/proxy', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

let pass = 0;
let fail = 0;
async function check(label, fn) {
  try { await fn(); pass++; console.log('  ✓ ' + label); }
  catch (e) { fail++; console.log('  ✗ ' + label + '\n      ' + (e && e.message ? e.message : e)); }
}

console.log('proxy action 白名單測試（v4.39.0）');

// ── ① 白名單以外 GET → 403，唔轉發 ───────────────────────────
await check('① 亂打／未申報嘅 GET action（getUsersX）→ 403，且唔會轉發到後台', async () => {
  received.length = 0;
  const res = await GET(getReq('districtCode=SKW&action=getUsersX&token=x'));
  assert.equal(res.status, 403);
  assert.equal(res.payload.ok, false);
  assert.equal(received.length, 0, '唔應該有請求送到後台');
});

await check('①b 白名單以外 GET action（savePerms／setLock／savePasscode）→ 403', async () => {
  for (const action of ['savePerms', 'setLock', 'savePasscode']) {
    received.length = 0;
    const res = await GET(getReq('districtCode=SKW&action=' + action));
    assert.equal(res.status, 403, action + ' 應回 403');
    assert.equal(received.length, 0);
  }
});

await check('①d 管理系統自己嘅 GET（帶 token）仍然轉發，唔會鎖死自己', async () => {
  for (const action of ['verify', 'getCards', 'getPerms', 'getWarrants', 'getActivityNotices']) {
    received.length = 0;
    const res = await GET(getReq(`districtCode=SKW&action=${action}&token=tok`));
    assert.equal(res.status, 200, action + ' 應回 200，實際 ' + res.status + ' ' + JSON.stringify(res.payload));
    assert.equal(received.length, 1, action + ' 應轉發一次');
  }
  received.length = 0;
  const res = await GET(getReq('districtCode=SKW&action=getUsers'));
  assert.equal(res.status, 200);
  assert.equal(received.length, 1);

});

await check('①c 冇設定該區 apiKey 時，白名單外 action 仍然係 403（唔會漏 500 或轉發）', async () => {
  delete process.env.PORTAL_BAD_APIKEY;
  received.length = 0;
  const res = await GET(getReq('districtCode=BAD&action=savePerms'));
  assert.equal(res.status, 403);
  assert.equal(received.length, 0);
});

// ── ② 白名單以內 GET → 正常轉發 ─────────────────────────────
await check('② 白名單以內 GET（listActivityNotices）→ 200 正常轉發，apiKey 由 server 注入', async () => {
  received.length = 0;
  const res = await GET(getReq('districtCode=SKW&action=listActivityNotices&year=2026&section=%E7%AB%A5%E8%BB%8D'));
  assert.equal(res.status, 200);
  assert.equal(res.payload.ok, true);
  assert.equal(received.length, 1);
  const url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('action'), 'listActivityNotices');
  assert.equal(url.searchParams.get('apiKey'), 'test-api-key-not-real');
  assert.equal(url.searchParams.get('year'), '2026');
  assert.equal(url.searchParams.get('section'), '童軍');
});

await check('②b 白名單以內 GET（getConfig／getPublicInfo／listVenues／listItems／listCourseLinks／listAnnouncements／listDistrictTroops／listPublicWarrants／getSystem）全部 200', async () => {
  for (const action of ['getConfig', 'getPublicInfo', 'listVenues', 'listItems', 'listCourseLinks',
    'listCourses', 'listAllCourses', 'listCourseParams', 'listAnnouncements', 'listDistrictTroops',
    'listPublicWarrants', 'getSystem']) {
    received.length = 0;
    const res = await GET(getReq(`districtCode=SKW&action=${action}`));
    assert.equal(res.status, 200, action + ' 應回 200，實際 ' + res.status + ' ' + JSON.stringify(res.payload));
    assert.equal(received.length, 1, action + ' 應轉發一次');
  }
});

await check('②c 管理 GET 嘅 token 一定轉發；公開 GET 唔會轉發 token', async () => {
  received.length = 0;
  await GET(getReq('districtCode=SKW&action=getActivityNotices&token=tok-abc'));
  let url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('token'), 'tok-abc', '管理 GET 必須帶 token，否則前端全死');

  received.length = 0;
  await GET(getReq('districtCode=SKW&action=getVisitBoard&token=tok-abc&from=2026-01-01&to=2026-02-01&junk=1'));
  url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('token'), 'tok-abc');
  assert.equal(url.searchParams.get('from'), '2026-01-01');
  assert.equal(url.searchParams.get('to'), '2026-02-01');
  assert.equal(url.searchParams.get('junk'), null);

  received.length = 0;
  await GET(getReq('districtCode=SKW&action=listVenues&token=leak'));
  url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('token'), null, '公開 listVenues 唔應該轉發 token');
});

// ── ③ 查詢參數白名單 ────────────────────────────────────────
await check('③ 非白名單查詢參數唔會轉發（listActivityNotices 只放 year／section／nature）', async () => {
  received.length = 0;
  await GET(getReq('districtCode=SKW&action=listActivityNotices&year=2026&token=SECRET&name=%E6%B8%AC%E8%A9%A6'));
  const url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('token'), null, 'token 唔應該經公開 GET 轉發');
  assert.equal(url.searchParams.get('name'), null);
  assert.equal(url.searchParams.get('year'), '2026');
});

await check('③b listAnnouncements 只放 pinnedOnly／limit／since', async () => {
  received.length = 0;
  await GET(getReq('districtCode=SKW&action=listAnnouncements&pinnedOnly=1&limit=5&since=2026-01-01T00:00:00Z&evil=1'));
  const url = new URL(received[0].url, 'https://x');
  assert.equal(url.searchParams.get('pinnedOnly'), '1');
  assert.equal(url.searchParams.get('limit'), '5');
  assert.equal(url.searchParams.get('since'), '2026-01-01T00:00:00Z');
  assert.equal(url.searchParams.get('evil'), null);
});

// ── ④ 白名單以外 POST → 403 ─────────────────────────────────
await check('④ 白名單以外 POST action → 403，唔轉發', async () => {
  for (const action of ['exportEverything', 'dropEverything', 'saveWhatever']) {
    received.length = 0;
    const res = await POST(postReq({ districtCode: 'SKW', action, token: 't' }));
    assert.equal(res.status, 403, action + ' 應回 403');
    assert.equal(received.length, 0, action + ' 唔應該轉發');
  }
});

await check('④b 白名單以外 POST action（getPerms／getYmisCredentials 走錯 method）→ 403', async () => {
  for (const action of ['getPerms', 'unknownAction', '', undefined]) {
    received.length = 0;
    const res = await POST(postReq({ districtCode: 'SKW', action, token: 't' }));
    assert.equal(res.status, 403, String(action) + ' 應回 403');
    assert.equal(received.length, 0);
  }
});

// ── ⑤ 白名單以內 POST → 正常轉發 ───────────────────────────
await check('⑤ 白名單以內 POST（submitActivityNotice）→ 200，並只轉發白名單欄位', async () => {
  received.length = 0;
  const res = await POST(postReq({
    districtCode: 'SKW',
    action: 'submitActivityNotice',
    troop: '測試旅', activityName: '測試活動', leaderName: '測試', leaderPhone: '0000 0000',
    // 唔喺白名單：唔應該轉發
    token: 'should-not-forward', apiKey: 'browser-supplied-key', extraJunk: 'x',
  }));
  assert.equal(res.status, 200);
  assert.equal(received.length, 1);
  const sent = JSON.parse(received[0].body);
  assert.equal(sent.action, 'submitActivityNotice');
  assert.equal(sent.apiKey, 'test-api-key-not-real', 'apiKey 只可由 server 注入');
  assert.equal(sent.leaderName, '測試');
  assert.equal(sent.token, undefined, '公開提交唔應該轉發 token');
  assert.equal(sent.extraJunk, undefined);
});

await check('⑤b 白名單以內管理 POST（getVenueLockConfig）→ 200，token 正常轉發', async () => {
  received.length = 0;
  const res = await POST(postReq({ districtCode: 'SKW', action: 'getVenueLockConfig', token: 'tok-123' }));
  assert.equal(res.status, 200);
  assert.equal(received.length, 1);
  const sent = JSON.parse(received[0].body);
  assert.equal(sent.token, 'tok-123');
});

await check('⑤c 一鍵開鎖 POST action 在白名單內，帶登入 token 並由伺服器注入 API Key', async () => {
  received.length = 0;
  const res = await POST(postReq({
    districtCode: 'SKW', action: 'venueUnlock', token: 'venue-manager-token', apiKey: 'browser-key-must-be-ignored',
  }));
  assert.equal(res.status, 200);
  assert.equal(received.length, 1);
  const sent = JSON.parse(received[0].body);
  assert.equal(sent.action, 'venueUnlock');
  assert.equal(sent.token, 'venue-manager-token');
  assert.equal(sent.apiKey, 'test-api-key-not-real', '鎖 API Key 只能由伺服器端注入');
});

await check('⑤d proxyDebug 由公開 GET 搬去 POST：GET → 403；POST 無 token → 401', async () => {
  received.length = 0;
  const g = await GET(getReq('districtCode=SKW&action=proxyDebug'));
  assert.equal(g.status, 403, '公開 GET 唔應該再讀到部署診斷');
  assert.deepEqual(g.payload, { ok: false, error: '此 proxy 不允許使用該 action。' });
  assert.equal(received.length, 0);
  // 回應唔可以有任何 key 片段
  assert.ok(!/ak_|apiKeyPrefix|apiKeyLength/.test(JSON.stringify(g.payload)));

  const p = await POST(postReq({ districtCode: 'SKW', action: 'proxyDebug' }));
  assert.equal(p.status, 401, 'POST 無 token 應回 401');
  assert.ok(!/ak_|apiKeyPrefix|apiKeyLength/.test(JSON.stringify(p.payload)), '唔准回 key 片段／長度');
});

await check('⑤c login（sheep 維護帳戶）唔會因為白名單而 403', async () => {
  received.length = 0;
  const res = await POST(postReq({ districtCode: 'SKW', action: 'login', email: 'sheep', password: 'x' }));
  // 未設定維護密碼 → 503；重點係唔係 403（即 action 有喺白名單）
  assert.notEqual(res.status, 403);
});

// ── ⑥ 對照 lib/api.ts：前端實際叫嘅 action 一個都唔可以漏 ─────
await check('⑥ lib/api.ts 嘅 callGet／callPost action 全部喺白名單內（唔會自己鎖死自己）', async () => {
  const fsMod = await import('node:fs');
  const src = fsMod.readFileSync(path.join(process.cwd(), 'lib/api.ts'), 'utf8');
  // 白名單直接由 route.ts 原始碼讀（Next 15 route file 唔可以 export 測試專用符號）
  const routeSrc = fsMod.readFileSync(path.join(process.cwd(), 'app/api/proxy/route.ts'), 'utf8');
  const blockOf = (name) => {
    const i = routeSrc.indexOf('const ' + name);
    assert.ok(i >= 0, 'route.ts 搵唔到 ' + name);
    const end = routeSrc.indexOf('\n];', i) >= 0 ? routeSrc.indexOf('\n];', i) : routeSrc.indexOf('\n};', i);
    return routeSrc.slice(i, end);
  };
  const getActions = new Set([...blockOf('GET_ACTIONS').matchAll(/'([A-Za-z0-9_]+)'/g)].map(m => m[1]));
  const postActions = new Set([...blockOf('POST_ACTIONS').matchAll(/'([A-Za-z0-9_]+)'/g)].map(m => m[1]));
  const grabs = [...src.matchAll(/callGet(?:<[^>]*>)?\(\s*'([A-Za-z0-9_]+)'/g)].map(m => m[1]);
  const posts = [...src.matchAll(/callPost(?:<[^>]*>)?\(\s*'([A-Za-z0-9_]+)'/g)].map(m => m[1]);
  assert.ok(grabs.length > 20, '應讀到 callGet 清單');
  assert.ok(posts.length > 40, '應讀到 callPost 清單');
  const missingGet = [...new Set(grabs)].filter(a => !getActions.has(a));
  const missingPost = [...new Set(posts)].filter(a => !postActions.has(a));
  assert.deepEqual(missingGet, [], 'GET 白名單漏咗：' + missingGet.join('、'));
  assert.deepEqual(missingPost, [], 'POST 白名單漏咗：' + missingPost.join('、'));
});

server.close();
await fs.promises.rm(stubDir, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
