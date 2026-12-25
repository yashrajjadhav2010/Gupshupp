import type { Express, Request } from 'express';
import { listActivePublicInviteCodes } from './inviteRoutes.ts';
import { listPublicProfileHandles } from './publicShareRoutes.ts';
import { listPublicWatchPartySummaries } from './watchParty.ts';

const CANONICAL_APP_URL = 'https://tashaan.vercel.app';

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

  if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
    return `${proto}://${host}`;
  }
  return CANONICAL_APP_URL;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function attachSeoRoutes(app: Express): void {
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const sitemapLine = baseUrl ? `Sitemap: ${baseUrl}/sitemap.xml` : 'Sitemap: /sitemap.xml';
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /socket.io/',
        '',
        sitemapLine,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const prefix = baseUrl || '';
    const today = new Date().toISOString().split('T')[0];

    const [handles, invites, publicWatchParties] = await Promise.all([
      listPublicProfileHandles().catch(() => []),
      Promise.resolve(listActivePublicInviteCodes()),
      Promise.resolve(listPublicWatchPartySummaries()),
    ]);

    const urls: string[] = [
      `  <url>
    <loc>${escapeXml(`${prefix}/`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`,
    ];

    for (const handle of handles) {
      urls.push(`  <url>
    <loc>${escapeXml(`${prefix}/@${encodeURIComponent(handle)}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }

    for (const inv of invites) {
      const mod = inv.updatedAt ? inv.updatedAt.split('T')[0] : today;
      urls.push(`  <url>
    <loc>${escapeXml(`${prefix}/join/${encodeURIComponent(inv.code)}`)}</loc>
    <lastmod>${escapeXml(mod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    for (const wp of publicWatchParties) {
      const mod = wp.updatedAt ? wp.updatedAt.split('T')[0] : today;
      urls.push(`  <url>
    <loc>${escapeXml(`${prefix}/watch/${encodeURIComponent(wp.code)}`)}</loc>
    <lastmod>${escapeXml(mod)}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
    res.type('application/xml').send(xml);
  });
}
