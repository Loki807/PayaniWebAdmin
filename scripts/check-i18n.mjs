// Checks that every translation key written literally in the source exists in en, ta and si, for the admin panel
// and the customer website. Keys built at run time (for example 'results.' + time) are covered by unit tests.
// Run: node scripts/check-i18n.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const apps = [
  {
    name: 'payani-admin',
    source: 'projects/payani-admin/src/app',
    translations: 'projects/payani-admin/public/i18n',
    namespaces: [
      'app',
      'auth',
      'nav',
      'common',
      'dashboard',
      'documents',
      'review',
      'owner',
      'vehicle',
      'driver',
      'stops',
      'routes',
      'layouts',
      'schedules',
      'trips',
      'transfers',
      'pricing',
      'users',
      'roles',
      'audit',
      'errors',
      'enums',
      'notifications',
      'reports',
      'payouts',
      'promos',
      'campaigns',
      'payments',
      'bookings',
    ],
  },
  {
    name: 'payani-web',
    source: 'projects/payani-web/src/app',
    translations: 'projects/payani-web/src/i18n',
    namespaces: [
      'account',
      'auth',
      'booking',
      'bookings',
      'cancel',
      'checkout',
      'common',
      'errors',
      'footer',
      'gender',
      'hire',
      'home',
      'info',
      'nav',
      'notFound',
      'passengers',
      'pay',
      'payment',
      'profile',
      'refund',
      'results',
      'review',
      'routes',
      'search',
      'seats',
      'status',
      'ticket',
      'trip',
      'tripType',
      'validation',
      'vehicle',
    ],
  },
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'api' ? [] : files(path);
    return /\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const lookup = (tree, key) =>
  key
    .split('.')
    .reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), tree);

let missing = 0;
for (const app of apps) {
  const keyPattern = new RegExp(
    `['\`]((?:${app.namespaces.join('|')})(?:\\.[A-Za-z0-9_]+)+)['\`]`,
    'g',
  );
  const used = new Set();
  for (const file of files(app.source)) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(keyPattern)) {
      // Backend error codes passed to hasCode() look like keys but are not texts.
      if (!/hasCode\([^,]*,\s*$/.test(text.slice(Math.max(0, match.index - 40), match.index)))
        used.add(match[1]);
    }
  }

  for (const lang of ['en', 'ta', 'si']) {
    const tree = JSON.parse(readFileSync(join(app.translations, `${lang}.json`), 'utf8'));
    for (const key of used) {
      // Prefixes passed to enumOptions() (admin) are groups, not strings; both count as present.
      if (lookup(tree, key) === undefined) {
        console.error(`${app.name} ${lang}: missing ${key}`);
        missing++;
      }
    }
  }
  console.log(`${app.name}: ${used.size} keys used.`);
}

console.log(`${missing} missing.`);
process.exit(missing ? 1 : 0);
