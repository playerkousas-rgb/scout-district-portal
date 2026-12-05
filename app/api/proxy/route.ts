import { NextRequest, NextResponse } from 'next/server';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { DISTRICTS } from '@/lib/district';

/**
 * 童軍區管理平台 — API Proxy
 * 
 * 前端不直接呼叫 Google Apps Script，而是經此代理。
 * API Key 存在 Vercel 環境變數，不會出現在前端 JS。
 * 
 * 環境變數命名：PORTAL_{區碼}_APIKEY
 * 例如：PORTAL_SKW_APIKEY=ak_xxxxxxxx
 * 
 * GET: /api/proxy?districtCode=SKW&action=xxx&...
 * POST: /api/proxy (body: { districtCode, action, ... })
 * Debug: POST /api/proxy { districtCode, action:'proxyDebug', token }（v4.39.0 起要登入）
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * ★ v4.39.0 加固：action 白名單（照 member-portal 做法）
 *
 * 之前 GET／POST 冇白名單：任何 action 都會被轉發並注入伺服器端 API Key，
 * 全靠 Apps Script 每個 action 自己驗 token 頂住。一旦後台加了一個忘記驗 token
 * 的 action，匿名請求就會即刻外洩資料。以下三個表係「第二道閘」：
 *
 *   1. GET_ACTIONS          — 後台 doGet「公開（成員系統，唔使登入）」嗰批
 *                             ＋本管理系統自己（要 token）嘅 GET
 *   2. GET_PARAM_WHITELIST  — 每個 GET action 實際會用到嘅查詢參數
 *   3. POST_ACTIONS         — 本前端（管理系統）實際會送嘅 POST action
 *   4. PUBLIC_SUBMIT_FIELDS — 公開提交表單嘅欄位白名單（同 member-portal 一致）
 *
 * 白名單以外一律 403。加新 action 前，先喺 lib/api.ts 加 caller，再喺呢度加名。
 */
const GET_ACTIONS = new Set([
  // ── ① 後台 doGet 嘅匿名可讀 action（公開；唔食 token）──
  'getHealthCheck',        // 部署健康檢查（doGet 內免 API Key 分段）
  'getPublicInfo',
  'getConfig',
  'getSystem',
  'listVenues',
  'listItems',
  'listCourseLinks',
  'listCourses',
  'listAllCourses',
  'listCourseParams',
  'listActivityNotices',
  'listAnnouncements',
  'listDistrictTroops',
  'listPublicWarrants',    // doGet 管理段落內，但本身唔食 token；成員系統公開委任書名單用
  // ⚠️ proxyDebug 已由 v4.39.0 移出公開 GET：改為 POST + 必須有效登入 token
  //    （之前任何人打 GET 就讀到 apiKey 頭 6 個字元、key 長度、上游 apiBase）。

  // ── ② 本管理系統自己嘅 GET，全部【一定要 token】──
  // 呢批唔可以一刀切 403（管理系統整個前端靠 GET 讀資料）。後台每個 action
  // 都自己驗 checkToken_／requireLogin_／requireCardView_，proxy 只做「唔識就唔轉發」。
  'verify', 'getCards', 'getPerms', 'getUsers', 'getDelegation', 'getRegistry',
  'getWarrants', 'getCourseLinks', 'getCirculars', 'getLockList', 'getVenueBookings',
  'getPendingInbox', 'getStockRequests', 'getAnnouncements', 'getActivityNotices',
  'getAwardsBoard', 'getTroopDirectoryBoard', 'getVisitBoard', 'getTroopContacts',
  'getVisitRequests', 'getLinks', 'getKeyDates', 'getDistrictEvents', 'getPasscodes',
  'listDebitNotes', 'listIncidentReports', 'getDistrictFeedback', 'getDCFeedback',
  'getVenues',
]);

/**
 * 要登入嘅 GET action（上表 ②）。呢批預設只轉發 `token`，
 * 另有需要嘅（日期範圍／班別）喺下面逐個列出。
 */
