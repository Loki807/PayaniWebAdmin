import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { environment } from './environments/environment';
import { sitemapXml, robotsTxt } from './sitemap';

const browserDistFolder = join(import.meta.dirname, '../browser');

/** The gateway as the server reaches it (inside docker compose, for example http://gateway:8080). */
const apiUrl = process.env['API_INTERNAL_URL'] ?? environment.apiBaseUrl;
/** This site's public address for robots.txt and the sitemap. */
const siteUrl = process.env['SITE_URL'] ?? environment.siteUrl;

const app = express();
const angularApp = new AngularNodeAppEngine();

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(robotsTxt(siteUrl));
});

/** Home, information pages and one page per route from the catalogue; cached for an hour. */
let sitemapCache: { xml: string; at: number } | null = null;
app.get('/sitemap.xml', async (_req, res) => {
  try {
    if (!sitemapCache || Date.now() - sitemapCache.at > 3_600_000) {
      const response = await fetch(`${apiUrl}/api/trip/routes`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`routes: HTTP ${response.status}`);
      }
      const routes = (await response.json()) as { slug: string }[];
      sitemapCache = { xml: sitemapXml(siteUrl, routes), at: Date.now() };
    }
    res.type('application/xml').send(sitemapCache.xml);
  } catch (error) {
    console.error('sitemap.xml failed', error);
    res.status(503).type('text/plain').send('Sitemap is not available right now.');
  }
});

app.get('/health', (_req, res) => {
  res.type('text/plain').send('ok');
});

/** Static files from /browser. */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/** Everything else is rendered by Angular. */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/** Started directly (node dist/payani-web/server/server.mjs) or under PM2; PORT defaults to 4000. */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Payani website listening on http://localhost:${port}`);
  });
}

/** Request handler used by the Angular CLI (dev server and build). */
export const reqHandler = createNodeRequestHandler(app);
