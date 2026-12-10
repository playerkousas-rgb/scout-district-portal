/**
 * API 封裝：所有請求經 /api/proxy 轉發，API Key 不經前端。
 * 區碼從 localStorage 讀取（同 DBS 3.0 模式）。
 */

import { DISTRICT_STORAGE_KEY } from './district.ts';
import type {
  ApiResult, UserSession, CardDef, DistrictConfig, PermsBundle, AccessLevel,
  SystemState, RegistryBundle, PluginItem, RoleDef, PortalUser, BatchUserInput,
  CourseLink, Venue, VenueLockInfo, VenueUnlockResult, VenueLockConfigStatus, VenueLockConfigInput, VenueApproveResult, BackendHealthInfo,
  VenueBooking, StockItem, StockRequest, ActivityNotice, IncidentReport, DelegationBundle,
  Announcement, AwardsBoard, AwardMember, AwardType, Visit, VisitBoard, TroopDirectoryBoard, ScoutUnit, UnitSection,
  TroopContact, TroopContactsBoard, VisitRequest, VisitRequestsBoard,
  AccessBoard, DistrictLink, KeyDate, Passcode, DistrictEvent, DistrictEventBoard, DistrictCalendarSubcalendarBoard,
  Circular, CircularsBoard, CircularStatus, DistrictFeedback, CourseProfile, CourseSetup, CourseSheetRaw, SetupCell, NoticeFields,
  CourseChange, CourseRevision, CourseOpsInfo, CourseRegNoticeRec, HubCoursesResult,
  DistrictTroopDirectory,
} from './types.ts';
import type { BudgetRow, BudgetSummary, DeptContact, OrgGroup, OrgMember, StaffRow } from './externalParsers.ts';
import type { DebitNoteDraft, DebitNoteRecord } from './debitNote.ts';

export interface DebitNoteImportSummary {
  imported: number;
  duplicates: number;
  duplicateRefs: string[];
  errors: Array<{ row: number; ref: string; error: string }>;
  aborted: boolean;
}
import type { IcsEvent } from './ics.ts';
import { isDemoMode } from './demo/session.ts';
import { demoCall, demoExternal } from './demo/engine.ts';
import { demoNoticeFields } from './notice-parse.ts';
import { displayRoomCardTitle, displayRoomCards, ensureSkwRoomsCard } from './roomCardLabel.ts';

function getDistrictCode(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(DISTRICT_STORAGE_KEY) || '';
}

async function callGet<T = any>(action: string, params: Record<string, string> = {}): Promise<ApiResult<T>> {
  // 🎭 模擬示範版：全部行本地引擎，唔會打去後端
  if (isDemoMode()) return demoCall(action, { ...params }, 'GET') as ApiResult<T>;
  const districtCode = getDistrictCode();
  const url = new URL('/api/proxy', window.location.origin);
  url.searchParams.set('districtCode', districtCode);
  url.searchParams.set('action', action);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  try {
    const res = await fetch(url.toString(), { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok && data && data.error) return { ok: false, error: data.error };
    return data;
  } catch (error: any) {
    console.error('GET Error:', error);
    return { ok: false, error: '連線失敗：' + (error?.message || '請確認該區後台已部署且 API Key 已設定。') };
  }
}

/** v4.5.0：外部公開資料（港島地域／總會網頁、預算 Sheet、房間日曆）— 由 /api/external 伺服器端代抓，唔經 Apps Script */
async function callExternal<T = any>(kind: string, params: Record<string, string> = {}): Promise<ApiResult<T>> {
  // 🎭 模擬示範版：外部資料用內建示範資料
  if (isDemoMode()) return demoExternal(kind, { ...params }) as ApiResult<T>;
  const url = new URL('/api/external', window.location.origin);
  url.searchParams.set('kind', kind);
  Object.entries(params).forEach(([k, v]) => { if (v !== '') url.searchParams.set(k, v); });
  try {
    const res = await fetch(url.toString(), { cache: 'no-store' });
    return await res.json();
  } catch (error) {
    console.error('External Error:', error);
    return { ok: false, error: '連線失敗：暫時未能讀取外部資料。' };
  }
}

async function callPost<T = any>(action: string, body: Record<string, unknown> = {}): Promise<ApiResult<T>> {
  // 🎭 模擬示範版：全部行本地引擎，唔會打去後端
  if (isDemoMode()) return demoCall(action, { ...body }, 'POST') as ApiResult<T>;
  const districtCode = getDistrictCode();
  const postBody = { districtCode, action, ...body };

  try {
    const res = await fetch('/api/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(postBody),
      cache: 'no-store',
    });
    const data = await res.json();
    if (!res.ok && data && data.error) return { ok: false, error: data.error };
    return data;
  } catch (error: any) {
    console.error('POST Error:', error);
    return { ok: false, error: '連線失敗：' + (error?.message || '請確認該區後台已部署且 API Key 已設定。') };
  }
}

