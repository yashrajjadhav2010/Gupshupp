import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { getPublicInviteByCode } from './inviteRoutes.ts';
import { getWatchPartyShareMeta } from './watchParty.ts';

export interface PublicProfileSnapshot {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  bio: string;
  vibe: string;
  interests: string[];
  links: string[];
  badges: string[];
  is_verified: boolean;
  is_private: boolean;
  followersCount: number;
  sparksCount: number;
  equippedFrame?: string;
}

const VALID_HANDLE_RE = /^[a-z0-9_.-]{2,40}$/i;

const PREVIEW_PUBLIC_PROFILES: PublicProfileSnapshot[] = [
  {
    id: 'preview_me',
    handle: 'arjun_vibes',
    display_name: 'Arjun Mehta',
    avatar_url: 'https://api.dicebear.com/7.x/shapes/svg?seed=arjun_vibes',
    bio: 'Late-night playlists, rooftop sunsets & building cool things ✨',
    vibe: '🎧 Music Mode',
    interests: ['🎵 Music', '💻 Technology', '📸 Photography', '🚀 Startups'],
    links: ['tashaan.social/arjun'],
    badges: ['Early Adopter', 'Founder Vibes', 'Official Channel'],
    is_verified: true,
    is_private: false,
    followersCount: 1420,
    sparksCount: 18,
  },
  {
    id: 'u_zara',
    handle: 'zara_k',
    display_name: 'Zara Kapoor',
    avatar_url: 'https://api.dicebear.com/7.x/shapes/svg?seed=zara_k',
    bio: 'Film photography, matcha & indie concerts 🎞️🍵',
    vibe: '🌙 Night Owl',
    interests: ['📸 Photography', '🎵 Music', '🎨 Art'],
    links: [],
    badges: ['Creator'],
    is_verified: true,
    is_private: false,
    followersCount: 890,
    sparksCount: 12,
  },
  {
    id: 'u_kabir',
    handle: 'kabir_dev',
    display_name: 'Kabir Sharma',
    avatar_url: 'https://api.dicebear.com/7.x/shapes/svg?seed=kabir_dev',
    bio: 'Shipping side projects & undefeated in Connect 4 🎮',
    vibe: '🚀 Building',
    interests: ['💻 Technology', '🎮 Gaming', '🚀 Startups'],
    links: [],
    badges: ['Builder'],
    is_verified: false,
    is_private: false,
    followersCount: 540,
    sparksCount: 9,
  },
  {
    id: 'u_mira',
    handle: 'mira_art',
    display_name: 'Mira Nair',
    avatar_url: 'https://api.dicebear.com/7.x/shapes/svg?seed=mira_art',
    bio: 'Digital illustrations, vinyl records & coastal walks 🌊',
    vibe: '🧊 Chilling',
    interests: ['🎨 Art', '🎵 Music', '✈️ Travel'],
    links: [],
    badges: [],
    is_verified: true,
    is_private: false,
    followersCount: 615,
    sparksCount: 11,
  },
];

function getSupabaseConfig(): { url: string; apiKey: string; authBearer: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || (!anonKey && !serviceKey)) return null;
  return {
    url,
    apiKey: serviceKey || anonKey,
    authBearer: serviceKey || anonKey,
  };
}

export function normalizeHandleParam(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/^@+/, '').toLowerCase();
  return VALID_HANDLE_RE.test(cleaned) ? cleaned : '';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function resolveBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const proto =
    (typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : '') ||
    req.protocol ||
    'https';
  const host =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '') || req.get('host');

  return host ? `${proto}://${host}` : '';
}

