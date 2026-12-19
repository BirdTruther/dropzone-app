'use client';
import { useEffect, useRef, useState } from 'react';
import { getEmbed } from '@/lib/embed';

export interface LinkPreview {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

interface Props {
  postId: string;
  url: string;
  preview?: LinkPreview;
}

/** Returns true once the element is within rootMargin of the viewport. Sticky: once true it stays true. */
function useInView(ref: React.RefObject<HTMLElement | null>, rootMargin = '200px'): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (inView) return;
    if (!('IntersectionObserver' in window)) { setInView(true); return; }
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setInView(true); obs.disconnect(); } },
      { rootMargin }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ref, inView, rootMargin]);
  return inView;
}


function LinkPreviewFallback({ url, sourceLabel, preview, errorMsg, onRetry }: {
  url: string; sourceLabel: string; preview?: LinkPreview; errorMsg: string | null; onRetry: () => void;
}) {
  const hasPreview = !!(preview && (preview.title || preview.description || preview.image));
  if (!hasPreview) {
    return (
      <div style={{ marginBottom: '0.5rem' }}>
        <a href={url} target="_blank" rel="noopener noreferrer"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', borderRadius: 8, border: '1px solid var(--color-border)', background: 'var(--color-surface-2)', fontSize: '0.875rem', color: 'var(--color-text)', textDecoration: 'none' }}>
          <span style={{ fontSize: '1.3rem' }}>📹</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>View on {sourceLabel} ↗</div>
            {errorMsg && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 2 }}>{errorMsg}</div>}
          </div>
        </a>
        <button onClick={onRetry}
          style={{ marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--color-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          ↻ Retry download
        </button>
      </div>
    );
  }
  return (
    <div style={{ marginBottom: '0.5rem' }}>
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'var(--color-text)' }}>
        <div style={{ border: '1px solid var(--color-border)', borderRadius: 8, overflow: 'hidden', background: 'var(--color-surface-2)' }}>
          {preview!.image && (
            <div style={{ position: 'relative', width: '100%', height: 180 }}>
              <img src={preview!.image} alt={preview!.title ?? ''} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
          )}
          <div style={{ padding: '0.7rem 0.9rem' }}>
            {preview!.siteName && <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginBottom: '0.2rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{preview!.siteName}</p>}
            {preview!.title && <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.25rem' }}>{preview!.title}</p>}
            {preview!.description && <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{preview!.description}</p>}
            <p style={{ fontSize: '0.75rem', color: 'var(--color-accent)', marginTop: '0.35rem' }}>{url.slice(0, 60)}{url.length > 60 ? '...' : ''}</p>
          </div>
        </div>
      </a>
      <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.4rem' }}>
        Couldn&apos;t archive this one — watch on {sourceLabel} ↗{errorMsg ? ` (${errorMsg})` : ''}
      </p>
      <button onClick={onRetry}
        style={{ marginTop: '0.2rem', fontSize: '0.75rem', color: 'var(--color-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
        ↻ Retry download
      </button>
    </div>
  );
}

// The video element verifies the real stream. A successful HEAD response alone
// cannot establish that the browser can decode the file.
function ArchivedVideoEmbed({ postId, url, apiPath, sourceLabel, preview }: { postId: string; url: string; apiPath: string; sourceLabel: string; preview?: LinkPreview }) {
  const container = useRef<HTMLDivElement>(null);
  const near = useInView(container, '1200px');
  const [attempt, setAttempt] = useState(0);
  const [video, setVideo] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!near || video || error) return;
    let stopped = false;
    let busy = false;
    let needsStart = attempt > 0;
    let polls = 0;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;

    async function check() {
      if (stopped || busy || document.hidden) return;
      busy = true;
      const post = needsStart;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 12000);
      try {
        const response = await fetch(post ? apiPath : apiPath + '?postId=' + encodeURIComponent(postId) + '&url=' + encodeURIComponent(url), {
          signal: controller.signal, cache: 'no-store',
          ...(post ? { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, postId, retry: attempt > 0 }) } : {}),
        });
        const data = await response.json();
        if (stopped) return;
        if (response.status >= 500) throw new Error();
        if (data.error) return setError(data.error);
        if (!response.ok) throw new Error();
        if (data.url) return setVideo(data.url);
        needsStart = data.status === 'not_started';
        failures = 0;
      } catch {
        if (stopped) return;
        needsStart = false;
        if (++failures >= 3) return setError('Video service unavailable. Try again shortly.');
      } finally {
        clearTimeout(timeout);
        busy = false;
      }
      if (++polls >= 14) return setError('Still processing. Try again in a moment.');
      timer = setTimeout(check, needsStart && !post ? 0 : Math.min(8000, polls * 1000));
    }

    function resume() {
      clearTimeout(timer);
      if (!document.hidden) void check();
    }
    document.addEventListener('visibilitychange', resume);
    void check();
    return () => {
      stopped = true;
      controller?.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [postId, url, apiPath, attempt, near, video, error]);

  useEffect(() => {
    if (!video || loaded || error) return;
    const timeout = setTimeout(() => setError('Playback timed out.'), 15000);
    return () => clearTimeout(timeout);
  }, [video, loaded, error]);

  if (error) return (
    <LinkPreviewFallback url={url} sourceLabel={sourceLabel} preview={preview} errorMsg={error}
      onRetry={() => { setVideo(''); setError(''); setLoaded(false); setAttempt(n => n + 1); }}/>
  );

  return (
    <div ref={container} className="archive-player">
      {!loaded && <div className="archive-preview">
        {preview?.image && <img src={preview.image} alt="" loading="lazy" onError={e => e.currentTarget.hidden = true}/>}
        <span>{near ? 'Preparing clip…' : sourceLabel}</span>
        <a href={url} target="_blank" rel="noopener noreferrer">Watch on {sourceLabel} ↗</a>
      </div>}
      {video && <video src={video} playsInline controls={loaded} preload="metadata" hidden={!loaded}
        onLoadedMetadata={e => {
          if (e.currentTarget.videoWidth && e.currentTarget.duration > 0) setLoaded(true);
          else setError('Could not read this clip.');
        }}
        onError={() => setError('This browser could not play the clip.')}/>}
    </div>
  );
}