const MANAGED_GET_ACTIONS = new Set([
  'verify', 'getCards', 'getPerms', 'getUsers', 'getDelegation', 'getRegistry',
  'getWarrants', 'getCourseLinks', 'getCirculars', 'getLockList', 'getVenueBookings',
  'getPendingInbox', 'getStockRequests', 'getAnnouncements', 'getActivityNotices',
  'getAwardsBoard', 'getTroopDirectoryBoard', 'getVisitBoard', 'getTroopContacts',
  'getVisitRequests', 'getLinks', 'getKeyDates', 'getDistrictEvents', 'getPasscodes',
  'listDebitNotes', 'listIncidentReports', 'getDistrictFeedback', 'getDCFeedback',
  'getVenues',
]);

/**
 * 各 GET action 會被轉發嘅查詢參數（逐個列明，唔係全部放行）。
 * 公開 action 唔會轉發 token；管理 action 預設只轉發 token＋下表列出嘅額外參數。
 */
const GET_PARAM_WHITELIST: Record<string, string[]> = {
  // 公開（匿名可讀）
  listActivityNotices: ['year', 'section', 'nature'],
  listAnnouncements: ['pinnedOnly', 'limit', 'since'],
  // 管理系統（要 token）；額外參數逐個列明
  getVisitBoard: ['token', 'from', 'to'],
  getDistrictEvents: ['token', 'from', 'to'],
  getAnnouncements: ['token'],
  getActivityNotices: ['token'],
};

/** 實際會轉發嘅參數：管理 GET 預設 ['token']，其餘跟表。 */
function allowedGetParams(action: string): string[] {
  const explicit = GET_PARAM_WHITELIST[action];
  if (explicit) return explicit;
  return MANAGED_GET_ACTIONS.has(action) ? ['token'] : [];
}

/** 本前端實際會用嘅 POST action。管理 action 全部要 token，但仍在此列明作加固。 */
const POST_ACTIONS = new Set([
  // 公開提交（成員系統／管理系統共用）
  'submitVenueRequest',
  'submitStockRequest',
  'submitStockBatchRequest',
  'submitActivityNotice',
  'submitCourseReg',
  'submitDistrictFeedback',
  'submitVisitRequest',
  // 登入／帳戶
  'login',
  'staffLogin',
  'changePassword',
  'changeStaffPassword',
  'requestPasswordReset',
  'resetPassword',
  'delegatePerms',
  'revokePerms',
  // 管理系統（全部經 lib/api.ts；後台各自再驗 token／Perms）
  'setVenueBookingStatus', 'setStockRequestStatus', 'setStockBatchStatus',
  'confirmVenueBooking', 'approveVenueBooking', 'resendVenueApprovalEmail',
  'rejectVenueBooking', 'updateVenueBooking', 'venueUnlock',
  'getVenueLockConfig', 'saveVenueLockConfig',
  'getDistrictCalendarSubcalendars', 'saveDistrictCalendarSubcalendar',
  'setCourseRegStatus', 'setRegFeePaid',
  'saveVenue', 'deleteVenue', 'saveItem', 'deleteItem', 'deleteActivityNotice',
  'saveAwardMember', 'deleteAwardMember', 'importAwardMembers',
  'saveAwardTypes', 'saveAwardDeadlines',
  'saveVisit', 'deleteVisit', 'saveDebitNote', 'importDebitNotes',
  'saveTroopContact', 'deleteTroopContact', 'setVisitRequestStatus',
  'saveUnits', 'saveUnitSections',
  'saveAnnouncement', 'deleteAnnouncement', 'restoreAnnouncement',
  'setAnnouncementPinned', 'setAnnouncementActive',
  'getContactNames', 'saveContactName',
  'prepareWarrantRows', 'completeWarrant',
  'saveLink', 'deleteLink', 'saveKeyDate', 'deleteKeyDate',
  'savePasscode', 'deletePasscode',
  'saveDistrictEvent', 'deleteDistrictEvent',
  'submitIncidentReport', 'updateIncidentReport', 'deleteIncidentReport',
  'saveCourseLink', 'deleteCourseLink', 'saveCourse', 'deleteCourse',
  'pullCourseProfile', 'createCourseSheet', 'pushCourseSetup', 'pullCourseSheetRaw',
  'getCourseSetup', 'pullCourseSummary', 'saveCourseApproval',
  'setCoursePaymentCheck', 'setCourseRefund', 'sendCourseEmail', 'sendCourseRegNotice',
  'getCourseOpsInfo', 'listHubCourses',
  'saveCircular', 'deleteCircular', 'getYmisCredentials',
  'setBudgetSheetUrl', 'setCircularStatus',
  'savePerms', 'addRole', 'updateRole', 'deleteRole', 'setLock',
  'batchCreateUsers', 'updateUser', 'deleteUser',
  'setCardEnabled', 'setCategoryEnabled', 'installPlugin', 'uninstallPlugin',
  'saveStaff', 'deleteStaff',
  // 後台 doPost 內同樣存在嘅 read-only action（前端用 POST 呼叫）
  'getLockList',
  // 部署診斷（v4.39.0：由公開 GET 搬過嚟，必須帶有效登入 token）
  'proxyDebug',
]);

