import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachCallSignaling } from './server/callSignaling.ts';
import { attachChatOpenRoutes } from './server/chatOpenRoutes.ts';
import { attachInviteRoutes } from './server/inviteRoutes.ts';
import { attachLinkPreviewRoutes } from './server/linkPreviewRoutes.ts';
import { attachMusicJamSync } from './server/musicJamSync.ts';
import { attachOfficialAlertRoutes } from './server/officialAlertRoutes.ts';
import { attachPublicShareRoutes, createPublicShareHtmlMiddleware } from './server/publicShareRoutes.ts';
import { attachPushRoutes } from './server/pushRoutes.ts';
import { attachReferralRoutes } from './server/referralRoutes.ts';
import { attachReportRoutes } from './server/reportRoutes.ts';
import { attachSeoRoutes } from './server/seoRoutes.ts';
import { attachWatchParty } from './server/watchParty.ts';
import { attachYouTubeRoutes } from './server/youtubeRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  const httpServer = http.createServer(app);
  const io = attachCallSignaling(app, httpServer);
  attachMusicJamSync(io);
  attachWatchParty(app, io);
  attachPushRoutes(app);
  attachYouTubeRoutes(app);
  attachReportRoutes(app, io);
  attachChatOpenRoutes(app, io);
  attachInviteRoutes(app, io);
  attachReferralRoutes(app, io);
  attachOfficialAlertRoutes(app, io);
  attachLinkPreviewRoutes(app);
  attachPublicShareRoutes(app);
  attachSeoRoutes(app);

  const isProduction = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProduction) {
    app.use(
      createPublicShareHtmlMiddleware({
        isProduction: true,
        distDir,
        rootDir: __dirname,
      })
    );
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(
      createPublicShareHtmlMiddleware({
        isProduction: false,
        distDir,
        rootDir: __dirname,
        transformDevHtml: (url, html) => vite.transformIndexHtml(url, html),
      })
    );
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Tashaan server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Tashaan server:', err);
  process.exit(1);
});
