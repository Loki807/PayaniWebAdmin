// Checks that every translation key written literally in the admin source exists in en, ta and si.
// Run: node scripts/check-i18n.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'projects/payani-admin';
const namespaces = [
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
];
const keyPattern = new RegExp(`['\`]((?:${namespaces.join('|')})(?:\\.[A-Za-z0-9]+)+)['\`]`, 'g');

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'api' ? [] : files(path);
    return /\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const used = new Set();
for (const file of files(join(root, 'src/app'))) {
  for (const match of readFileSync(file, 'utf8').matchAll(keyPattern)) used.add(match[1]);
}

const lookup = (tree, key) =>
  key
    .split('.')
    .reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), tree);
let missing = 0;
for (const lang of ['en', 'ta', 'si']) {
  const tree = JSON.parse(readFileSync(join(root, 'public/i18n', `${lang}.json`), 'utf8'));
  for (const key of used) {
    // Prefixes passed to enumOptions() are objects, not strings.
    const value = lookup(tree, key);
    if (value === undefined) {
      console.error(`${lang}: missing ${key}`);
      missing++;
    }
  }
}

console.log(`${used.size} keys used; ${missing} missing.`);
process.exit(missing ? 1 : 0);