/**
 * 成員系統提交表單時真正會用到嘅欄位（對齊 member-portal proxy 嘅 POST_FIELDS）。
 * 管理 action 唔限制欄位（後台自己驗 token／用途），只做 action 白名單。
 */
const PUBLIC_SUBMIT_FIELDS: Record<string, string[]> = {
  submitVenueRequest: [
    'venueId', 'startDate', 'endDate', 'name', 'phone', 'email', 'troop', 'position',
    'activityName', 'attendeeCount', 'purpose', 'agreeRules',
  ],
  submitStockRequest: [
    'itemId', 'qty', 'purpose', 'borrowDate', 'returnDate', 'name', 'phone', 'email',
    'troop', 'position', 'agreeRules',
  ],
  submitStockBatchRequest: [
    'items', 'purpose', 'borrowDate', 'returnDate', 'name', 'phone', 'email',
    'troop', 'position', 'agreeRules', 'batchRef',
  ],
  submitActivityNotice: [
    'year', 'section', 'sections', 'nature', 'troop', 'activityName',
    'startDateTime', 'endDateTime', 'location',
    'membersCount', 'leadersCount', 'parentsCount',
    'leaderName', 'leaderPhone', 'leaderEmail', 'note',
  ],
  submitDistrictFeedback: [
    'category', 'message', 'wantReply', 'contactName', 'contactType', 'contact', 'dcOnly',
  ],
  submitVisitRequest: [
    'type', 'troop', 'section', 'activityName', 'preferredDate', 'preferredTime',
    'location', 'purpose', 'attendeeCount', 'wantReply', 'contactName', 'contactType', 'contact',
  ],
  submitCourseReg: [
    'courseId', 'memberType', 'nameZh', 'nameEn', 'gender', 'dob', 'phone', 'email',
    'scoutDistrict', 'region', 'troop', 'scoutId', 'scoutPosition', 'reason',
    'consentParent', 'gName', 'gRelation', 'gEmail', 'gPhone',
    'consentLeader', 'leaderName', 'leaderTitle', 'leaderEmail',
    'payMethod', 'payer', 'payAccount', 'needReceipt', 'remark',
    'receiptFileName', 'receiptMimeType', 'receiptDataUrl', 'formDataUrl',
  ],
};

