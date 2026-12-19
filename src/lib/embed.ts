export type EmbedType = 'medal-video' | 'streamable-video' | 'youtube' | 'tiktok-video' | 'spotify' | 'twitter' | 'twitch' | 'facebook-video' | 'pov-video' | 'none';

export interface EmbedInfo {
  type: EmbedType;
  embedUrl?: string;
  originalUrl?: string;
}

export function getEmbed(url: string, hostname?: string): EmbedInfo {
  try {
    const u = new URL(url);
    const host = u.hostname.replace('www.', '');

    if (host === 'medal.tv' && /^\/games\/[^/]+\/clips\/[\w-]+\/?$/.test(u.pathname))
      return { type: 'medal-video', originalUrl: url };
    if (host === 'streamable.com' && /^\/(?:[es]\/)?\w+\/?$/.test(u.pathname) &&
        !['pricing','login','signup','terms','privacy','upload','videos','features','about'].includes(u.pathname.split('/')[1]))
      return { type: 'streamable-video', originalUrl: url };

    // YouTube
    if (host === 'youtube.com' || host === 'youtu.be') {
      let videoId: string | null = null;
      if (host === 'youtu.be') {
        videoId = u.pathname.slice(1).split('?')[0];
      } else if (u.pathname === '/watch') {
        videoId = u.searchParams.get('v');
      } else if (u.pathname.startsWith('/shorts/')) {
        videoId = u.pathname.replace('/shorts/', '').split('?')[0];
      } else if (u.pathname.startsWith('/embed/')) {
        videoId = u.pathname.replace('/embed/', '').split('?')[0];
      }
      if (videoId) {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
        };
      }
    }

    // TikTok — signal for server-side yt-dlp download + transcode, no iframe.
    // The old oEmbed + tiktok.com/embed iframe was rate-limited by TikTok
    // (429 in the feed), so TikTok is archived like Facebook/POV instead.
    if (
      host === 'tiktok.com' ||
      host === 'vm.tiktok.com' ||
      host === 'vt.tiktok.com' ||
      host === 'm.tiktok.com'
    ) {
      return { type: 'tiktok-video', originalUrl: url };
    }

    // Spotify
    if (host === 'open.spotify.com') {
      return {
        type: 'spotify',
        embedUrl: `https://open.spotify.com/embed${u.pathname}?utm_source=generator`,
      };
    }

    // Twitter / X
    if (host === 'twitter.com' || host === 'x.com') {
      if (u.pathname.match(/\/status\/\d+/)) {
        return { type: 'twitter', embedUrl: url };
      }
    }

    // Twitch
    // hostname param > window.location.hostname > env var > 'localhost'
    // Passing 'localhost' causes Twitch to block the embed with CSP errors,
    // so always supply the real public hostname via the optional param or env var.
    if (host === 'twitch.tv' || host === 'clips.twitch.tv') {
      const parent =
        hostname ??
        (typeof window !== 'undefined' ? window.location.hostname : null) ??
        process.env.NEXT_PUBLIC_SITE_HOSTNAME ??
        'localhost';

      const clipMatch =
        u.pathname.match(/\/clip\/(\w[\w-]+)/) ||
        (host === 'clips.twitch.tv' ? [null, u.pathname.slice(1)] : null);
      if (clipMatch) {
        return {
          type: 'twitch',
          embedUrl: `https://clips.twitch.tv/embed?clip=${clipMatch[1]}&parent=${parent}&autoplay=false`,
        };
      }
      const channelMatch = u.pathname.match(/^\/(\w+)$/);
      if (channelMatch) {
        return {
          type: 'twitch',
          embedUrl: `https://player.twitch.tv/?channel=${channelMatch[1]}&parent=${parent}&autoplay=false`,
        };
      }
    }

    // POV — signal for server-side download + transcode, no iframe.
    // /c/<id> share pages and /v/<id>.mp4 direct files both map to the
    // same archived clip (see src/lib/pov.ts).
    if (host === 'povshare.cc') {
      if (u.pathname.startsWith('/c/') || u.pathname.startsWith('/v/')) {
        return { type: 'pov-video', originalUrl: url };
      }
    }

    // Facebook — signal for server-side yt-dlp download, no iframe.
    // Covers: /videos/, /video/, /reel/, /share/r/, /share/v/, any /share/ path,
    // fb.watch short links, and legacy ?v= video params.
    if (host === 'facebook.com' || host === 'fb.watch' || host === 'm.facebook.com') {
      const isVideo =
        u.searchParams.has('v') ||
        u.pathname.includes('/videos/') ||
        u.pathname.includes('/video/') ||
        u.pathname.includes('/reel/') ||
        u.pathname.startsWith('/share/') ||
        host === 'fb.watch';
      if (isVideo) {
        return { type: 'facebook-video', originalUrl: url };
      }
    }

    return { type: 'none' };
  } catch {
    return { type: 'none' };
  }
}

export const embedLabels: Record<EmbedType, string> = {
  'medal-video': 'Medal', 'streamable-video': 'Streamable',
  'facebook-video': 'Facebook', 'tiktok-video': 'TikTok', 'pov-video': 'POV',
  youtube: 'YouTube', twitter: 'X', spotify: 'Spotify', twitch: 'Twitch', none: '',
};

export function archiveSource(url: string) {
  switch (getEmbed(url).type) {
    case 'medal-video': return 'medal';
    case 'streamable-video': return 'streamable';
    case 'facebook-video': return 'fb';
    case 'tiktok-video': return 'tt';
    case 'pov-video': return 'pov';
    default: return null;
  }
}
