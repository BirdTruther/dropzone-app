import { useEffect, useState } from 'react';

export function groupsChanged() {
  try { localStorage.setItem('dropzone:groups-changed', String(Date.now())); }
  catch { /* The focus refresh also works without storage. */ }
}

export function useGroupRevision() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision(v => v + 1);
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'dropzone:groups-changed') refresh();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return revision;
}

// Only reads are safe to replay when the proxy loses the upstream response.
export async function readGroupData(path: string, options?: Pick<RequestInit, 'signal'>) {
  const response = await fetch(path, options);
  if (![502, 503, 504].includes(response.status)) return response;
  await new Promise(resolve => setTimeout(resolve, 500));
  return fetch(path, options);
}