export async function lookupPublicProfileByHandle(
  handleRaw: string
): Promise<PublicProfileSnapshot | null> {
  const handle = normalizeHandleParam(handleRaw);
  if (!handle) return null;

  const cfg = getSupabaseConfig();
  if (cfg) {
    try {
      const selectCols =
        'id,handle,display_name,avatar_url,bio,vibe,interests,links,badges,is_verified,is_private,vault_settings';
      const userRes = await fetch(
        `${cfg.url}/rest/v1/users?handle=ilike.${encodeURIComponent(handle)}&select=${selectCols}&limit=1`,
        {
          headers: {
            apikey: cfg.apiKey,
            Authorization: `Bearer ${cfg.authBearer}`,
          },
          signal: AbortSignal.timeout(4000),
        }
      );

      if (userRes.ok) {
        const rows = (await userRes.json()) as Record<string, unknown>[];
        const row = rows?.[0];
        if (row && typeof row.id === 'string') {
          const userId = row.id;
          let followersCount = 0;
          let sparksCount = 0;

          try {
            const [followersRes, sparksRes] = await Promise.all([
              fetch(
                `${cfg.url}/rest/v1/follows?following_id=eq.${encodeURIComponent(userId)}&select=id`,
                {
                  headers: {
                    apikey: cfg.apiKey,
                    Authorization: `Bearer ${cfg.authBearer}`,
                    Prefer: 'count=exact',
                    Range: '0-0',
                  },
                  signal: AbortSignal.timeout(3000),
                }
              ),
              fetch(
                `${cfg.url}/rest/v1/sparks?author_id=eq.${encodeURIComponent(userId)}&select=id`,
                {
                  headers: {
                    apikey: cfg.apiKey,
                    Authorization: `Bearer ${cfg.authBearer}`,
                    Prefer: 'count=exact',
                    Range: '0-0',
                  },
                  signal: AbortSignal.timeout(3000),
                }
              ),
            ]);
            const fRange = followersRes.headers.get('content-range') || '';
            const fTotal = Number(fRange.split('/')[1]);
            if (Number.isFinite(fTotal)) followersCount = fTotal;

            const sRange = sparksRes.headers.get('content-range') || '';
            const sTotal = Number(sRange.split('/')[1]);
            if (Number.isFinite(sTotal)) sparksCount = sTotal;
          } catch {
            // Optional public stats
          }

          return {
            id: userId,
            handle: typeof row.handle === 'string' ? row.handle : handle,
            display_name:
              typeof row.display_name === 'string' && row.display_name.trim()
                ? row.display_name.trim()
                : handle,
            avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : '',
            bio: typeof row.bio === 'string' ? row.bio : '',
            vibe: typeof row.vibe === 'string' ? row.vibe : '',
            interests: Array.isArray(row.interests)
              ? row.interests.filter((x): x is string => typeof x === 'string')
              : [],
            links: Array.isArray(row.links)
              ? row.links.filter((x): x is string => typeof x === 'string')
              : [],
            badges: Array.isArray(row.badges)
              ? row.badges.filter((x): x is string => typeof x === 'string')
              : [],
            is_verified: Boolean(row.is_verified),
            is_private: Boolean(row.is_private),
            followersCount,
            sparksCount,
            equippedFrame:
              row.vault_settings &&
              typeof row.vault_settings === 'object' &&
              (row.vault_settings as { rewards?: { equippedFrame?: string } }).rewards?.equippedFrame
                ? (row.vault_settings as { rewards?: { equippedFrame?: string } }).rewards
                    ?.equippedFrame
                : 'none',
          };
        }
      }
    } catch {
      // Fall back to preview profiles below
    }
  }

  return PREVIEW_PUBLIC_PROFILES.find((u) => u.handle.toLowerCase() === handle) || null;
}

