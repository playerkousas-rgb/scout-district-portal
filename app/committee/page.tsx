'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, type WarrantBoard, type WarrantRecord } from '@/lib/api';
import { useRequireCard } from '@/lib/cardAccess';
import BackLink from '@/components/BackLink';
const labels = { collection: '待領取', presentation: '待頒發', completed: '已完成' };
export default function CommitteePage() {
  const session = useRequireCard('committee');
  const [board, setBoard] = useState<WarrantBoard | null>(null);
  const [q, setQ] = useState('');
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
  const rows = (board?.items || []).filter(r =>
    (status === 'pending' ? r.status !== 'completed' : r.status === status) &&
    `${r.name} ${r.troop} ${r.position} ${r.number}`.toLowerCase().includes(q.toLowerCase().trim()));
  return <main style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
    <BackLink />
    <h1>🗂 委任書登記及交收</h1>
    <p>電郵 Word 附件自動登記。續任待領取；新委任待頒發。只記錄已收到的委任書，不代表申請審批進度。</p>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}>
      <input aria-label="搜尋姓名、旅團或號碼" placeholder="搜尋姓名、旅團、職位或號碼" value={q} onChange={e => setQ(e.target.value)} />
      <select aria-label="交收狀態" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="pending">全部待辦</option><option value="collection">待領取</option>
        <option value="presentation">待頒發</option><option value="completed">已完成紀錄</option>
      </select>
      <button disabled={busy} onClick={() => void load()}>重新整理</button>
    </div>
    {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
    {busy && <p role="status">處理中…</p>}
    {board && <><p>共 {rows.length} 筆{board.access !== 'edit' ? ' · 只供查閱' : ''}</p>
      <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>{['姓名／旅團', '職銜', '委任日期／號碼', '狀態', '交收'].map(x => <th key={x} style={{ textAlign: 'left', padding: 12 }}>{x}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} style={{ borderTop: '1px solid #ddd' }}>
          <td style={{ padding: 12 }}>{r.name}<br /><small>{r.troop}</small></td>
          <td style={{ padding: 12 }}>{r.position}</td>
          <td style={{ padding: 12 }}>{r.appointmentDate}<br /><small>{r.number}</small></td>
          <td style={{ padding: 12 }}>{labels[r.status] || r.status}</td>
          <td style={{ padding: 12 }}>{r.status === 'completed' ? <>{r.recipient}<br /><small>{r.completedAt}（香港時間）<br />經手：{r.completedBy}</small></> : board.access === 'edit' ? <>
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
