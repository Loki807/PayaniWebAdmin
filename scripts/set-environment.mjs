// Writes the public addresses into the production environment files before a production build, so one image
// can be built for any domain. Used by the Dockerfiles; you can also run it by hand before `npm run build`.
//
//   PUBLIC_API_URL=https://api.example.lk SITE_URL=https://example.lk node scripts/set-environment.mjs
//
// PUBLIC_API_URL  the API gateway as browsers reach it            (admin panel and website)
// SITE_URL        the customer website's public address            (website only)
// SUPPORT_EMAIL   shown on the website's help and contact pages    (website only, optional)
import { readFileSync, writeFileSync } from 'node:fs';

const apiUrl = required('PUBLIC_API_URL');
const siteUrl = required('SITE_URL');
const supportEmail = (process.env.SUPPORT_EMAIL ?? '').trim();

replaceValues('projects/payani-admin/src/environments/environment.ts', { apiBaseUrl: apiUrl });
replaceValues('projects/payani-web/src/environments/environment.ts', {
  apiBaseUrl: apiUrl,
  siteUrl,
  ...(supportEmail ? { supportEmail } : {}),
});

function required(name) {
  const value = (process.env[name] ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s'"]+$/.test(value)) {
    console.error(
      `${name} must be an http(s) address, for example https://api.payani.lk (got "${value}").`,
    );
    process.exit(1);
  }
  return value;
}

/** Replaces `key: '...'` for each key; fails if a key is missing so a renamed setting is never skipped silently. */
function replaceValues(file, values) {
  let text = readFileSync(file, 'utf8');
  for (const [key, value] of Object.entries(values)) {
    const pattern = new RegExp(`(\\b${key}:\\s*)'[^']*'`);
    if (!pattern.test(text)) {
      console.error(`${file}: setting "${key}" not found.`);
      process.exit(1);
    }
    text = text.replace(pattern, `$1${JSON.stringify(value).replaceAll('"', "'")}`);
  }
  writeFileSync(file, text);
  console.log(
    `${file}: ${Object.entries(values)
      .map(([key, value]) => `${key}=${value}`)
      .join(', ')}`,
  );
}
