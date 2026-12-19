'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function Recovery() {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    function readLink() {
      if (!location.hash) return;
      setDone(false);
      setError('');
      setToken(location.hash.slice(1));
      history.replaceState(history.state, '', location.pathname);
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/recovery', {
        method: token ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(token ? { token, password: data.get('password') } : { email: data.get('email') }),
      });
      if (!res.ok) return setError((await res.json()).error);
      setDone(true);
    } catch { setError('Could not reach Dropzone. Try again.'); }
    finally { setBusy(false); }
  }

  return <div className="entry-page"><div className="card entry-panel">
    <h1>{token ? 'Choose a new password' : 'Reset your password'}</h1>
    {done ? <p role="status">{token ? 'Password changed. Sign in again.' : 'If an account matches, check your inbox for a link. It expires in 30 minutes.'}</p> :
      <form onSubmit={submit} style={{display:'grid',gap:14,margin:'20px 0'}}>
        {token ? <input key="password" aria-label="New password" name="password" type="password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required/> :
          <input aria-label="Email" name="email" type="email" autoComplete="email" placeholder="Email" required/>}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="btn btn-primary">{token ? 'Save password' : 'Email me a reset link'}</button>
        {token && <a href="/forgot-password">Request another link</a>}
      </form>}
    <Link href="/login" style={{color:'var(--color-accent)'}}>Back to sign in</Link>
  </div></div>;
}