export interface WarrantRecord {
  id: string; name: string; position: string; troop: string; appointmentDate: string;
  expiryDate: string; expired: boolean; needsReview: boolean;
  number: string; status: 'collection' | 'presentation' | 'completed'; recipient: string;
  completedAt: string; completedBy: string;
}
export interface WarrantBoard {
  access: AccessLevel; items: WarrantRecord[];
  mail: Array<{ key: string; attachment: string; status: string; detail: string; at: string }>;
}
export const api = {
  prepareWarrantRows: (token: string): Promise<ApiResult<{updated: number; errors: string[]}>> => callPost('prepareWarrantRows', { token }),
  getWarrants: (token: string): Promise<ApiResult<WarrantBoard>> => callGet('getWarrants', { token }),
  completeWarrant: (token: string, id: string, recipient: string): Promise<ApiResult<{completed: boolean}>> => callPost('completeWarrant', { token, id, recipient }),
  login: (email: string, password: string, remember = false): Promise<ApiResult<UserSession>> =>
    callPost('login', { email, password, remember }),

  getConfig: (): Promise<ApiResult<DistrictConfig>> => callGet('getConfig'),
  /** 公開設定（成員系統同一份）：旅號清單 troopList 等 */
  getPublicInfo: (): Promise<ApiResult<{ districtName: string; districtCode: string; troopList?: string[]; locked?: boolean; teamupBookingUrl?: string }>> => callGet('getPublicInfo'),
  /** Teamup 已公開分享日曆網址（Vercel server-side 解析；不回傳 API Token） */
  getTeamupCalendarUrl: async (): Promise<ApiResult<{ url: string }>> => {
    if (isDemoMode()) return { ok: false, error: '示範環境沒有即時 Teamup 日曆' };
    try {
      const response = await fetch('/api/teamup/calendar-url', { cache: 'no-store' });
      return await response.json();
    } catch {
      return { ok: false, error: 'Teamup 公開日曆連線失敗' };
    }
  },

  getCards: async (token: string): Promise<ApiResult<CardDef[]>> => {
    const r = await callGet<CardDef[]>('getCards', { token });
    return r.ok && r.data ? { ...r, data: ensureSkwRoomsCard(r.data, getDistrictCode()) } : r;
  },

  verify: (token: string): Promise<ApiResult<UserSession>> =>
    callGet('verify', { token }),

  // 健康檢查（接入測試與後端版本／電子鎖就緒檢查）
  health: (): Promise<ApiResult<BackendHealthInfo>> => callGet('getHealthCheck'),

  // 權限管理
  getPerms: async (token: string): Promise<ApiResult<PermsBundle>> => {
    const r = await callGet<PermsBundle>('getPerms', { token });
    return r.ok && r.data ? { ...r, data: { ...r.data, cards: displayRoomCards(r.data.cards) } } : r;
  },
  savePerms: (token: string, matrix: Record<string, Record<string, AccessLevel>>):
    Promise<ApiResult<{ saved: boolean }>> =>
    callPost('savePerms', { token, matrix }),
  setCardEnabled: (token: string, cardId: string, enabled: boolean):
    Promise<ApiResult<{ saved: boolean; cardId: string; enabled: boolean }>> =>
    callPost('setCardEnabled', { token, cardId, enabled }),
  // 密碼（v4.4.0）：忘記密碼寄重設連結去帳戶電郵；用重設代碼設定新密碼
  requestPasswordReset: (email: string, resetUrlBase: string): Promise<ApiResult<{ sent: boolean; message: string }>> =>
    callPost('requestPasswordReset', { email, resetUrlBase }),
  resetPassword: (resetToken: string, newPassword: string): Promise<ApiResult<{ reset: boolean; email: string }>> =>
    callPost('resetPassword', { resetToken, newPassword }),
  // 授權／收回（v4.4.0）
  getDelegation: async (token: string): Promise<ApiResult<DelegationBundle>> => {
    const r = await callGet<DelegationBundle>('getDelegation', { token });
    return r.ok && r.data ? { ...r, data: { ...r.data, cards: r.data.cards.map(displayRoomCardTitle) } } : r;
  },
  delegatePerms: (token: string, targetRole: string, grants: Record<string, AccessLevel>): Promise<ApiResult<{ applied: number; rejected: string[] }>> =>
    callPost('delegatePerms', { token, targetRole, grants }),
  revokePerms: (token: string, targetRole: string): Promise<ApiResult<{ revoked: number; roles: string[] }>> =>
    callPost('revokePerms', { token, targetRole }),
  changePassword: (token: string, oldPassword: string, newPassword: string):
    Promise<ApiResult<{ changed: boolean }>> =>
    callPost('changePassword', { token, oldPassword, newPassword }),
  setCategoryEnabled: (token: string, category: string, enabled: boolean):
    Promise<ApiResult<{ saved: boolean; category: string; enabled: boolean; count: number }>> =>
    callPost('setCategoryEnabled', { token, category, enabled }),

  // 角色管理（DC / SYSADMIN）
  addRole: (token: string, role: string, label: string): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('addRole', { token, role, label }),
  updateRole: (token: string, role: string, label: string): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('updateRole', { token, role, label }),
  deleteRole: (token: string, role: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteRole', { token, role }),

  // 前端帳戶管理
  getUsers: (token: string): Promise<ApiResult<PortalUser[]>> => callGet('getUsers', { token }),
  batchCreateUsers: (token: string, users: BatchUserInput[]): Promise<ApiResult<{ created: number; skipped: number; rejected: { row: number; email: string; reason: string }[] }>> => callPost('batchCreateUsers', { token, users }),
  updateUser: (token: string, email: string, patch: Partial<PortalUser> & { password?: string; resetToDefault?: boolean }): Promise<ApiResult<{ saved: boolean; temporaryPassword?: string }>> => callPost('updateUser', { token, email, patch }),
  deleteUser: (token: string, email: string): Promise<ApiResult<{ deleted: boolean }>> => callPost('deleteUser', { token, email }),

  // 系統鎖定
  getSystem: (): Promise<ApiResult<SystemState>> => callGet('getSystem'),
  setLock: (token: string, locked: boolean, message?: string): Promise<ApiResult<{ locked: boolean }>> =>
    callPost('setLock', { token, locked, message }),

  // 外掛
  getRegistry: (token: string): Promise<ApiResult<RegistryBundle>> =>
    callGet('getRegistry', { token }),
  installPlugin: (token: string, plugin: PluginItem): Promise<ApiResult<{ installed: boolean }>> =>
    callPost('installPlugin', { token, plugin }),
  uninstallPlugin: (token: string, cardId: string): Promise<ApiResult<{ uninstalled: boolean }>> =>
    callPost('uninstallPlugin', { token, cardId }),

  // 訓練班（CourseLinks + 報名審批）
  getCourseLinks: (token: string): Promise<ApiResult<CourseLink[]>> =>
    callGet('getCourseLinks', { token }),
  saveCourseLink: (token: string, link: CourseLink): Promise<ApiResult<{ saved: boolean; courseId: string }>> =>
    callPost('saveCourseLink', { token, link }),
  deleteCourseLink: (token: string, courseId: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteCourseLink', { token, courseId }),
  pullCourseProfile: (token: string, req: { courseId?: string; scriptExecUrl?: string; scriptApiKey?: string; gsUrl?: string; publicCourseId?: string }): Promise<ApiResult<CourseProfile>> =>
    callPost('pullCourseProfile', { token, ...req }),
  /** 📥 通告 URL 自動讀料（舊制開班登記）：伺服器抓 PDF 抽字解析，唔經 /api/proxy */
  parseNotice: (url: string): Promise<ApiResult<{ fields: NoticeFields; source: { url: string; kind: string; pages?: number; via?: string }; text: string }>> => {
    if (isDemoMode()) {
      return Promise.resolve({
        ok: true,
        data: { fields: demoNoticeFields(), source: { url, kind: 'pdf', pages: 1 }, text: '' },
      });
    }
    try {
      const u = new URL('/api/notice', window.location.origin);
      u.searchParams.set('url', url);
      return fetch(u.toString(), { cache: 'no-store' }).then(r => r.json());
    } catch (error) {
      console.error('Notice Error:', error);
      return Promise.resolve({ ok: false, error: '連線失敗：暫時未能讀取通告。' });
    }
  },
  // ── 新制直入（v4.14.0）：自動建班 Sheet＋雙向同步＋全文讀取 ──
  createCourseSheet: (token: string, req: { link: Partial<CourseLink>; setup: CourseSetup; cells: SetupCell[]; clEmail?: string }): Promise<ApiResult<{ created: boolean; courseId: string; sheetId: string; sheetUrl: string; cellsApplied: number; skippedTabs: string[]; sharedTo: string; shareWarning: string }>> =>
    callPost('createCourseSheet', { token, ...req }),
  pushCourseSetup: (token: string, req: { courseId: string; setup: CourseSetup; cells: SetupCell[] }): Promise<ApiResult<{ pushed: boolean; courseId: string; sheetId: string; cellsApplied: number; skippedTabs: string[] }>> =>
    callPost('pushCourseSetup', { token, ...req }),
  pullCourseSheetRaw: (token: string, req: { courseId?: string; scriptExecUrl?: string; scriptApiKey?: string }): Promise<ApiResult<CourseSheetRaw>> =>
    callPost('pullCourseSheetRaw', { token, ...req }),
  getCourseSetup: (token: string, courseId: string): Promise<ApiResult<{ courseId: string; sheetId: string; setup: CourseSetup | null }>> =>
    callPost('getCourseSetup', { token, courseId }),
  // ── 新版流程（v4.17.0：訓練班系統先行）── 批核／修訂／收款核對／CL 電郵／開班指引
  pullCourseSummary: (token: string, req: { courseId?: string; scriptExecUrl?: string; scriptApiKey?: string; gsUrl?: string; publicCourseId?: string }): Promise<ApiResult<Record<string, unknown>>> =>
    callPost('pullCourseSummary', { token, ...req }),
  saveCourseApproval: (token: string, req: {
    courseId: string; by: string;
    cells: SetupCell[];                                 // 核心修改（setupCellsWithLabels 出嘅 cells 子集）
    approval?: 'APPROVED' | 'PENDING' | '';             // '' = 唔掂批准格
    courseEmail?: string; changes?: CourseChange[]; revisionNote?: string;
    link?: Partial<CourseLink>;                         // 開班登記摘要同步
  }): Promise<ApiResult<{ saved: boolean; courseId: string; path: string; approvalDone: boolean; cellsApplied: number; skippedTabs: string[]; warnings: string[]; revisions: CourseRevision[] }>> =>
    callPost('saveCourseApproval', { token, ...req }),
  setCoursePaymentCheck: (token: string, req: { courseId: string; checks: Array<{ id: string; verified: boolean }>; by: string }): Promise<ApiResult<{ saved: boolean; results: Array<{ id: string; ok: boolean; error?: string; verified?: boolean }>; path: string }>> =>
    callPost('setCoursePaymentCheck', { token, ...req }),
  setCourseRefund: (token: string, req: { courseId: string; refunds: Array<{ id: string; refunded: boolean }>; by: string }): Promise<ApiResult<{ saved: boolean; results: Array<{ id: string; ok: boolean; error?: string; refunded?: boolean }>; path: string }>> =>
    callPost('setCourseRefund', { token, ...req }),
  sendCourseEmail: (token: string, req: {
    courseId: string; kind: 'approved' | 'mounted' | 'payment' | 'custom';
    to: string; cc?: string; title?: string;
    replyTo?: string;                                   // 班信箱（XXX@skwscout.org.hk）——CL 回覆會去呢度
    changes?: CourseChange[]; noticeUrl?: string;
    paymentStats?: { checked: number; total: number; unchecked: number; pending?: string[] };
    note?: string; by?: string;
  }): Promise<ApiResult<{ sent: boolean; to: string; cc: string; fromUsed: string; warning: string; subject: string }>> =>
    callPost('sendCourseEmail', { token, ...req }),
  getCourseOpsInfo: (token: string): Promise<ApiResult<CourseOpsInfo>> =>
    callPost('getCourseOpsInfo', { token }),
  // v6.2.1 對接：讀訓練班系統（hub）公開班列表，攞班名＋公開課程ID 配對
  listHubCourses: (token: string): Promise<ApiResult<HubCoursesResult>> =>
    callPost('listHubCourses', { token }),
  // v4.17.1 收生通知：接納／不接納通知寄俾申請人（內容由班 Sheet 帶出；ReplyTo 班信箱＋CC 班領導人）
  sendCourseRegNotice: (token: string, req: {
    courseId: string; notices: Array<{ id: string; kind: 'approved' | 'rejected' }>; by: string; replyTo?: string;
  }): Promise<ApiResult<{ sent: number; results: Array<{ id: string; ok: boolean; error?: string }>; regNotices: Record<string, CourseRegNoticeRec>; replyTo?: string; warning?: string }>> =>
    callPost('sendCourseRegNotice', { token, ...req }),

  // 區通告（職員專用；輸出傳統格式 PDF 上載區網）
  getCirculars: (token: string): Promise<ApiResult<CircularsBoard>> =>
    callGet('getCirculars', { token }),
  saveCircular: (token: string, circular: Partial<Circular>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('saveCircular', { token, circular }),
  deleteCircular: (token: string, id: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteCircular', { token, id }),
  setCircularStatus: (token: string, id: string, status: CircularStatus): Promise<ApiResult<{ saved: boolean; id: string; status: CircularStatus }>> =>
    callPost('setCircularStatus', { token, id, status }),

  // 借場（申請由 member-portal 公開端提交；呢度做一條龍審批＋製電子鎖匙＋回傳）
  /** 公開場地清單（匿名，唔含 scienerLockId — v4.39.0 PDPO 收窄） */
  listVenues: (): Promise<ApiResult<Venue[]>> => callGet('listVenues'),
  /** 管理系統場地清單：要 token（canVenue／venueReg 權限），連 scienerLockId */
  getVenues: (token: string): Promise<ApiResult<Venue[]>> => callGet('getVenues', { token }),
  getLockList: (token: string): Promise<ApiResult<{
    apiBase: string;
    configuredLockId: string;
    locks: VenueLockInfo[];
  }>> => callGet('getLockList', { token }),
  /** 即時遙距開啟 Config 預設門鎖；後台會重新驗證 canVenue 權限 */
  venueUnlock: (token: string): Promise<ApiResult<VenueUnlockResult>> =>
    callPost('venueUnlock', { token }),
  getVenueLockConfig: (token: string): Promise<ApiResult<VenueLockConfigStatus>> =>
    callPost('getVenueLockConfig', { token }),
  saveVenueLockConfig: (token: string, config: VenueLockConfigInput): Promise<ApiResult<VenueLockConfigStatus>> =>
    callPost('saveVenueLockConfig', { token, config }),
  getVenueBookings: (token: string): Promise<ApiResult<VenueBooking[]>> => callGet('getVenueBookings', { token }),
  setVenueBookingStatus: (token: string, id: string, status: string): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('setVenueBookingStatus', { token, id, status }),
  // 聯調批核：狀態 approved + Teamup 轉色（唔掂鎖、唔寄密碼）
  confirmVenueBooking: (token: string, id: string): Promise<ApiResult<{ saved: boolean; teamupEventId?: string; warn: string }>> =>
    callPost('confirmVenueBooking', { token, id }),
  // 完整批核：TTLock 限時密碼 + Teamup 轉色 + 電郵申請人 + 回傳狀態／pwdRef
  approveVenueBooking: (
    token: string,
    id: string,
    opts?: { reissue?: boolean; allowFallback?: boolean },
  ): Promise<ApiResult<VenueApproveResult>> =>
    callPost('approveVenueBooking', { token, id, ...(opts || {}) }),
  rejectVenueBooking: (token: string, id: string): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('rejectVenueBooking', { token, id }),
  updateVenueBooking: (token: string, id: string, patch: Record<string, string>): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('updateVenueBooking', { token, id, patch }),
  submitVenueRequest: (body: Record<string, string>): Promise<ApiResult<{ refCode: string; id?: string; teamupEventId?: string; warn?: string }>> =>
    callPost('submitVenueRequest', body),
  getPendingInbox: (token: string): Promise<ApiResult<{
    venue: { id: string; type: string; refCode: string; title: string; name: string; startDate: string; endDate: string; purpose: string }[];
    stock: { id: string; type: string; refCode: string; title: string; name: string; startDate: string; endDate: string; purpose: string }[];
    total: number;
  }>> => callGet('getPendingInbox', { token }),
  saveVenue: (token: string, venue: Venue): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('saveVenue', { token, venue }),
  deleteVenue: (token: string, venueId: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteVenue', { token, venueId }),

  // 借物資
  listItems: (): Promise<ApiResult<StockItem[]>> => callGet('listItems'),
  getStockRequests: (token: string): Promise<ApiResult<StockRequest[]>> => callGet('getStockRequests', { token }),
  setStockRequestStatus: (token: string, id: string, status: string): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('setStockRequestStatus', { token, id, status }),
  /** 一次過批核整張多款物資申請（同一 batchRef）；庫存逐行加減，只寄一封通知 */
  setStockBatchStatus: (token: string, batchRef: string, status: string):
    Promise<ApiResult<{ saved: boolean; batchRef: string; count: number; failed: string[] }>> =>
    callPost('setStockBatchStatus', { token, batchRef, status }),
  saveItem: (token: string, item: StockItem): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('saveItem', { token, item }),
  deleteItem: (token: string, itemId: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteItem', { token, itemId }),

  // 知會
  /** ★ 公開投影（v4.39.0 PDPO）：匿名 GET 只回活動資料，唔回領袖姓名／電話／電郵／備註。
   *  管理系統（要睇完整資料）請用 getActivityNotices（要 token）。 */
  listActivityNotices: (params: Record<string, string> = {}): Promise<ApiResult<ActivityNotice[]>> =>
    callGet('listActivityNotices', params),
  /** 管理系統用：登入＋旅團「活動知會」卡權限 → 完整欄位（含領袖聯絡方法） */
  getActivityNotices: (token: string): Promise<ApiResult<ActivityNotice[]>> =>
    callGet('getActivityNotices', { token }),
  submitActivityNotice: (data: Record<string, string>): Promise<ApiResult<{ refCode: string }>> =>
    callPost('submitActivityNotice', data),
  deleteActivityNotice: (token: string, id: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteActivityNotice', { token, id }),

  // 消息發佈（v4.6.0）：呢邊發 → 成員系統 member-portal 首頁頂部置頂顯示；呢邊刪／下架即刻消失
  /** 公開讀（同成員系統睇到嘅完全一樣）：pinnedOnly 只要置頂 */
  listAnnouncements: (params: { pinnedOnly?: boolean; limit?: number; since?: string } = {}): Promise<ApiResult<Announcement[]>> =>
    callGet('listAnnouncements', {
      ...(params.pinnedOnly ? { pinnedOnly: '1' } : {}),
      ...(params.limit ? { limit: String(params.limit) } : {}),
      ...(params.since ? { since: params.since } : {}),
    }),
  /** 管理系統列表：連未到期／已過期／已下架都回 */
  getAnnouncements: (token: string): Promise<ApiResult<Announcement[]>> =>
    callGet('getAnnouncements', { token }),
  /** 新增（id 留空）或更新消息 */
  saveAnnouncement: (token: string, announcement: Partial<Announcement>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('saveAnnouncement', { token, announcement }),
  // ── 🎖 獎勵提名（v4.7.0）──────────────────────────────
  /** 一次過攞名冊 + 年期規則 */
  getAwardsBoard: (token: string): Promise<ApiResult<AwardsBoard>> =>
    callGet('getAwardsBoard', { token }),
  /** 新增（id 留空）或更新一位成員 */
  saveAwardMember: (token: string, member: Partial<AwardMember>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('saveAwardMember', { token, member }),
  deleteAwardMember: (token: string, id: string): Promise<ApiResult<{ deleted: boolean; id: string }>> =>
    callPost('deleteAwardMember', { token, id }),
  /** 由 Excel 貼上批量匯入；mode: merge（同名同旅團更新）／replace（清空重寫） */
  importAwardMembers: (token: string, rows: Partial<AwardMember>[], mode: 'merge' | 'replace'): Promise<ApiResult<{ added: number; updated: number; skipped: number }>> =>
    callPost('importAwardMembers', { token, rows, mode }),
  /** 儲存獎項及年期設定（整張表覆寫） */
  // ── 🏕 旅團探訪（v4.8.1）──────────────────────────────
  // DEBIT NOTE：完整後端帳簿、舊單重開及整批 Excel／CSV 遷移。
  listDebitNotes: (token: string): Promise<ApiResult<DebitNoteRecord[]>> =>
    callGet('listDebitNotes', { token }),
  saveDebitNote: (token: string, note: DebitNoteDraft & { id?: string }): Promise<ApiResult<{ saved: boolean; record: DebitNoteRecord }>> =>
    callPost('saveDebitNote', { token, note }),
  importDebitNotes: (token: string, rows: Array<DebitNoteDraft & { sourceRow?: number }>):
    Promise<ApiResult<DebitNoteImportSummary>> => callPost('importDebitNotes', { token, rows }),

  /** 成員系統公開讀取區內旅團名錄；Apps Script API Key 仍只在伺服器端 proxy。 */
  listDistrictTroops: (): Promise<ApiResult<DistrictTroopDirectory>> => callGet('listDistrictTroops'),

  getTroopDirectoryBoard: (token: string): Promise<ApiResult<TroopDirectoryBoard>> =>
    callGet('getTroopDirectoryBoard', { token }),
  getVisitBoard: (token: string, from?: string, to?: string): Promise<ApiResult<VisitBoard>> =>
    callGet('getVisitBoard', { token, ...(from ? { from } : {}), ...(to ? { to } : {}) }),
  saveVisit: (token: string, visit: Partial<Visit>): Promise<ApiResult<{ saved: boolean; id: string; troop: string; visitDate: string }>> =>
    callPost('saveVisit', { token, visit }),
  deleteVisit: (token: string, id: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteVisit', { token, id }),
  saveUnits: (token: string, units: ScoutUnit[]): Promise<ApiResult<{ saved: boolean; count: number }>> =>
    callPost('saveUnits', { token, units }),
  /** v4.30.0：傳 troop 時只儲存所選旅；省略時相容舊版全表儲存。需要「旅團資料」子分頁 edit。 */
  saveUnitSections: (token: string, rows: UnitSection[], troop?: string): Promise<ApiResult<{ saved: boolean; count: number }>> =>
    callPost('saveUnitSections', { token, rows, ...(troop !== undefined ? { troop } : {}) }),

  // ── 🔒 旅團聯絡（v4.32.0，Perms 行 troopContacts；個人資料不經公開 API） ──
  getTroopContacts: (token: string): Promise<ApiResult<TroopContactsBoard>> =>
    callGet('getTroopContacts', { token }),
  saveTroopContact: (token: string, contact: Partial<TroopContact>): Promise<ApiResult<{ saved: boolean; id: string }>> =>
    callPost('saveTroopContact', { token, contact }),
  deleteTroopContact: (token: string, id: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteTroopContact', { token, id }),

  // ── 📨 聯絡區會（v4.32.0，Perms 行 troopRequests；成員端經其 proxy 用公開 submit） ──
  submitVisitRequest: (data: Record<string, unknown>): Promise<ApiResult<{ id: string; refCode: string }>> =>
    callPost('submitVisitRequest', data as Record<string, string>),
  getVisitRequests: (token: string): Promise<ApiResult<VisitRequestsBoard>> =>
    callGet('getVisitRequests', { token }),
  setVisitRequestStatus: (token: string, id: string, patch: Partial<Pick<VisitRequest, 'status' | 'assignedTo' | 'districtNote'>>): Promise<ApiResult<{ saved: boolean; id: string }>> =>
    callPost('setVisitRequestStatus', { token, id, patch }),

  saveAwardTypes: (token: string, types: AwardType[]): Promise<ApiResult<{ saved: boolean; count: number; newColumns: string[] }>> =>
    callPost('saveAwardTypes', { token, types }),

  deleteAnnouncement: (token: string, id: string): Promise<ApiResult<{ deleted: boolean; id: string }>> =>
    callPost('deleteAnnouncement', { token, id }),
  /** v4.9.0：還原已刪除留底嘅消息（還原後係「已下架」狀態） */
  restoreAnnouncement: (token: string, id: string): Promise<ApiResult<{ restored: boolean; id: string }>> =>
    callPost('restoreAnnouncement', { token, id }),
  setAnnouncementPinned: (token: string, id: string, pinned: boolean): Promise<ApiResult<{ saved: boolean; id: string; pinned: boolean }>> =>
    callPost('setAnnouncementPinned', { token, id, pinned }),
  setAnnouncementActive: (token: string, id: string, active: boolean): Promise<ApiResult<{ saved: boolean; id: string; active: boolean }>> =>
    callPost('setAnnouncementActive', { token, id, active }),

  // ── 🎖 獎勵提名：提名期死線（v4.9.0，民青局嘉許）──
  saveAwardDeadlines: (token: string, cfg: { habDistrict: string; habHq: string }): Promise<ApiResult<{ saved: boolean; deadlineCfg: { habDistrict: string; habHq: string } }>> =>
    callPost('saveAwardDeadlines', { token, cfg }),

  // ── 🔗 常用連結（v4.33.0；Perms 行 links，預設 ADC 或以上 ✏️、全部已登入職員 👁）──
  getLinks: (token: string): Promise<ApiResult<AccessBoard<DistrictLink>>> =>
    callGet('getLinks', { token }),
  saveLink: (token: string, link: Partial<DistrictLink>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('saveLink', { token, link }),
  deleteLink: (token: string, id: string): Promise<ApiResult<{ deleted: boolean; id: string }>> =>
    callPost('deleteLink', { token, id }),

  // ── 📅 重要日期（v4.33.0；Perms 行 keyDates，預設 DDC 或以上 ✏️、全部已登入職員 👁）──
  getKeyDates: (token: string): Promise<ApiResult<AccessBoard<KeyDate>>> =>
    callGet('getKeyDates', { token }),
  /** 只需 title + dateText；後台會自己解析排序日期，唔信前端計出嚟嘅值 */
  saveKeyDate: (token: string, keyDate: Partial<KeyDate>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('saveKeyDate', { token, keyDate }),
  deleteKeyDate: (token: string, id: string): Promise<ApiResult<{ deleted: boolean; id: string }>> =>
    callPost('deleteKeyDate', { token, id }),

  // ── 🗓️ 區會行事曆（v4.36.0；Teamup 直連；ADC+ 新增、DDC+／STAFF／管理員編輯）──
  getDistrictEvents: (token: string, from?: string, to?: string): Promise<ApiResult<DistrictEventBoard>> =>
    callGet('getDistrictEvents', { token, ...(from ? { from } : {}), ...(to ? { to } : {}) }),
  getDistrictCalendarSubcalendars: (token: string): Promise<ApiResult<DistrictCalendarSubcalendarBoard>> =>
    callPost('getDistrictCalendarSubcalendars', { token }),
  saveDistrictCalendarSubcalendar: (token: string, subcalendarId: string): Promise<ApiResult<{ saved: boolean; subcalendarId: string; subcalendarName: string; warn?: string }>> =>
    callPost('saveDistrictCalendarSubcalendar', { token, subcalendarId }),
  saveDistrictEvent: (token: string, event: Partial<DistrictEvent>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean; warn?: string }>> =>
    callPost('saveDistrictEvent', { token, event }),
  deleteDistrictEvent: (token: string, id: string, expectedUpdatedAt: string): Promise<ApiResult<{ deleted: boolean; id: string; warn?: string }>> =>
    callPost('deleteDistrictEvent', { token, id, expectedUpdatedAt }),

  // ── 🔢 實體密碼（v4.33.0；Perms 行 passcodes，預設 DDC 或以上 ✏️、全部已登入職員 👁）──
  getPasscodes: (token: string): Promise<ApiResult<AccessBoard<Passcode>>> =>
    callGet('getPasscodes', { token }),
  savePasscode: (token: string, passcode: Partial<Passcode>): Promise<ApiResult<{ saved: boolean; id: string; created: boolean }>> =>
    callPost('savePasscode', { token, passcode }),
  deletePasscode: (token: string, id: string): Promise<ApiResult<{ deleted: boolean; id: string }>> =>
    callPost('deletePasscode', { token, id }),

  // ── 📇 聯絡簿：地域職員姓名區方自訂（v4.9.0；電話唔變人會轉）──
  getContactNames: (token: string): Promise<ApiResult<{ names: Record<string, string> }>> =>
    callPost('getContactNames', { token }),
  /** name 留空 = 還原官方同步名 */
  saveContactName: (token: string, key: string, name: string): Promise<ApiResult<{ saved: boolean; key: string; name: string }>> =>
    callPost('saveContactName', { token, key, name }),

  // 意外／應變：意外報告（只喺按「確定提交」時先送後台；草稿留喺本機）
  submitIncidentReport: (token: string, report: IncidentReport): Promise<ApiResult<{ refCode: string; id: string }>> =>
    callPost('submitIncidentReport', { token, report }),
  listIncidentReports: (token: string): Promise<ApiResult<IncidentReport[]>> =>
    callGet('listIncidentReports', { token }),
  updateIncidentReport: (token: string, id: string, patch: Partial<IncidentReport>): Promise<ApiResult<{ saved: boolean }>> =>
    callPost('updateIncidentReport', { token, id, patch }),
  deleteIncidentReport: (token: string, id: string): Promise<ApiResult<{ deleted: boolean }>> =>
    callPost('deleteIncidentReport', { token, id }),

  // 「你講我聽」意見箱：DC 私密留言由後端再做 DC／超管角色檢查
  getDistrictFeedback: (token: string): Promise<ApiResult<DistrictFeedback[]>> =>
    callGet('getDistrictFeedback', { token }),
  getDCFeedback: (token: string): Promise<ApiResult<DistrictFeedback[]>> =>
    callGet('getDCFeedback', { token }),

  // ── v4.5.0 外部同步（/api/external）──
  /** 港島地域職員直線電話（hkirscout.org.hk 專業領袖及受薪職員） */
  extRegionStaff: (): Promise<ApiResult<ExternalMeta & { rows: StaffRow[]; updated: string }>> => callExternal('regionStaff'),
  /** 港島地域總監架構 */
  extRegionOrg: (): Promise<ApiResult<ExternalMeta & { groups: OrgGroup[]; updated: string }>> => callExternal('regionOrg'),
  /** 總會香港總監諮議會 */
  extHksaCouncil: (): Promise<ApiResult<ExternalMeta & { members: OrgMember[] }>> => callExternal('hksaCouncil'),
  /** 總會 11 個署聯絡 */
  extHksaDepts: (): Promise<ApiResult<ExternalMeta & { depts: (DeptContact & { ok: boolean })[] }>> => callExternal('hksaDepts'),
  /** 區年度預算（Google Sheet gviz CSV） */
  extBudget: (sheetUrl = ''): Promise<ApiResult<ExternalMeta & { rows: BudgetRow[]; summary: BudgetSummary[]; sheetUrl: string }>> =>
    callExternal('budget', { sheet: sheetUrl }),
  setBudgetSheetUrl: (token: string, budgetSheetUrl: string): Promise<ApiResult<{ saved: boolean; budgetSheetUrl: string }>> =>
    callPost('setBudgetSheetUrl', { token, budgetSheetUrl }),
  /** 地域房間日曆（公開 ICS）；room 留空 = 全部 */
  extRooms: (room = '', from = '', days = 14): Promise<ApiResult<ExternalMeta & { from: number; to: number; days: number; rooms: RoomEvents[] }>> =>
    callExternal('rooms', { room, from, days: String(days) }),
  /** 區總部已確認借用：Vercel 只讀公開 Teamup ICS、只回傳匿名時段；不經 4.18.0 區後台新 action。 */
  extDistrictHqBookings: async (token: string, from: string, days: number): Promise<ApiResult<DistrictHqBookings>> => {
    if (isDemoMode()) return demoCall('getDistrictHqBookings', { token, from, days }, 'POST') as ApiResult<DistrictHqBookings>;
    try {
      const url = new URL('/api/rooms/hq', window.location.origin);
      url.searchParams.set('districtCode', getDistrictCode());
      url.searchParams.set('from', from);
      url.searchParams.set('days', String(days));
      const res = await fetch(url.toString(), { cache: 'no-store' });
      return await res.json();
    } catch {
      return { ok: false, error: 'Teamup 公開日曆連線失敗' };
    }
  },
  /** 只喺受保護頁面按掣時讀取；後台先核對總監級／職員身份及 ymis 卡權限。 */
  getYmisCredentials: (token: string): Promise<ApiResult<YmisCredentials>> =>
    callPost('getYmisCredentials', { token }),
};

/** /api/external 共同欄位 */
export interface ExternalMeta {
  fetchedAt: string;     // 伺服器抓取時間（ISO）
  cached?: boolean;      // 命中伺服器快取
  stale?: boolean;       // 上游失敗，回傳最後一次成功結果
  staleReason?: string;
  source?: string;
}
export interface RoomEvents { id: string; ok: boolean; error?: string; events: IcsEvent[] }
export interface DistrictHqBookings { configured: boolean; events: IcsEvent[]; fetchedAt?: string }
/** 唯有 getYmisCredentials 後台 action 可回傳，切勿存入 localStorage／示範資料。 */
export interface YmisCredentials { configured: boolean; username?: string; password?: string }
