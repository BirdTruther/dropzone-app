'use client';
import { Flag } from 'lucide-react';
import { useState } from 'react';

export default function ReportButton({ groupId, postId }: { groupId: string; postId?: string }) {
  const [sent, setSent] = useState(false);
  const label = sent ? 'Report sent' : postId ? 'Report post' : 'Report group';
  async function submit() {
    const reason = prompt(label + ' to the site admin. What happened? (500 characters max)');
    if (!reason?.trim()) return;
    if (reason.length > 500) return alert('Please keep the reason to 500 characters.');
    const res = await fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId, postId, reason }) }).catch(() => null);
    if (!res?.ok) return alert(res?.status === 429 ? 'Please wait 15 minutes before reporting again.' : 'Could not submit your report.');
    setSent(true);
    alert('Report sent to the site admin.');
  }
  return <button title={label} aria-label={label} disabled={sent} onClick={submit}><Flag fill={sent ? 'currentColor' : 'none'}/></button>;
}
