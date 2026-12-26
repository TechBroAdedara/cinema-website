'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/api';

interface RefundRow {
  id: string;
  reference: string;
  reason: string;
  status: string;
  amountMinor: number;
  currency: string;
  payment: { booking: { reference: string } };
}

export function AdminRefunds() {
  const [location, setLocation] = useState('');
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    try {
      setRows(await apiRequest<RefundRow[]>(`/admin/locations/${encodeURIComponent(location)}/refunds`));
      setMessage('');
    } catch (error) { setRows([]); setMessage(error instanceof Error ? error.message : 'Unable to load refunds.'); }
    finally { setBusy(false); }
  }
  async function act(id: string, action: 'approve' | 'reject' | 'refresh') {
    setBusy(true);
    try {
      const base = `/admin/locations/${encodeURIComponent(location)}/refunds/${encodeURIComponent(id)}`;
      await apiRequest(`${base}/${action === 'refresh' ? 'refresh' : 'review'}`, {
        method: 'POST', body: action === 'refresh' ? undefined : JSON.stringify({ approve: action === 'approve' }),
      });
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Refund action failed.'); }
    finally { setBusy(false); }
  }
  return <section className="account-panel"><h1>Refund administration</h1>
    <form className="guest-form" onSubmit={(e) => { e.preventDefault(); void load(); }}>
      <label className="hc-field"><span>Location ID</span><input required value={location} onChange={(e) => { setLocation(e.target.value); setRows([]); }} /></label>
      <button className="hc-button hc-button--primary" disabled={busy}>Load refunds</button>
    </form>
    {message && <p role="status">{message}</p>}
    {rows.map((row) => <article className="account-panel" key={row.id}><h2>{row.payment.booking.reference}</h2>
      <p>{row.reason} · {row.status}</p><p>{new Intl.NumberFormat('en-NG', { style: 'currency', currency: row.currency }).format(row.amountMinor / 100)}</p>
      {row.status === 'REQUESTED' && <><button disabled={busy} onClick={() => void act(row.id, 'approve')}>Approve refund</button><button disabled={busy} onClick={() => void act(row.id, 'reject')}>Reject</button></>}
      {row.status === 'APPROVED' && <button disabled={busy} onClick={() => void act(row.id, 'refresh')}>Refresh status</button>}
    </article>)}
  </section>;
}