function noStoreJson(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

function constantTimeTextEqual(a: string, b: string) {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}

/** 本機開發用：設 PORTAL_DEV_APIBASE 可把所有區指向本機模擬後台（production 一律忽略） */
function apiBaseFor(district: { apiBase: string }): string {
  if (process.env.NODE_ENV !== 'production' && process.env.PORTAL_DEV_APIBASE) return process.env.PORTAL_DEV_APIBASE;
  return district.apiBase;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const districtCode = searchParams.get('districtCode');
  const action = searchParams.get('action') || 'getHealthCheck';

  // 共用帳密與電子鎖金鑰設定只可經 POST；不可將 token/金鑰放在可記錄的 GET URL。
  if (action === 'login' || action === 'proxyMasterLogin' || action === 'getYmisCredentials' || action === 'getVenueLockConfig' || action === 'saveVenueLockConfig') {
    return NextResponse.json({ ok: false, error: 'Method not allowed' }, {
      status: 405, headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  }

  // ★ v4.39.0：action 白名單（第二道閘）。白名單以外唔會轉發、唔會注入 API Key。
  if (!GET_ACTIONS.has(action)) {
    return NextResponse.json({ ok: false, error: '此 proxy 不允許使用該 action。' }, {
      status: 403, headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  }

  if (!districtCode) {
    return NextResponse.json({ ok: false, error: 'Missing districtCode' }, { status: 400 });
  }

  const district = DISTRICTS[districtCode as keyof typeof DISTRICTS];
  if (!district) {
    return NextResponse.json({ ok: false, error: 'Unknown district' }, { status: 400 });
  }

  const envVarName = `PORTAL_${districtCode}_APIKEY`;
  const apiKey = process.env[envVarName] || '';


  if (!apiKey) {
    return NextResponse.json({
      ok: false,
      error: `District API Key not set (need env var ${envVarName}), please contact platform admin`,
    }, { status: 500 });
  }

  // Build target URL for GET
  // ★ v4.39.0：查詢參數亦要白名單。只轉發該 action 明列嘅參數
  // （listActivityNotices: year／section／nature；listAnnouncements: pinnedOnly／limit／since；
  //   管理 GET 預設只有 token＋逐個列出嘅額外參數），其餘一律唔會送到後台。
  const allowedParams = allowedGetParams(action);
  const url = new URL(apiBaseFor(district));
  url.searchParams.set('action', action);
  url.searchParams.set('apiKey', apiKey);
  for (const key of allowedParams) {
    const value = searchParams.get(key);
    if (value !== null) url.searchParams.set(key, value);
  }

  try {
    const res = await fetch(url.toString(), { cache: 'no-store' });
    const text = await res.text();
    if (/<!doctype html|<html/i.test(text)) {
      return NextResponse.json({ ok: false, error: 'Apps Script not public (Deploy → Anyone): ' + text.slice(0, 100) }, { status: 502 });
    }
    try {
      return NextResponse.json(JSON.parse(text));
    } catch (e) {
      return NextResponse.json({ ok: false, error: 'Apps Script returned non-JSON: ' + text.slice(0, 200) }, { status: 502 });
    }
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: 'Proxy POST error: ' + (err.message || String(err)) }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { districtCode, action, ...rest } = body;
  // The browser must never override the server-side district API key.
  delete rest.apiKey;

  // ★ v4.39.0：action 白名單（第二道閘）。白名單以外唔會轉發、唔會注入 API Key。
  if (typeof action !== 'string' || !POST_ACTIONS.has(action)) {
    return noStoreJson({ ok: false, error: '此 proxy 不允許使用該 action。' }, 403);
  }
  if (action === 'proxyMasterLogin') {
    return noStoreJson({ ok: false, error: 'Method not allowed' }, 405);
  }

  // 公開提交表單再收窄到實際欄位（同 member-portal 一致）。
  let forwarded: Record<string, unknown> = rest;
  const submitFields = PUBLIC_SUBMIT_FIELDS[action];
  if (submitFields) {
    forwarded = {};
    for (const key of submitFields) {
      if (rest[key] !== undefined) forwarded[key] = rest[key];
    }
  }

  if (!districtCode) {
    return NextResponse.json({ ok: false, error: 'Missing districtCode' }, { status: 400 });
  }

  const district = DISTRICTS[districtCode as keyof typeof DISTRICTS];
  if (!district) {
    return NextResponse.json({ ok: false, error: 'Unknown district' }, { status: 400 });
  }

  const envVarName = `PORTAL_${districtCode}_APIKEY`;
  const apiKey = process.env[envVarName] || '';

  if (!apiKey) {
    return NextResponse.json({
      ok: false,
      error: `District API Key not set (need env var ${envVarName}), please contact platform admin`,
    }, { status: 500 });
  }

  // 部署診斷（v4.39.0）：由公開 GET 搬過嚟，必須帶有效登入 token，且唔會回 key 片段。
  if (action === 'proxyDebug') {
    const token = typeof rest.token === 'string' ? rest.token : '';
    if (!token) return noStoreJson({ ok: false, error: '需要登入' }, 401);
    let session: any = null;
    try {
      const check = await fetch(`${apiBaseFor(district)}?action=verify&token=${encodeURIComponent(token)}&apiKey=${encodeURIComponent(apiKey)}`, { cache: 'no-store' });
      const body = await check.json();
      session = body && body.ok ? body.data : null;
    } catch { session = null; }
    // 只限超管／維護身份睇部署診斷
    const trusted = !!session && (session.isAdmin === true || String(session.role || '').toUpperCase() === 'SYSADMIN');
    if (!trusted) return noStoreJson({ ok: false, error: '沒有權限' }, 403);
    return noStoreJson({
      ok: true, debug: true,
      districtCode, districtName: district.name,
      envVarName, apiKeyFound: !!apiKey,
      // ⚠️ 唔回 apiKey 任何字元、唔回 key 長度、唔回上游完整網址
      apiBaseHost: (() => { try { return new URL(apiBaseFor(district)).host; } catch { return '(invalid)'; } })(),
      envKeysConfigured: Object.keys(process.env)
        .filter(k => k.startsWith('PORTAL_') && !/MASTER_(PASSWORD|BRIDGE_SECRET)$/.test(k)).sort(),
    });
  }

  // sheep 密碼只由 Vercel runtime 驗證。Apps Script 只收到短效、一次性的 HMAC 授權，
  // 共用 API Key 仍不足以自行簽發維護 token（成員系統亦持有此 API Key）。
  if (action === 'login' && String(rest.email || '').trim().toLowerCase() === 'sheep') {
    const passwordEnvName = `PORTAL_${districtCode}_MASTER_PASSWORD`;
    const bridgeEnvName = `PORTAL_${districtCode}_MASTER_BRIDGE_SECRET`;
    const configuredPassword = process.env[passwordEnvName] || '';
    const bridgeSecret = process.env[bridgeEnvName] || '';
    const suppliedPassword = typeof rest.password === 'string' ? rest.password : '';
    if (!configuredPassword) {
      return noStoreJson({ ok: false, error: `維護密碼未設定（Vercel env: ${passwordEnvName}）` }, 503);
    }
    if (!bridgeSecret) {
      return noStoreJson({ ok: false, error: `維護登入橋接未設定（Vercel env: ${bridgeEnvName}）` }, 503);
    }
    if (!suppliedPassword || !constantTimeTextEqual(suppliedPassword, configuredPassword)) {
      return noStoreJson({ ok: false, error: '帳號或密碼不正確' }, 401);
    }

    const assertion = JSON.stringify({
      email: 'sheep',
      exp: Date.now() + 30_000,
      nonce: randomBytes(16).toString('hex'),
    });
    const signature = createHmac('sha256', bridgeSecret).update(assertion, 'utf8').digest('hex');
    try {
      const res = await fetch(apiBaseFor(district), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'proxyMasterLogin', apiKey, assertion, signature }),
        cache: 'no-store',
      });
      const text = await res.text();
      if (/<!doctype html|<html/i.test(text)) {
        return noStoreJson({ ok: false, error: 'Apps Script not public (Deploy → Anyone): ' + text.slice(0, 100) }, 502);
      }
      try {
        return noStoreJson(JSON.parse(text), res.ok ? 200 : 502);
      } catch {
        return noStoreJson({ ok: false, error: 'Apps Script returned non-JSON: ' + text.slice(0, 200) }, 502);
      }
    } catch (err: any) {
      return noStoreJson({ ok: false, error: 'Proxy POST error: ' + (err.message || String(err)) }, 502);
    }
  }

  // POST to Apps Script with apiKey in body
  // 公開提交表單只轉發白名單欄位（forwarded）；管理 action 原樣轉發，靠後台驗 token／Perms。
  const postBody = { ...forwarded, action, apiKey };

  try {
    const res = await fetch(apiBaseFor(district), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(postBody),
      cache: 'no-store',
    });
    const text = await res.text();
    if (/<!doctype html|<html/i.test(text)) {
      return NextResponse.json({ ok: false, error: 'Apps Script not public (Deploy → Anyone): ' + text.slice(0, 100) }, { status: 502 });
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(text);
    } catch (e) {
      return NextResponse.json({ ok: false, error: 'Apps Script returned non-JSON: ' + text.slice(0, 200) }, { status: 502 });
    }
    const response = NextResponse.json(parsedJson);
    // 敏感帳密與電子鎖設定絕不可喺 CDN／瀏覽器快取。
    if (action === 'login' || action === 'proxyMasterLogin' || action === 'getYmisCredentials' || action === 'getVenueLockConfig' || action === 'saveVenueLockConfig') {
      response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    }
    return response;
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: 'Proxy POST error: ' + (err.message || String(err)) }, { status: 502 });
  }
}
