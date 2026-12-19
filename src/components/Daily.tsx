'use client';
import { useEffect, useState } from 'react';

export default function Daily() {
  const [days, setDays] = useState<Array<{ day: string; signup?: number; group?: number; invite?: number; archive?: number; donate?: number }>>();
  useEffect(() => {
    fetch('/api/admin/daily').then(r => r.json()).then(setDays).catch(() => setDays([]));
  }, []);
  return <section className="card" style={{marginBottom:16}}>
    <h2>Daily activity · UTC</h2>
    <p>Last 30 days · Counting starts with v1.02</p>
    <div style={{overflow:'auto',maxHeight:320}}>
      {!days ? 'Loading totals…' : !days.length ? 'Unable to load totals.' :
        <table style={{width:'100%',borderSpacing:'12px 6px',textAlign:'right',whiteSpace:'nowrap'}}>
          <thead style={{position:'sticky',top:0,background:'var(--color-surface)'}}><tr>
            {['Day','Signups','Groups created','Invite joins','Clips archived','Donate clicks'].map(label => <th key={label}>{label}</th>)}
          </tr></thead>
          <tbody>{days.map(d => <tr key={d.day}>
            <td>{d.day}</td><td>{d.signup ?? 0}</td><td>{d.group ?? 0}</td><td>{d.invite ?? 0}</td><td>{d.archive ?? 0}</td><td>{d.donate ?? 0}</td>
          </tr>)}</tbody>
        </table>}
    </div>
  </section>;
}
