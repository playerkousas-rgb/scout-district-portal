'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { loadSession, saveSession, clearSession } from '@/lib/session';
import { useDistrict } from '@/lib/useDistrict';
import type { UserSession, CardDef, BackendHealthInfo } from '@/lib/types';
import { dashboardCards, isDashboardShortcut } from '@/lib/dashboardCards';
import { canManageAccounts } from '@/lib/accountRoles';
import { canDelegate, isSuper, levelLabel, levelOf } from '@/lib/levels';
import { applyCardOrder, clearCardOrder, loadCardOrder, moveInList, saveCardOrder, type CardOrderMap } from '@/lib/cardOrder';
import { enterDemoRole } from '@/lib/demo/session';
import { DEMO_IDENTITIES } from '@/lib/demo/seed';
import CardItem from '@/components/CardItem';
import PendingTicker from '@/components/PendingTicker';
import WeatherDecisionBanner from '@/components/WeatherDecisionBanner';
import NewsTopPanel from '@/components/NewsTopPanel';

const REMEMBER_KEY = 'portal_remember_login';

type LoginMode = 'login' | 'forgot' | 'reset';

export default function HomePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { district, hasDistrict, withDistrict, districtCode } = useDistrict();
  const [session, setSession] = useState<UserSession | null>(null);
  const [cards, setCards] = useState<CardDef[]>([]);
  // One-click unlock visibility is based on the fresh venueReg access returned by the backend,
  // never the locally cached dashboard cards.
  const [venueRegEditAccess, setVenueRegEditAccess] = useState(false);
  const [venueUnlockHealth, setVenueUnlockHealth] = useState<BackendHealthInfo | null>(null);
  const [venueUnlockStatusLoading, setVenueUnlockStatusLoading] = useState(false);
  const [venueUnlockStatusError, setVenueUnlockStatusError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockFeedback, setUnlockFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // v4.9.0：自行排列卡片次序（瀏覽器 localStorage，各用戶各自記住）
  const [cardOrder, setCardOrder] = useState<CardOrderMap>({});
  const [reordering, setReordering] = useState(false);
  const dragFrom = useRef<number | null>(null);
  const activeSessionTokenRef = useRef('');
  const cardLoadRequestRef = useRef(0);

  // 登入表單
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  const [locked, setLocked] = useState(false);
  const [lockMsg, setLockMsg] = useState('');
  const [mode, setMode] = useState<LoginMode>('login');
  const [info, setInfo] = useState('');
  const [installPrompt, setInstallPrompt] = useState<(Event & { prompt?: () => Promise<void> }) | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(!!standalone);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as Event & { prompt?: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // 忘記密碼 / 重設
  const [resetToken, setResetToken] = useState('');
  const [resetPw1, setResetPw1] = useState('');
  const [resetPw2, setResetPw2] = useState('');

  // 首次登入強制改密碼
  const [forcePw1, setForcePw1] = useState('');
  const [forcePw2, setForcePw2] = useState('');
  const [forceErr, setForceErr] = useState('');
  const [forceBusy, setForceBusy] = useState(false);

  // 已選區後：查系統鎖定 + 既有登入（瀏覽器記住）
  useEffect(() => {
    if (!hasDistrict) return;
    const s = loadSession();
    if (s) {
      activeSessionTokenRef.current = s.token;
      setSession(s);
      loadCards(s);
    }
    try {
      const rememberedEmail = localStorage.getItem(REMEMBER_KEY);
      if (rememberedEmail) setEmail(rememberedEmail);
    } catch { /* ignore */ }
    (async () => {
      try {
        const r = await api.getSystem();
        if (r.ok && r.data?.locked) { setLocked(true); setLockMsg(r.data.lockMessage || '系統維護中。'); }
      } catch { /* ignore */ }
    })();
  }, [hasDistrict]);

  // 電郵入面嘅重設連結：/?d=SKW&reset=TOKEN
  useEffect(() => {
    const t = searchParams.get('reset');
    if (t) { setResetToken(t); setMode('reset'); }
  }, [searchParams]);

  // 舊 session 升級：後台 v4.4.0 開始回傳 level / mustChangePassword，用 verify 補回
  useEffect(() => {
    if (!session || typeof session.level === 'number') return;
    (async () => {
      const r = await api.verify(session.token);
      if (r.ok && r.data && typeof r.data.level === 'number') {
        const merged = { ...session, ...r.data, token: session.token };
        saveSession(merged); setSession(merged);
      }
    })();
  }, [session]);

  async function loadCards(s: UserSession) {
    if (!s.token || activeSessionTokenRef.current !== s.token) return;
    const requestId = ++cardLoadRequestRef.current;
    // Never trust a cached permission to expose a physical unlock control. It is restored only
    // after the fresh card list below confirms venueReg edit access.
    setVenueRegEditAccess(false);
    setVenueUnlockHealth(null);
    setVenueUnlockStatusLoading(false);
    setVenueUnlockStatusError('');
    setUnlockFeedback(null);
    setUnlocking(false);
    const cacheKey = `sdp_cards_${districtCode || ''}_${s.email || ''}`;
    let hasCached = false;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as Parameters<typeof dashboardCards>[0];
        if (Array.isArray(parsed) && parsed.length) {
          const defaults = dashboardCards(parsed, s);
          const saved = loadCardOrder(districtCode || '', s.email || '');
          setCardOrder(saved);
          setCards(applyCardOrder(defaults, saved));
          hasCached = true;
        }
      }
    } catch {}
    if (!hasCached) setLoading(true);
    setError('');
    try {
      const r = await api.getCards(s.token);
      if (requestId !== cardLoadRequestRef.current || activeSessionTokenRef.current !== s.token) return;
      // 後台已過濾：隱藏卡片只會回傳俾超管（enabled=false 用作標示）
      if (r.ok && r.data) {
        const venueRegCard = r.data.find(c => c.cardId === 'venueReg');
        const canUnlockVenue = venueRegCard?.access === 'edit';
        setVenueRegEditAccess(canUnlockVenue);
        if (canUnlockVenue) setVenueUnlockStatusLoading(true);
        try { sessionStorage.setItem(cacheKey, JSON.stringify(r.data)); } catch {}
        const defaults = dashboardCards(r.data, s);
        const saved = loadCardOrder(districtCode || '', s.email || '');
        setCardOrder(saved);
        setCards(applyCardOrder(defaults, saved));
      }
      else if (!hasCached) setError(r.error || '無法載入卡片');
    } catch {
      if (requestId === cardLoadRequestRef.current && activeSessionTokenRef.current === s.token && !hasCached) {
        setError('連線失敗：請確認該區後台網址已設定且已部署。');
      }
    } finally {
      if (requestId === cardLoadRequestRef.current && activeSessionTokenRef.current === s.token) setLoading(false);
    }
  }

  // Only users with fresh venueReg edit access need the non-sensitive lock readiness flags.
  useEffect(() => {
    if (!session?.token || !venueRegEditAccess) {
      setVenueUnlockHealth(null);
      setVenueUnlockStatusLoading(false);
      setVenueUnlockStatusError('');
      return;
    }

    let cancelled = false;
    setVenueUnlockHealth(null);
    setVenueUnlockStatusLoading(true);
    setVenueUnlockStatusError('');
    void (async () => {
      try {
        const r = await api.health();
        if (cancelled) return;
        if (r.ok && r.data) setVenueUnlockHealth(r.data);
        else setVenueUnlockStatusError(r.error || '未能確認門鎖設定，請重新載入主控台。');
      } catch {
        if (!cancelled) setVenueUnlockStatusError('未能連線確認門鎖設定，請重新載入主控台。');
      } finally {
        if (!cancelled) setVenueUnlockStatusLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [districtCode, session?.token, venueRegEditAccess]);

  // ── v4.9.0 卡片次序：移動一格 → 存返 localStorage ──
  const persistOrder = useCallback((list: CardDef[], email: string) => {
    const full: CardOrderMap = {};
    list.forEach((c, i) => { full[c.cardId] = i; });
    saveCardOrder(districtCode || '', email || '', full);
    return full;
  }, [districtCode]);

  function moveCard(from: number, to: number) {
    const next = moveInList(cards, from, to);
    if (next === cards) return;
    setCards(next);
    if (session) setCardOrder(persistOrder(next, session.email || ''));
  }

  function resetCardOrder() {
    if (!session) return;
    clearCardOrder(districtCode || '', session.email || '');
    const defaults = cards.slice().sort((a, b) => a.order - b.order);
    setCardOrder({});
    setCards(defaults);
  }

  // 桌面拖拽（手機用 ▲▼ 掣）
  const dragProps = (i: number) => ({
    draggable: true,
    onDragStart: () => { dragFrom.current = i; },
    onDragOver: (e: React.DragEvent) => { if (dragFrom.current !== null) e.preventDefault(); },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const from = dragFrom.current;
      dragFrom.current = null;
      if (from !== null && from !== i) moveCard(from, i);
    },
    onDragEnd: () => { dragFrom.current = null; },
    'data-card-index': i,
    onTouchStart: () => { dragFrom.current = i; },
    onTouchEnd: (e: React.TouchEvent) => {
      const from = dragFrom.current;
      dragFrom.current = null;
      if (from === null || !e.changedTouches?.[0]) return;
      const t = e.changedTouches[0];
      const el = document.elementFromPoint(t.clientX, t.clientY)?.closest('[data-card-index]') as HTMLElement | null;
      const to = el ? Number(el.dataset.cardIndex) : NaN;
      if (!Number.isNaN(to) && to !== from) moveCard(from, to);
    },
  });

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault(); setError(''); setInfo('');
    if (!email || !password) { setError('請輸入帳號及密碼'); return; }
    setLoggingIn(true);
    try {
      const r = await api.login(email.trim(), password, remember);
      if (r.ok && r.data) {
        // 記住登入：session 存 localStorage（依區碼分開）；「記住帳號」另存電郵方便下次
        activeSessionTokenRef.current = r.data.token;
        saveSession(r.data); setSession(r.data); loadCards(r.data);
        try { if (remember) localStorage.setItem(REMEMBER_KEY, email.trim()); else localStorage.removeItem(REMEMBER_KEY); } catch { /* ignore */ }
        setPassword('');
      } else setError(r.error || '帳號或密碼不正確');
    } catch {
      setError('連線失敗：請確認該區後台網址已設定且已部署。');
    } finally { setLoggingIn(false); }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault(); setError(''); setInfo('');
    if (!email.trim()) { setError('請輸入帳號電郵'); return; }
    setLoggingIn(true);
    try {
      const base = `${window.location.origin}${withDistrict('/')}`;
      const r = await api.requestPasswordReset(email.trim(), base);
      if (r.ok) setInfo(r.data?.message || '如該電郵已登記，重設連結已寄出。');
      else setError(r.error || '寄出失敗');
    } catch { setError('連線失敗'); } finally { setLoggingIn(false); }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault(); setError(''); setInfo('');
    if (!resetToken.trim()) { setError('請貼上電郵內嘅重設代碼'); return; }
    if (resetPw1.length < 8) { setError('新密碼最少 8 個字元'); return; }
    if (resetPw1 !== resetPw2) { setError('兩次輸入嘅新密碼唔一樣'); return; }
    setLoggingIn(true);
    try {
      const r = await api.resetPassword(resetToken.trim(), resetPw1);
      if (r.ok) {
        setInfo('密碼已重設 ✓ 請用新密碼登入。');
        if (r.data?.email) setEmail(r.data.email);
        setMode('login'); setResetPw1(''); setResetPw2(''); setResetToken('');
        router.replace(withDistrict('/'));
      } else setError(r.error || '重設失敗');
    } catch { setError('連線失敗'); } finally { setLoggingIn(false); }
  }

  async function handleForceChange(e: React.FormEvent) {
    e.preventDefault(); setForceErr('');
    if (!session) return;
    if (forcePw1.length < 8) { setForceErr('新密碼最少 8 個字元'); return; }
    if (forcePw1 === '1234' || forcePw1 === 'scout1234') { setForceErr('新密碼不可使用共用初始密碼'); return; }
    if (forcePw1 !== forcePw2) { setForceErr('兩次輸入嘅新密碼唔一樣'); return; }
    setForceBusy(true);
    try {
      // 首次登入時輸入電郵重設後的新密碼，或管理員發出的隨機臨時密碼
      const r = await api.changePassword(session.token, forceOld, forcePw1);
      if (r.ok) {
        const next = { ...session, mustChangePassword: false };
        saveSession(next); setSession(next); setForcePw1(''); setForcePw2(''); setForceOld('');
      } else setForceErr(r.error || '修改失敗');
    } catch { setForceErr('連線失敗'); } finally { setForceBusy(false); }
  }
  const [forceOld, setForceOld] = useState('');

  function logout() {
    activeSessionTokenRef.current = '';
    cardLoadRequestRef.current += 1;
    clearSession();
    setSession(null);
    setCards([]);
    setVenueRegEditAccess(false);
    setVenueUnlockHealth(null);
    setVenueUnlockStatusLoading(false);
    setVenueUnlockStatusError('');
    setUnlocking(false);
    setUnlockFeedback(null);
  }

  // 🎭 模擬示範版：一鍵以示範身份進入（本地沙盒，唔會掂正式後台）
  function startDemo(roleKey: string) {
    enterDemoRole(roleKey);
    window.location.assign(withDistrict('/'));
  }
  // 改自己密碼
  const [showPw, setShowPw] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  async function submitPw() {
    if (!session) return;
    setPwErr(''); setPwMsg('');
    const r = await api.changePassword(session.token, oldPw, newPw);
    if (r.ok) { setPwMsg('密碼已更新 ✓'); setOldPw(''); setNewPw(''); }
    else setPwErr(r.error || '修改失敗');
  }

  async function unlockVenueDoor() {
    if (!session?.token || !venueRegEditAccess || !venueUnlockReady || unlocking) return;
    if (!confirm('⚠️ 即時遙距開啟預設門鎖，不會建立限時密碼。請先確認現場安全並有人看守。確定發送開鎖指令？')) return;

    setUnlocking(true);
    setUnlockFeedback(null);
    try {
      const r = await api.venueUnlock(session.token);
      if (!r.ok || !r.data) {
        setUnlockFeedback({ type: 'error', message: r.error || '遙距開鎖失敗，請先檢查門鎖及網關狀態。' });
      } else if (r.data.simulated) {
        setUnlockFeedback({ type: 'success', message: r.data.msg || '示範模式：沒有發送實體開鎖指令。' });
      } else {
        const lockLabel = r.data.lockId ? `預設門鎖 #${r.data.lockId}` : '預設門鎖';
        setUnlockFeedback({ type: 'success', message: `已向${lockLabel}發送即時開鎖指令；TTLock 已確認接收，請留意現場門鎖狀態。` });
      }
    } catch {
      setUnlockFeedback({ type: 'error', message: '連線失敗，未能確認開鎖指令結果；請先檢查門鎖狀態再重試。' });
    } finally {
      setUnlocking(false);
    }
  }

  // 超管：卡片開啟／隱藏（隱藏後只有超管見到）
  const [cardBusy, setCardBusy] = useState('');
  async function toggleCardEnabled(card: CardDef) {
    if (!session) return;
    setCardBusy(card.cardId); setError('');
    try {
      const r = await api.setCardEnabled(session.token, card.cardId, !card.enabled);
      if (r.ok) await loadCards(session);
      else setError(r.error || '操作失敗');
    } catch { setError('連線失敗'); } finally { setCardBusy(''); }
  }

  const superUser = isSuper(session);
  const hiddenCount = useMemo(() => cards.filter(c => !c.enabled).length, [cards]);
  const venueUnlockReady = !!venueUnlockHealth
    && !venueUnlockHealth.ttlockDisabled
    && !!venueUnlockHealth.ttlockConfigured
    && !!venueUnlockHealth.lockIdSet;
  const venueUnlockBlockedReason = venueUnlockStatusLoading
    ? '正在確認預設門鎖設定…'
    : venueUnlockStatusError
    ? venueUnlockStatusError
    : !venueUnlockHealth
    ? '未能確認預設門鎖設定，請重新載入主控台。'
    : venueUnlockHealth.ttlockDisabled
    ? '目前為模擬模式，不會發送實體開鎖指令'
    : !venueUnlockHealth.ttlockConfigured
    ? 'TTLock 帳密未就緒，請管理員完成設定'
    : !venueUnlockHealth.lockIdSet
    ? '尚未設定預設門鎖 Lock ID（場地專屬鎖不適用於此按鈕）'
    : '';

  if (!hasDistrict) return null; // DistrictShell 會顯示選區

  // 已選區，未登入 → 第二重：帳戶登入 / 忘記密碼 / 重設密碼
  if (!session) {
    return (
      <div className="center-bg">
        <div className="panel">
          <div className="logo">🧭</div>
          <h1>{district?.name} 登入</h1>
          {mode === 'login' && <p className="sub">第二重：請登入你的帳戶</p>}
          {mode === 'forgot' && <p className="sub">忘記密碼：輸入帳號電郵，重設連結會寄去該帳戶登記嘅電郵</p>}
          {mode === 'reset' && <p className="sub">設定新密碼</p>}
          {locked && <div className="lock-banner">🔒 系統維護中<br /><small>{lockMsg}</small></div>}
          {error && <div className="err">{error}</div>}
          {info && <div className="success">✓ {info}</div>}

          {mode === 'login' && (
            <form onSubmit={handleLogin}>
              <div className="field"><label>帳號</label>
                <input type="text" placeholder="帳號或電郵" value={email} onChange={e => setEmail(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" /></div>
              <div className="field"><label>密碼</label>
                <input type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></div>
              <label className="remember-row">
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                <span>記住我（此瀏覽器下次自動登入）</span>
              </label>
              <button className="btn" type="submit" disabled={loggingIn}>{loggingIn ? '登入中…' : '登入'}</button>
              <div className="login-links">
                <button type="button" className="linkish" onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}>忘記密碼？</button>
                <button type="button" className="linkish" onClick={() => { setMode('reset'); setError(''); setInfo(''); }}>已有重設代碼</button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot}>
              <div className="field"><label>帳號電郵</label>
                <input type="email" placeholder="例如 adc.cub@skwscout.org.hk" value={email} onChange={e => setEmail(e.target.value)} autoCapitalize="none" autoComplete="username" /></div>
              <button className="btn" type="submit" disabled={loggingIn}>{loggingIn ? '寄出中…' : '寄出重設連結'}</button>
              <div className="login-links">
                <button type="button" className="linkish" onClick={() => { setMode('login'); setError(''); }}>← 返回登入</button>
              </div>
              <p className="hint">連結 24 小時內有效，只會寄去該帳戶喺區 Google Sheet 登記嘅電郵。</p>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset}>
              <div className="field"><label>重設代碼（電郵連結會自動填好）</label>
                <input type="text" placeholder="貼上電郵內嘅代碼" value={resetToken} onChange={e => setResetToken(e.target.value)} autoCapitalize="none" /></div>
              <div className="field"><label>新密碼（最少 8 字元）</label>
                <input type="password" value={resetPw1} onChange={e => setResetPw1(e.target.value)} autoComplete="new-password" /></div>
              <div className="field"><label>再輸入一次</label>
                <input type="password" value={resetPw2} onChange={e => setResetPw2(e.target.value)} autoComplete="new-password" /></div>
              <button className="btn" type="submit" disabled={loggingIn}>{loggingIn ? '處理中…' : '設定新密碼'}</button>
              <div className="login-links">
                <button type="button" className="linkish" onClick={() => { setMode('login'); setError(''); }}>← 返回登入</button>
              </div>
            </form>
          )}
          <p className="hint">帳號與權限由該區自己的 Google Sheet 控制。</p>

          {/* 🎭 v4.9.0 模擬示範版 — 未登入都可以試晒成個系統（本地沙盒） */}
          <div className="demo-entry">
            <div className="demo-entry-head">
              <span className="demo-badge">🎭 模擬示範版</span>
              <span className="demo-entry-title">未登入都可以試晒成個系統</span>
            </div>
            <p className="demo-entry-desc">
              完整示範資料（旅團探訪／借場借物資／消息發佈／訓練班…），改動<b>只存喺你嘅瀏覽器</b>，絕對唔會影響正式後台。
              以助理區總監（ADC）身份進入，<b>示範版權限全開</b>，咩功能都試到。
            </p>
            <div className="demo-entry-roles">
              {DEMO_IDENTITIES.map(r => (
                <button key={r.key} type="button" className="demo-chip demo-entry-chip" style={{ borderColor: r.color }} onClick={() => startDemo(r.key)} title={r.desc}>
                  {r.icon} 以{r.label}示範
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 首次登入或管理員發出臨時密碼 → 必須先改密碼，改完先入主控台
  if (session.mustChangePassword) {
    return (
      <div className="center-bg">
        <div className="panel">
          <div className="logo">🔑</div>
          <h1>首次登入：請先設定新密碼</h1>
          <p className="sub">{session.displayName}（{session.roleLabel}）— 為保安全，請立即更改初始／臨時密碼。</p>
          {forceErr && <div className="err">{forceErr}</div>}
          <form onSubmit={handleForceChange}>
            <div className="field"><label>目前密碼（輸入管理員提供的一次性密碼）</label>
              <input type="password" placeholder="一次性密碼" value={forceOld} onChange={e => setForceOld(e.target.value)} autoComplete="current-password" /></div>
            <div className="field"><label>新密碼（最少 8 字元，不可使用共用初始密碼）</label>
              <input type="password" value={forcePw1} onChange={e => setForcePw1(e.target.value)} autoComplete="new-password" /></div>
            <div className="field"><label>再輸入一次</label>
              <input type="password" value={forcePw2} onChange={e => setForcePw2(e.target.value)} autoComplete="new-password" /></div>
            <button className="btn" type="submit" disabled={forceBusy}>{forceBusy ? '儲存中…' : '儲存並進入主控台'}</button>
          </form>
          <div className="login-links"><button type="button" className="linkish" onClick={logout}>改用其他帳戶登入</button></div>
        </div>
      </div>
    );
  }

  // 已登入 → HERO + 卡片陣列
  return (
    <>
      <section className="dash-hero">
        <div className="dash-hero-top">
          <div>
            <p className="dash-hero-kicker">區管理系統</p>
            <h1 className="page-title" style={{ color: '#fff', fontSize: 26 }}>主控台</h1>
            <p className="dash-hero-sub">
              {session.roleLabel}
              {superUser ? <span className="lvl-chip super">L0 超管</span> : <span className="lvl-chip">L{levelOf(session)} {levelLabel(levelOf(session))}</span>}
              ，歡迎。以下是你權限範圍內的功能（由該區 Google Sheet 控制）。
            </p>
          </div>
          <div className="dash-hero-actions">
            {canManageAccounts(session) && <button className="admin-btn hero-ghost" onClick={() => router.push(withDistrict('/users'))}>👥 帳戶管理</button>}
            {canDelegate(session) && <button className="admin-btn hero-ghost" onClick={() => router.push(withDistrict('/delegate'))}>🤝 授權／收回</button>}
            {session.isAdmin && <button className="admin-btn hero-ghost" onClick={() => router.push(withDistrict('/plugins'))}>🧩 外掛市集</button>}
            {session.isAdmin && <button className="admin-btn hero-ghost" onClick={() => router.push(withDistrict('/admin'))}>⚙️ 權限/角色</button>}
            {venueRegEditAccess && (
              <div className="hero-unlock-control">
                <button
                  type="button"
                  className="admin-btn hero-ghost hero-unlock"
                  disabled={unlocking || !venueUnlockReady}
                  title={venueUnlockReady ? '即時遙距開啟 SCIENER_LOCK_ID 預設門鎖' : venueUnlockBlockedReason}
                  onClick={unlockVenueDoor}
                >
                  {unlocking ? '⏳ 正在發送開鎖指令…' : '🔓 一鍵開鎖'}
                </button>
                <span className={`hero-unlock-status${venueUnlockReady ? ' ready' : ''}`} role="status">
                  {venueUnlockReady ? '即時開啟預設門鎖' : venueUnlockBlockedReason}
                </span>
                {unlockFeedback && (
                  <span
                    className={`hero-unlock-feedback ${unlockFeedback.type === 'success' ? 'ok' : 'error'}`}
                    role={unlockFeedback.type === 'error' ? 'alert' : 'status'}
                  >
                    {unlockFeedback.message}
                  </span>
                )}
              </div>
            )}
            <button className="admin-btn hero-ghost" onClick={() => setShowPw(v => !v)}>🔑 改密碼</button>
            {!isStandalone && (
              <button
                className="admin-btn hero-ghost"
                onClick={async () => {
                  if (installPrompt?.prompt) {
                    await installPrompt.prompt();
                    setInstallPrompt(null);
                  } else {
                    alert('📲 加入主畫面方法：\n\n• iPhone / iPad (Safari)：點底部「分享」圖示 ⬆️ →「加入主畫面」\n• Android (Chrome)：點右上角「⋮」→「安裝應用程式」／「加到主畫面」\n\n加入後日後改版會自動更新，唔使重新加入。');
                  }
                }}
              >
                📲 加入主畫面
              </button>
            )}
            <button className="admin-btn hero-ghost" onClick={logout}>登出</button>
          </div>
        </div>
        <PendingTicker session={session} />
      </section>

      {showPw && (
        <div className="info-card" style={{ marginTop: 14, borderColor: '#fbbf24' }}>
          <div className="section-head"><div><h3>🔑 修改密碼</h3></div><button className="mini-btn" onClick={() => setShowPw(false)}>關閉</button></div>
          <div className="account-form" style={{ flexWrap: 'wrap', display: 'flex', gap: 8 }}>
            <input type="password" placeholder="舊密碼" value={oldPw} onChange={e => setOldPw(e.target.value)} style={{ width: 180 }} />
            <input type="password" placeholder="新密碼（最少 8 字元）" value={newPw} onChange={e => setNewPw(e.target.value)} style={{ width: 200 }} />
            <button className="btn-sm" onClick={submitPw}>更新</button>
            {pwErr && <span className="err" style={{ fontSize: 12 }}>{pwErr}</span>}
            {pwMsg && <span className="ok-msg">{pwMsg}</span>}
          </div>
        </div>
      )}

      {/* 📢 消息（v4.9.0）：一入主控台就喺最頂，ADC+ 可以直接編輯／刪除，唔使再搵卡片 */}
      <NewsTopPanel session={session} />

      {/* 天氣決策：而家有咩警告 → 活動應唔應該取消（活動指引通告 04/2018） */}
      <WeatherDecisionBanner districtCode={districtCode || ''} onOpen={() => router.push(withDistrict('/incident?tab=weather'))} />

      {superUser && (
        <div className="super-bar">
          <b>🛠 超管模式</b>
          <span>每張卡右上角可「開啟／隱藏」。隱藏後其他人一律睇唔到，只有超管仍可進入，方便私下加功能或升級。</span>
          {hiddenCount > 0 && <span className="lvl-chip super">目前隱藏 {hiddenCount} 張</span>}
        </div>
      )}

      <div style={{ height: 12 }} />
      {loading && <div className="center"><div className="spinner" /><div>載入卡片中…</div></div>}
      {error && <div className="err" style={{ maxWidth: 560 }}>{error}</div>}
      {!loading && !error && (
        <>
          <div className="card-order-bar">
            <button
              type="button"
              className={`mini-btn${reordering ? ' primary' : ''}`}
              onClick={() => setReordering(v => !v)}
            >
              {reordering ? '✅ 完成排位' : '🔀 自定排位'}
            </button>
            {reordering && <span className="muted" style={{ fontSize: 12 }}>按住卡片上下左右拖放即可調換位置</span>}
            <span className="muted" style={{ fontSize: 12 }}>
              ✋ 所有卡片均可拖拽、用 ▲▼ 或選「第幾位」排列；自動儲存於此瀏覽器，按區及帳戶分開記住
            </span>
            {Object.keys(cardOrder).length > 0 && (
              <button className="linkish" onClick={resetCardOrder}>↺ 還原預設次序</button>
            )}
          </div>
          <div className="grid">
            {cards.map((c, i) => (
              <CardItem
                key={c.cardId} card={c} role={session.role}
                canToggle={superUser && !isDashboardShortcut(c)}
                toggling={cardBusy === c.cardId}
                onToggle={() => toggleCardEnabled(c)}
                canReorder
                first={i === 0}
                last={i === cards.length - 1}
                position={i} total={cards.length} onMoveTo={to => moveCard(i, to)}
                onMoveUp={() => moveCard(i, i - 1)}
                onMoveDown={() => moveCard(i, i + 1)}
                dragProps={dragProps(i)}
              />
            ))}
          </div>
          <div className="legend">
            <span><i className="sq" style={{ background: '#16a34a' }} /> 內建</span>
            <span><i className="sq" style={{ background: '#4338ca' }} /> 跳轉</span>
            <span><i className="sq" style={{ background: '#94a3b8' }} /> 資源</span>
            <span><i className="sq done" /> 藍框＝已完成</span>
            <span><i className="sq todo" /> 虛線＝🚧 加入中</span>
            {superUser && <span><i className="sq hidden" /> 灰＝已隱藏（只有超管見）</span>}
            <span>✏️ 可管理　👁 可看</span>
          </div>
        </>
      )}
    </>
  );
}