function LazyIframe({
  src, title, height, allow, style,
}: {
  src: string; title: string; height?: number; allow?: string; style?: React.CSSProperties;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);

  const wrapperStyle: React.CSSProperties = height
    ? { height, borderRadius: 8, overflow: 'hidden', marginBottom: '0.5rem' }
    : { position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: 8, marginBottom: '0.5rem' };

  const iframeStyle: React.CSSProperties = height
    ? { width: '100%', height: '100%', border: 'none', borderRadius: 12, ...style }
    : { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none', ...style };

  return (
    <div ref={containerRef} style={wrapperStyle}>
      {inView ? (
        <iframe src={src} style={iframeStyle} allowFullScreen
          allow={allow ?? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'}
          title={title} />
      ) : (
        <div style={{ position: height ? undefined : 'absolute', inset: height ? undefined : 0, width: '100%', height: height ? '100%' : undefined, background: 'var(--color-surface-2)', borderRadius: 8 }} />
      )}
    </div>
  );
}

export default function PostEmbed({ postId, url, preview }: Props) {
  const embed = getEmbed(url);
  const twitterRef = useRef<HTMLDivElement>(null);
  const twitterInView = useInView(twitterRef);
  const twitterRendered = useRef(false);

  useEffect(() => {
    if (embed.type !== 'twitter' || !twitterInView) return;
    if (twitterRendered.current) return;
    twitterRendered.current = true;
    if (!(window as any).twttr) {
      const script = document.createElement('script');
      script.src = 'https://platform.twitter.com/widgets.js';
      script.async = true;
      script.charset = 'utf-8';
      document.body.appendChild(script);
      script.onload = () => (window as any).twttr?.widgets?.load(twitterRef.current!);
    } else {
      (window as any).twttr?.widgets?.load(twitterRef.current);
    }
  }, [embed.type, twitterInView, url]);

  if (embed.type === 'none') return null;
  if (embed.type === 'medal-video') return <ArchivedVideoEmbed postId={postId} key={url} url={url} apiPath="/api/fetch-medal" sourceLabel="Medal" preview={preview} />;
  if (embed.type === 'streamable-video') return <ArchivedVideoEmbed postId={postId} key={url} url={url} apiPath="/api/fetch-streamable" sourceLabel="Streamable" preview={preview} />;
  if (embed.type === 'tiktok-video') return <ArchivedVideoEmbed postId={postId} key={url} url={url} apiPath="/api/fetch-tiktok" sourceLabel="TikTok" preview={preview} />;
  if (embed.type === 'facebook-video') return <ArchivedVideoEmbed postId={postId} key={url} url={url} apiPath="/api/fetch-facebook" sourceLabel="Facebook" preview={preview} />;
  if (embed.type === 'pov-video') return <ArchivedVideoEmbed postId={postId} key={url} url={url} apiPath="/api/fetch-pov" sourceLabel="POV" preview={preview} />;

  if (embed.type === 'twitter') {
    return (
      <div ref={twitterRef} style={{ marginBottom: '0.5rem' }}>
        {twitterInView && (
          <blockquote className="twitter-tweet" data-dnt="true">
            <a href={url}>View Tweet</a>
          </blockquote>
        )}
      </div>
    );
  }

  if (embed.type === 'spotify') {
    const isTrack = embed.embedUrl?.includes('/track/');
    return (
      <LazyIframe src={embed.embedUrl!} title="Spotify player" height={isTrack ? 80 : 380}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
    );
  }

  return <LazyIframe src={embed.embedUrl!} title="Embedded content" />;
}
