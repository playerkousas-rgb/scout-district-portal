'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, type WarrantBoard, type WarrantRecord } from '@/lib/api';
import { useRequireCard } from '@/lib/cardAccess';
import { compareWarrants } from '@/lib/warrants';
import BackLink from '@/components/BackLink';
const labels = { collection: '待領取', presentation: '待頒發', completed: '已完成' };
export default function CommitteePage() {
  const session = useRequireCard('committee');
  const [board, setBoard] = useState<WarrantBoard | null>(null);
  const [q, setQ] = useState('');
  const [troop, setTroop] = useState('');
  const [sort, setSort] = useState('troop');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('pending');
  const [recipients, setRecipients] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!session) return;
    setBusy(true); setError('');
    try {
      const r = await api.getWarrants(session.token);
      if (r.ok && r.data) setBoard(r.data); else setError(r.error || '載入失敗');
    } catch { setError('連線失敗'); } finally { setBusy(false); }
  }, [session]);
  useEffect(() => { void load(); }, [load]);
  async function complete(r: WarrantRecord) {
    const recipient = (recipients[r.id] || '').trim();
    if (!session || !recipient) { setError('請先輸入領取人姓名（可以代領）'); return; }
    if (!confirm(`確認「${r.name}」的委任書已交予「${recipient}」？系統會記錄香港日期，完成後不可在此修改。`)) return;
    setBusy(true); setError('');
    try {
      const result = await api.completeWarrant(session.token, r.id, recipient);
      if (result.ok) await load(); else setError(result.error || '儲存失敗');
    } catch { setError('連線失敗，請重新整理確認狀態'); } finally { setBusy(false); }
  }
  async function prepare() {
    if (!session || !confirm('只補齊空白 ID、狀態及到期日，不覆寫已有資料。繼續？')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await api.prepareWarrantRows(session.token);
      if (r.ok && r.data) {
        const message = `已補齊 ${r.data.updated} 行。${r.data.errors.join('；')}`;
        await load(); setNotice(message);
      } else setError(r.error || '補齊失敗');
    } catch { setError('連線失敗'); } finally { setBusy(false); }
  }
  const troops = Array.from(new Set((board?.items || []).map(r => r.troop).filter(Boolean)))
    .sort((a, b) => compareWarrants({troop:a,name:'',expiryDate:''}, {troop:b,name:'',expiryDate:''}, 'troop'));
  const rows = (board?.items || []).filter(r => {
    const active = !r.expired && !r.needsReview && r.status !== 'completed';
    const visible = status === 'pending' ? active : status === 'expired' ? r.expired && r.status !== 'completed' :
      status === 'review' ? r.needsReview : status === 'completed' ? r.status === 'completed' : active && r.status === status;
    return visible && (!troop || r.troop === troop) &&
      `${r.name} ${r.troop} ${r.position} ${r.number}`.toLowerCase().includes(q.toLowerCase().trim());
  }).sort((a,b) => compareWarrants(a,b,sort));
  return <main style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
    <BackLink />
    <h1>🗂 委任書登記及交收</h1>
    <p>電郵 Word 附件自動登記。續任待領取；新委任待頒發。只記錄已收到的委任書，不代表申請審批進度。</p>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}>
      <input aria-label="搜尋姓名、旅團或號碼" placeholder="搜尋姓名、旅團、職位或號碼" value={q} onChange={e => setQ(e.target.value)} />
      <select aria-label="交收狀態" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="pending">全部待辦</option><option value="collection">待領取</option>
        <option value="presentation">待頒發</option><option value="completed">已完成紀錄</option><option value="expired">已過期（未交收）</option><option value="review">資料待核對</option>
      </select>
      <select aria-label="旅團／區篩選" value={troop} onChange={e => setTroop(e.target.value)}><option value="">全部旅團／區</option>{troops.map(t => <option key={t} value={t}>{t}</option>)}</select>
      <select aria-label="排序" value={sort} onChange={e => setSort(e.target.value)}><option value="troop">區職位先、按旅號排序</option><option value="expiry">按到期日（由近至遠）</option></select>
      {board?.access === 'edit' && <button disabled={busy} onClick={() => void prepare()}>貼入資料後補齊空白欄位</button>}
      <button disabled={busy} onClick={() => void load()}>重新整理</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
    {busy && <p role="status">處理中…</p>}
    {board && <><p>共 {rows.length} 筆{board.access !== 'edit' ? ' · 只供查閱' : ''}</p>
      <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>{['姓名', '旅團／區', '職銜', '委任日期', '委任到期日', '委任書號碼', '狀態', '交收'].map(x => <th key={x} style={{ textAlign: 'left', padding: 12 }}>{x}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.id || r.number} style={{ borderTop: '1px solid #ddd' }}>
          <td style={{ padding: 12 }}>{r.name}</td>
          <td style={{ padding: 12 }}>{r.troop}</td>
          <td style={{ padding: 12 }}>{r.position}</td>
          <td style={{ padding: 12 }}>{r.appointmentDate || '未提供'}</td>
          <td style={{ padding: 12, color: r.expired ? '#b42318' : undefined }}>{r.expiryDate || '待核對'}</td>
          <td style={{ padding: 12 }}>{r.number}</td>
          <td style={{ padding: 12 }}>{r.status === 'completed' ? labels.completed : r.expired ? '已過期' : r.needsReview ? '待核對' : labels[r.status] || r.status}</td>
          <td style={{ padding: 12 }}>{r.status === 'completed' ? <>{r.recipient}<br /><small>{r.completedAt}（香港時間）<br />經手：{r.completedBy}</small></> : r.expired || r.needsReview ? '請核對資料／過期不再交收' : board.access === 'edit' ? <>
            <input aria-label={`${r.name}的領取人`} maxLength={100} placeholder="領取人／代領人姓名" value={recipients[r.id] || ''} onChange={e => setRecipients({ ...recipients, [r.id]: e.target.value })} disabled={busy} />
            <label style={{ display: 'block', marginTop: 8 }}><input type="checkbox" checked={false} disabled={busy || !(recipients[r.id] || '').trim()} onChange={() => void complete(r)} />確認已{r.status === 'presentation' ? '頒發／交收' : '領取'}</label>
          </> : '等待交收'}</td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <p>暫無符合條件的紀錄。</p>}
      <details style={{ marginTop: 32 }}><summary>電郵處理紀錄（最近 30 筆；error 需要跟進）</summary>
        <p>收到電郵不代表一定成功入冊；請查看以下結果。缺少 Word 或格式不符的附件不會自動發布。</p>
        {board.mail.map((m, i) => <p key={`${m.key}-${i}`} style={{ color: m.status === 'error' ? '#b42318' : undefined }}>{m.at} · {m.status} · {m.attachment} · {m.detail}</p>)}
        {!board.mail.length && <p>暫無處理紀錄；請確認已部署 GS、授權及安裝收信觸發器。</p>}
      </details>
    </>}
  </main>;
}
