# Payani web: customer website and admin panel

Angular 22 workspace for Payani's web front ends:

- **payani-web**: the public booking website (server-side rendered, English / தமிழ் / සිංහල), port 4200
- **payani-admin**: the staff panel (PrimeNG), port 4300
- **projects/shared**: the API clients generated from the services' OpenAPI documents and the session and error
  helpers both apps use

## Customer website (payani-web)

Search buses and shared vans, pick seats on the seat map, check out (passengers, pickup and drop points, booking
for someone else, promo code), pay with PayHere or cash to the driver, and keep QR tickets under My bookings.
Customers can cancel with the refund shown first, rate a trip, request a private van or airport transfer and accept
an operator's quote, and keep saved passengers. The link in the booking SMS opens `/t/<codes>`, which shows the QR
codes without signing in.

Public pages (home, search results, routes, `/bus/<slug>` and `/van/<slug>`, about, FAQ, contact, terms, privacy,
refund policy) are rendered on the server in the visitor's language (cookie `payani_lang`, or `?lang=ta|si|en`),
with titles, descriptions, canonical links and JSON-LD; the server also answers `/sitemap.xml`, `/robots.txt` and
`/health`. Pages that need the signed-in customer render in the browser.

```bash
npm ci
npm run start:web    # http://localhost:4200 (keep this port: PayHere's development return URL points here)
npm run test:web     # unit tests
npm run build:web    # production build in dist/payani-web
PORT=4000 API_INTERNAL_URL=http://localhost:5100 SITE_URL=https://payani.lk npm run serve:ssr:payani-web
```

`API_INTERNAL_URL` is the gateway as the server reaches it (for example `http://gateway:8080` in docker compose);
browsers use `apiBaseUrl` from `src/environments`. Sign in with the demo customer **0770000010** and code
**123456** (Development seed). The support e-mail shown on the site is `supportEmail` in the environment files.

Texts live in `scripts/i18n-web-source.py` (English, Tamil, Sinhala side by side): edit there, then
`npm run i18n:web` writes `projects/payani-web/src/i18n/*.json`. `npm run i18n:check` checks both apps.

## What the admin panel does

| Area           | Pages                                                                                                                                                                                                                                         | Who can change things                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Approvals      | Owners, vehicles, drivers (approve, reject, suspend), document checks                                                                                                                                                                         | SuperAdmin, Operations (Support reads)                                                                                      |
| Network        | Stops with Tamil/Sinhala names and pickup points, routes and their stop order, seat layouts                                                                                                                                                   | SuperAdmin, Operations                                                                                                      |
| Operations     | Every owner's schedules, trips (filter, detail, cancel, make trips), airport-transfer prices                                                                                                                                                  | SuperAdmin, Operations                                                                                                      |
| Pricing        | Price rules (season, route, day), booking fee per seat, refund policies                                                                                                                                                                       | SuperAdmin, Finance                                                                                                         |
| Sales          | Bookings (search, detail with tickets, cancel with policy or full refund, mark cash collected), payments and refunds (PayHere notifications, retry a failed refund), payment settings (card and cash on or off, cash limit, commission rates) | Cancel a booking: SuperAdmin, Operations. Cash collected, refunds and settings: SuperAdmin, Finance. Every admin role reads |
| Notifications  | Message wording (SMS, push, e-mail in each language), sent messages with resend, test SMS or e-mail                                                                                                                                           | Every admin role                                                                                                            |
| Administration | Users (block, unblock, admin roles), audit log                                                                                                                                                                                                | Operations blocks; SuperAdmin sets roles and reads the audit log                                                            |

Sign-in is by phone and one-time code. Only users with an admin role get in. The access token is refreshed
before it expires and once more after a 401; the menu and buttons follow the user's roles, and the API checks
them again.

## Run it

Prerequisites: Node 22+ and the backend running (see `docs/setup.md` in the PayaniBacend repo). The panel talks
only to the API gateway at `http://localhost:5100`.

```bash
npm ci
npm start            # http://localhost:4300
```

Test users (Development seed, code **123456**):

| Phone        | Role       |
| ------------ | ---------- |
| +94770000001 | SuperAdmin |
| +94770000002 | Operations |
| +94770000003 | Finance    |
| +94770000004 | Support    |

### PrimeNG licence key

PrimeNG 22 is licensed under the PrimeUI licence and shows an "Invalid PrimeUI License" notice without a key.
The free Community License covers small teams (see `node_modules/primeng/LICENSE.md`). Put the key in an
environment variable, never in code:

