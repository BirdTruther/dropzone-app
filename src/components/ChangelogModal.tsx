'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { usePathname } from 'next/navigation';

interface Release { version: string; date: string; items: string[] }

const Notes = createContext({ open: () => {}, unread: false });

// Older tabs can still show an earlier release. Keep their reads independent.
const seenKey = (version: string) => 'seen_changelog:' + version;
const seenThisPage = new Set<string>();

function hasSeen(version: string) {
  if (seenThisPage.has(version)) return true;
  try {
    if (localStorage.getItem(seenKey(version)) || localStorage.getItem('seen_changelog') === version) return true;
  } catch { /* Try tab storage below. */ }
  try { return !!sessionStorage.getItem(seenKey(version)); }
  catch { return true; } // Don't show a recurring badge if storage is blocked.
}

export function ReleaseNotes({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [releases, setReleases] = useState<Release[]>();
  const opened = useRef(false);
  const [seen, setSeen] = useState<string>();
  const latest = releases?.[0]?.version;
  const [attempt, setAttempt] = useState(0);

  function markSeen(version: string) {
    seenThisPage.add(version);
    setSeen(version);
    try { localStorage.setItem(seenKey(version), '1'); }
    catch {
      try { sessionStorage.setItem(seenKey(version), '1'); } catch { /* In-memory only */ }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/changelog', { signal: controller.signal, cache: 'no-store' })
      .then(r => r.json())
      .then((data: Release[]) => {
        if (controller.signal.aborted) return;
        setReleases(data);
        const version = data[0]?.version;
        if (!version) return;
        if (opened.current) markSeen(version);
        else if (hasSeen(version)) setSeen(version);
      }).catch(() => { if (!controller.signal.aborted) setReleases([]); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    function sync() {
      if (latest && hasSeen(latest)) setSeen(latest);
    }
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('focus', sync);
    };
  }, [latest, path]);

  function open() {
    const panel = dialog.current;
    if (!panel) return;
    opened.current = true;
    panel.showModal();
    panel.querySelector('.release-list')?.scrollTo(0, 0);
    panel.querySelectorAll('details').forEach((section, index) => { section.open = index === 0; });
    if (releases?.length) markSeen(releases[0].version);
  }

  return (
    <Notes.Provider value={{ open, unread: !!latest && seen !== latest }}>
      {children}
      <dialog className="release-dialog" ref={dialog} aria-labelledby="release-title"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <header>
          <Sparkles size={20}/><h2 id="release-title">What&apos;s New</h2>
          <button aria-label="Close updates" onClick={() => dialog.current?.close()}><X size={20}/></button>
        </header>
        <div className="release-list" key={attempt}>
          {!releases && <p>Loading updates…</p>}
          {releases?.length === 0 && <button className="btn btn-ghost" onClick={() => {
            setReleases(undefined);
            setAttempt(n => n + 1);
          }}>Couldn’t load updates. Retry</button>}
          {releases?.map((release, i) => (
            <details key={release.version} open={i === 0}>
              <summary>
                <strong>{release.version}</strong>
                {i === 0 && <span>Latest</span>}
                <small>{release.date}</small>
              </summary>
              <ul>{release.items.map((item, j) => <li key={j}>{item}</li>)}</ul>
            </details>
          ))}
        </div>
      </dialog>
    </Notes.Provider>
  );
}

export default function ChangelogButton() {
  const { open, unread } = useContext(Notes);
  return (
    <button className="release-button" onClick={open} aria-label="What’s New" title="What’s New" aria-haspopup="dialog">
      <Sparkles size={16}/><span>What&apos;s New</span>{unread && <i aria-label="New update"/>}
    </button>
  );
}
