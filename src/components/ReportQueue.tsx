'use client';
import { useEffect, useState } from 'react';

interface Report {
  id: string; createdAt: string; group: { name: string; description?: string };
  reporter: { name: string }; reason: string;
  post?: { author: { name: string }; note?: string; url?: string; uploadUrl?: string };
}

export default function ReportQueue() {
  const [rows, setRows] = useState<Report[]>();
  const [error, setError] = useState(false);
  async function refresh() {
    try {
      const res = await fetch('/api/reports', { cache:'no-store' });
      if (!res.ok) throw new Error();
      setRows(await res.json());
      setError(false);
    } catch { setError(true); }
  }
  useEffect(() => { void refresh(); }, []);
  async function act(row: Report, action: 'remove' | 'resolve') {
    if (action === 'remove' && !confirm(row.post ? 'Permanently delete this post?' : 'Permanently delete ' + row.group.name + ' and all its posts?')) return;
    const res = await fetch('/api/reports', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:row.id, action}) });
    if (!res.ok) alert('Unable to update the report. Refresh and try again.');
    await refresh();
  }
  if (error) return <button onClick={refresh}>Could not load reports. Retry</button>;
  if (!rows) return <p>Loading reports…</p>;
  return <section style={{display:'grid',gap:14,overflowWrap:'anywhere'}}>
    {!rows.length && <p>No open reports.</p>}
    {rows.map(r => <article className="card" key={r.id}>
      <strong>{r.group.name} · {r.post ? 'Post by ' + r.post.author.name : 'Group'}</strong>
      <p>{r.post ? r.post.note : r.group.description}</p>
      {r.post?.url && <p>{r.post.url}</p>}
      {r.post?.uploadUrl && <a href={r.post.uploadUrl} target="_blank" rel="noreferrer">View upload</a>}
      <p style={{marginBlock:12}}>Reported by {r.reporter.name} · {new Date(r.createdAt).toLocaleString()}<br/>{r.reason}</p>
      <button className="btn btn-ghost" onClick={() => act(r, 'resolve')}>Resolve</button>
      <button className="btn" style={{color:'var(--color-danger)'}} onClick={() => act(r, 'remove')}>Delete {r.post ? 'post' : 'group'}</button>
    </article>)}
  </section>;
}