```bash
export PRIMEUI_LICENSE_KEY=...      # PowerShell: $env:PRIMEUI_LICENSE_KEY="..."
npm start
```

`npm start`, `npm run build` and `npm test` write it to the git-ignored
`src/environments/primeui-license.ts`. In GitHub Actions add it as the `PRIMEUI_LICENSE_KEY` secret.

## Commands

| Command                 | What it does                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `npm start`             | Dev server on port 4300 (gateway `http://localhost:5100`)                                                                               |
| `npm test`              | Unit tests (Vitest)                                                                                                                     |
| `npm run build`         | Production build into `dist/payani-admin` (gateway `https://api.payani.lk`)                                                             |
| `npm run lint:format`   | Prettier check                                                                                                                          |
| `npm run i18n:check`    | Every translation key in the code exists in en, ta and si                                                                               |
| `npm run i18n:generate` | Rewrites `public/i18n/*.json` from `scripts/i18n-source.py` (edit translations there)                                                   |
| `npm run api:download`  | Saves the OpenAPI documents of the running Identity, Fleet, Trip, Booking, Payment, Notification and Reporting services into `openapi/` |
| `npm run api:generate`  | Regenerates the typed clients in `projects/shared/api/` with NSwag                                                                      |

After a backend API change: start the services, then `npm run api:download && npm run api:generate`.

## GitHub Pages (try it in a browser)

`.github/workflows/pages.yml` publishes both apps as one static site on every push to `main`:
`https://<owner>.github.io/PayaniWebAdmin/` (customer website, rendered in the browser) and
`https://<owner>.github.io/PayaniWebAdmin/admin/` (admin panel). GitHub Pages only serves files, so the backend
must run somewhere else with a public HTTPS address.

1. Settings > Pages > Source: **GitHub Actions**. Pages deploys only from the repository's default branch, so make
   `main` the default branch (Settings > General > Default branch).
2. Settings > Secrets and variables > Actions > Variables: `PUBLIC_API_URL` = the gateway address, for example
   `https://api.payani.lk`.
3. On the backend gateway allow the site's origin: `Cors__AllowedOrigins__0=https://<owner>.github.io`.

Build the same site locally with
`PAGES_BASE=/PayaniWebAdmin/ PUBLIC_API_URL=... SITE_URL=... node scripts/build-pages.mjs` (output in `dist/pages`).
The Pages website skips SSR, so search engines get less than from the Docker image below; use it for testing.

## Docker images (production)

Both apps have a Dockerfile in `docker/`. The public addresses are baked into the build with build arguments
(`scripts/set-environment.mjs` writes them into the production environment files), so one repository builds for
any domain:

```bash
# Customer website: Angular SSR on Node, port 4000
docker build -f docker/web.Dockerfile -t payani/web \
  --build-arg PUBLIC_API_URL=https://api.payani.lk --build-arg SITE_URL=https://payani.lk .
docker run -p 4000:4000 -e API_INTERNAL_URL=http://gateway:8080 \
  -e NG_ALLOWED_HOSTS=payani.lk,www.payani.lk -e NG_TRUST_PROXY_HEADERS=x-forwarded-proto,x-forwarded-host payani/web

# Admin panel: static files served by Caddy, port 80; the PrimeUI key is a build secret
PRIMEUI_LICENSE_KEY=... docker build -f docker/admin.Dockerfile -t payani/admin \
  --build-arg PUBLIC_API_URL=https://api.payani.lk --build-arg SITE_URL=https://payani.lk \
  --secret id=primeui,env=PRIMEUI_LICENSE_KEY .
```

`NG_ALLOWED_HOSTS` must list the site's host names: Angular SSR refuses other hosts. In production both images
are built and run by the compose file in PayaniBacend (`infra/deploy/docker-compose.prod.yml`); the full server
setup is in PayaniBacend's `docs/deployment.md`.

## Layout

```
projects/payani-admin/
  public/i18n/            en.json, ta.json, si.json
  src/app/api/            generated clients: IdentityApi, FleetApi, TripApi, BookingApi, PaymentApi (do not edit)
  src/app/core/           auth service, token interceptor, guards, roles, labels, error text
  src/app/layout/         shell with the role-based menu and language switch
  src/app/pages/          login, dashboard, approvals, network, operations, pricing, bookings, payments, users
  src/app/shared/         reason dialog, document table and viewer
nswag/                    NSwag settings, one per service
openapi/                  OpenAPI documents the clients are generated from
scripts/                  OpenAPI download, translation source and check, licence key writer
```