export async function listPublicProfileHandles(): Promise<string[]> {
  const cfg = getSupabaseConfig();
  if (cfg) {
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/users?onboarding_completed=eq.true&select=handle&limit=100`,
        {
          headers: {
            apikey: cfg.apiKey,
            Authorization: `Bearer ${cfg.authBearer}`,
          },
          signal: AbortSignal.timeout(3500),
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as { handle?: string }[];
        const handles = rows
          .map((r) => normalizeHandleParam(r.handle))
          .filter(Boolean);
        if (handles.length > 0) return handles;
      }
    } catch {
      // Fallback below
    }
  }
  return PREVIEW_PUBLIC_PROFILES.map((u) => u.handle);
}

function injectShareMetaIntoHtml(
  html: string,
  meta: {
    title: string;
    description: string;
    canonicalUrl: string;
    imageUrl: string;
    jsonLd: Record<string, unknown>;
  }
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const safeImage = escapeHtml(meta.imageUrl);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="description"[\s\S]*?content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${safeImage}" />`
    )
    .replace(
      /<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image:secure_url" content="${safeImage}" />`
    )
    .replace(
      /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image:alt" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"[\s\S]*?content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImage}" />`
    )
    .replace(
      /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image:alt" content="${safeTitle}" />`
    );

  const extraHead: string[] = [];

  if (/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i.test(out)) {
    out = out.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeUrl}" />`
    );
  } else {
    extraHead.push(`<link rel="canonical" href="${safeUrl}" />`);
  }

  if (/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i.test(out)) {
    out = out.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeUrl}" />`
    );
  } else {
    extraHead.push(`<meta property="og:url" content="${safeUrl}" />`);
  }

  if (/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i.test(out)) {
    out = out.replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:url" content="${safeUrl}" />`
    );
  } else {
    extraHead.push(`<meta name="twitter:url" content="${safeUrl}" />`);
  }

  if (/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i.test(out)) {
    out = out.replace(
      /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>`
    );
  } else {
    extraHead.push(`<script type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>`);
  }

  return extraHead.length > 0
    ? out.replace('</head>', `    ${extraHead.join('\n    ')}\n  </head>`)
    : out;
}

export function attachPublicShareRoutes(app: Express): void {
  app.get('/api/public/profile/:handle', async (req: Request, res: Response) => {
    const handle = normalizeHandleParam(req.params.handle);
    if (!handle) {
      res.status(400).json({ error: 'Valid username handle is required.' });
      return;
    }

    const profile = await lookupPublicProfileByHandle(handle);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found on Tashaan.' });
      return;
    }

    res.json({ profile });
  });
}

export function createPublicShareHtmlMiddleware(options: {
  isProduction: boolean;
  distDir: string;
  rootDir: string;
  transformDevHtml?: (url: string, html: string) => Promise<string>;
}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method !== 'GET') {
      next();
      return;
    }

    const reqPath = req.path || '/';
    if (
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/socket.io') ||
      reqPath.startsWith('/assets/') ||
      reqPath.startsWith('/src/') ||
      reqPath.includes('.')
    ) {
      next();
      return;
    }

    const referralMatch = /^\/invite\/@?([a-z0-9_.-]{2,40})\/?$/i.exec(reqPath);
    const watchMatch = /^\/watch\/([a-z0-9]{4,12})\/?$/i.exec(reqPath);
    const joinMatch = /^\/join\/([a-z0-9_-]{6,24})\/?$/i.exec(reqPath);
    const handleMatch = /^\/(?:@|u\/)([a-z0-9_.-]{2,40})\/?$/i.exec(reqPath);
    const queryRef =
      typeof req.query.ref === 'string'
        ? req.query.ref.trim()
        : typeof req.query.invite === 'string'
        ? req.query.invite.trim()
        : '';
    const queryWatch = typeof req.query.watch === 'string' ? req.query.watch.trim() : '';
    const queryJoin = typeof req.query.join === 'string' ? req.query.join.trim() : '';
    const queryHandle = typeof req.query.u === 'string' ? req.query.u.trim() : '';

    const referralRaw = referralMatch?.[1] || queryRef;
    const watchCode = watchMatch?.[1] || queryWatch;
    const inviteCode = joinMatch?.[1] || queryJoin;
    const handleRaw = handleMatch?.[1] || queryHandle;

    if (!referralRaw && !watchCode && !inviteCode && !handleRaw) {
      next();
      return;
    }

    try {
      const baseUrl = resolveBaseUrl(req);
      const defaultOgImg = baseUrl ? `${baseUrl}/og-share.png` : '/og-share.png';
      let meta:
        | {
            title: string;
            description: string;
            canonicalUrl: string;
            imageUrl: string;
            jsonLd: Record<string, unknown>;
          }
        | null = null;

      if (referralRaw) {
        const cleanRef = normalizeHandleParam(decodeURIComponent(referralRaw));
        if (!cleanRef) {
          next();
          return;
        }
        const profile = await lookupPublicProfileByHandle(cleanRef);
        const canonicalUrl = baseUrl
          ? `${baseUrl}/invite/${encodeURIComponent(profile?.handle || cleanRef)}`
          : `/invite/${encodeURIComponent(profile?.handle || cleanRef)}`;
        const title = profile
          ? `${profile.display_name} invited you to Tashaan — Unlock a Bonus Profile Ring`
          : `Join @${cleanRef} on Tashaan — Unlock a Bonus Profile Ring`;
        const description = profile
          ? `Sign in with @${profile.handle}'s invite link so you both unlock the Starlight Invite Profile Ring, +150 XP, and 1 Streak Shield.`
          : `Join Tashaan with @${cleanRef}'s invite link so you both unlock a bonus Profile Ring, +150 XP, and 1 Streak Shield.`;
        const imageUrl =
          profile?.avatar_url && profile.avatar_url.startsWith('http')
            ? profile.avatar_url
            : defaultOgImg;
        meta = {
          title,
          description,
          canonicalUrl,
          imageUrl,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: title,
            url: canonicalUrl,
            description,
            image: imageUrl,
          },
        };
      } else if (watchCode) {
        const cleanCode = watchCode.trim().toUpperCase();
        const wpMeta = getWatchPartyShareMeta(cleanCode);
        const canonicalUrl = baseUrl
          ? `${baseUrl}/watch/${encodeURIComponent(cleanCode)}`
          : `/watch/${encodeURIComponent(cleanCode)}`;

        if (wpMeta) {
          const title = wpMeta.isPublic
            ? `${wpMeta.name} — Tashaan Watch Party`
            : 'Private Watch Party — Tashaan';
          const imageUrl =
            wpMeta.thumbnail && wpMeta.thumbnail.startsWith('http')
              ? wpMeta.thumbnail
              : defaultOgImg;
          meta = {
            title,
            description: wpMeta.description,
            canonicalUrl,
            imageUrl,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'WatchAction',
              name: title,
              url: canonicalUrl,
              description: wpMeta.description,
            },
          };
        } else {
          meta = {
            title: 'Join Watch Party on Tashaan',
            description:
              'Watch YouTube videos together in real-time sync with live chat and animated reactions on Tashaan.',
            canonicalUrl,
            imageUrl: defaultOgImg,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'WebPage',
              name: 'Tashaan Watch Party',
              url: canonicalUrl,
            },
          };
        }
      } else if (inviteCode) {
        const invite = getPublicInviteByCode(inviteCode);
        const canonicalUrl = baseUrl
          ? `${baseUrl}/join/${encodeURIComponent(inviteCode)}`
          : `/join/${encodeURIComponent(inviteCode)}`;

        if (invite) {
          const typeWord = invite.isBroadcast ? 'Channel' : 'Group Chat';
          const title = `Join ${invite.groupName} (${typeWord}) — Tashaan`;
          const description = invite.groupDescription
            ? `${invite.groupDescription.slice(0, 120)} · ${invite.memberCount} members on Tashaan.`
            : `You're invited to join ${invite.groupName} (${invite.memberCount} members) on Tashaan — real-time chat, polls, music jams & more.`;
          const imageUrl =
            invite.groupAvatar && invite.groupAvatar.startsWith('http')
              ? invite.groupAvatar
              : defaultOgImg;

          meta = {
            title,
            description,
            canonicalUrl,
            imageUrl,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: invite.groupName,
              url: canonicalUrl,
              description,
              image: imageUrl,
            },
          };
        } else {
          meta = {
            title: 'Join Group Chat on Tashaan',
            description:
              'Accept your invite to connect in real-time group chats, Music Jams, and Blinks on Tashaan.',
            canonicalUrl,
            imageUrl: defaultOgImg,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'WebPage',
              name: 'Join Group Chat on Tashaan',
              url: canonicalUrl,
            },
          };
        }
      } else if (handleRaw) {
        const cleanHandle = normalizeHandleParam(decodeURIComponent(handleRaw));
        if (!cleanHandle) {
          next();
          return;
        }
        const profile = await lookupPublicProfileByHandle(cleanHandle);
        const canonicalUrl = baseUrl
          ? `${baseUrl}/@${encodeURIComponent(profile?.handle || cleanHandle)}`
          : `/@${encodeURIComponent(profile?.handle || cleanHandle)}`;

        if (profile) {
          const title = `${profile.display_name} (@${profile.handle}) — Tashaan`;
          const description = profile.bio
            ? `${profile.bio.slice(0, 130)} · Connect with @${profile.handle} on Tashaan.`
            : `Chat with ${profile.display_name} (@${profile.handle}), view their 24h Blinks, Sparks, and Music Jams on Tashaan.`;
          const imageUrl =
            profile.avatar_url && profile.avatar_url.startsWith('http')
              ? profile.avatar_url
              : defaultOgImg;

          meta = {
            title,
            description,
            canonicalUrl,
            imageUrl,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'Person',
              name: profile.display_name,
              alternateName: `@${profile.handle}`,
              url: canonicalUrl,
              description,
              image: imageUrl,
            },
          };
        } else {
          meta = {
            title: `@${cleanHandle} — Tashaan Profile`,
            description: `Connect and message @${cleanHandle} in real time on Tashaan.`,
            canonicalUrl,
            imageUrl: defaultOgImg,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'ProfilePage',
              url: canonicalUrl,
            },
          };
        }
      }

      if (!meta) {
        next();
        return;
      }

      const templatePath = options.isProduction
        ? path.join(options.distDir, 'index.html')
        : path.join(options.rootDir, 'index.html');

      if (!fs.existsSync(templatePath)) {
        next();
        return;
      }

      let html = fs.readFileSync(templatePath, 'utf8');
      html = injectShareMetaIntoHtml(html, meta);

      if (!options.isProduction && options.transformDevHtml) {
        html = await options.transformDevHtml(req.originalUrl, html);
      }

      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    } catch {
      next();
    }
  };
}
