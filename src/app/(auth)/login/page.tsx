'use client';
import { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const target = searchParams.get('callbackUrl');
  const callbackUrl = target?.startsWith('/') && !target.startsWith('//') && !target.includes('\\') ? target : '/groups';

  const [mode, setMode] = useState<'login' | 'register'>(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    let created = false;
    try {
      if (mode === 'register') {
        const res = await fetch('/api/auth/register', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: form.name, email: form.email, password: form.password }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? 'Registration could not be confirmed. Try signing in before registering again.');
          return;
        }
        created = true;
        setMode('login');
      }
      const result = await signIn('credentials', {
        email: form.email, password: form.password, redirect: false,
      });
      if (!result?.ok || result.error) {
        setError(created ? 'Account created. Please sign in to continue.' : 'Sign-in failed. Check your details and try again.');
        return;
      }
      router.push(callbackUrl);
    } catch {
      setError(created ? 'Account created. Please sign in to continue.' : 'Could not reach Dropzone. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="entry-page">
      <div className="card entry-panel">
        <h1>{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
          {mode === 'login' ? 'Share links, clips and photos with your group.' : 'Join your group or start a new one.'}
        </p>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {mode === 'register' && (
            <input aria-label="Display name" autoComplete="name" placeholder="Your name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          )}
          <input type="email" aria-label="Email" autoComplete="email" placeholder="Email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
          <input type="password" aria-label="Password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : undefined} placeholder={mode === 'register' ? 'Password (8+ characters)' : 'Password'} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
          {error && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem' }}>{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '0.5rem', justifyContent: 'center' }}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <p style={{ marginTop: '0.75rem', fontSize: '0.82rem', textAlign: 'center' }}>
            <Link href="/forgot-password" style={{ color: 'var(--color-text-muted)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Forgot your password?
            </Link>
          </p>
        )}

        <p style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button onClick={() => setMode(m => m === 'login' ? 'register' : 'login')} style={{ color: 'var(--color-accent)', fontWeight: 500 }}>
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
