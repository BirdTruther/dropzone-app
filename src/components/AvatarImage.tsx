'use client';
import { useState } from 'react';

export default function AvatarImage({ src, name, size = 32 }: { src?: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState('');
  const style = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (src && src !== failed && /^(https?:\/\/|\/api\/user\/avatar\?)/i.test(src)) {
    return <img src={src} alt="" referrerPolicy="no-referrer" style={{ ...style, objectFit: 'cover' }} onError={() => setFailed(src)}/>;
  }
  return <span aria-hidden="true" style={{ ...style, display: 'grid', placeItems: 'center', color: 'white', background: 'var(--color-primary)', fontSize: size * 0.4, fontWeight: 650 }}>
    {name?.[0]?.toUpperCase() || '?'}
  </span>;
}
