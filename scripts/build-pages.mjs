// Builds the customer website and the admin panel as one static site for GitHub Pages (or any static host):
//
//   <base>        the customer website, rendered in the browser (no SSR server on a static host)
//   <base>admin/  the admin panel
//
//   PAGES_BASE=/PayaniWebAdmin/ PUBLIC_API_URL=https://api.example.lk SITE_URL=https://me.github.io/PayaniWebAdmin \
//     node scripts/build-pages.mjs
//
// PAGES_BASE      the path the site is served under; "/" for a custom domain       (default /)
// PUBLIC_API_URL  the API gateway as browsers reach it; it must allow this site's origin in Cors:AllowedOrigins.
//                 Left out, the builds keep the address in the environment files.
// SITE_URL        the website's public address (needed with PUBLIC_API_URL)
// OUT_DIR         where the finished site goes                                     (default dist/pages)
//
// Static hosts answer an unknown path with 404.html. Ours sends the visitor back to the right app with the path in
// ?__route=, and a small script in each index.html puts the path back before Angular starts, so links into any page
// (and reloading a page) work.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = normaliseBase(process.env.PAGES_BASE ?? '/');
const outDir = process.env.OUT_DIR ?? 'dist/pages';
const work = 'dist/pages-build';

/** Runs before Angular: turns <app base>?__route=/bookings%3Fx%3D1 back into <app base>bookings?x=1. */
const restoreRouteScript =
  "(function(){var r=new URLSearchParams(location.search).get('__route');if(r===null)return;" +
  "var b=document.querySelector('base').getAttribute('href');" +
  "history.replaceState(null,'',b+r.replace(/^\\/+/,'')+location.hash);})();";

if ((process.env.PUBLIC_API_URL ?? '').trim() !== '') {
  run('node', ['scripts/set-environment.mjs']);
} else {
  console.warn(
    'PUBLIC_API_URL is not set: the site keeps the API address in the environment files.',
  );
}

run('node', ['scripts/write-license.mjs']);
rmSync(work, { recursive: true, force: true });
run('npx', [
  'ng',
  'build',
  'payani-web',
  '--configuration=production,pages',
  `--base-href=${base}`,
  `--output-path=${work}/web`,
]);
run('npx', [
  'ng',
  'build',
  'payani-admin',
  '--configuration=production',
  `--base-href=${base}admin/`,
  `--output-path=${work}/admin`,
]);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(join(work, 'web', 'browser'), outDir, { recursive: true });
cpSync(join(work, 'admin', 'browser'), join(outDir, 'admin'), { recursive: true });

for (const index of [join(outDir, 'index.html'), join(outDir, 'admin', 'index.html')]) {
  // Right after <base>: the script reads it, and it must run before Angular's scripts.
  const html = readFileSync(index, 'utf8');
  const baseTag = /<base href="[^"]*">/;
  if (!baseTag.test(html)) {
    throw new Error(`${index}: no <base href> to add the route script after.`);
  }
  writeFileSync(
    index,
    html.replace(baseTag, (tag) => `${tag}\n    <script>${restoreRouteScript}</script>`),
  );
}

writeFileSync(join(outDir, '404.html'), notFoundPage(base));
// GitHub Pages: serve the files as they are (no Jekyll, which would hide files starting with "_").
writeFileSync(join(outDir, '.nojekyll'), '');
rmSync(work, { recursive: true, force: true });
console.log(`Static site in ${outDir}: website at ${base}, admin panel at ${base}admin/`);

function normaliseBase(value) {
  const trimmed = value.trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit' });
}

function notFoundPage(siteBase) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Payani</title>
    <script>
      (function () {
        var base = ${JSON.stringify(siteBase)};
        var path = location.pathname;
        var admin = base + 'admin';
        var app = path === admin || path.indexOf(admin + '/') === 0 ? admin + '/' : base;
        var route = path.length > app.length ? path.slice(app.length) : '';
        location.replace(app + '?__route=' + encodeURIComponent('/' + route + location.search) + location.hash);
      })();
    </script>
  </head>
  <body></body>
</html>
`;
}
