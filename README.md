# Payani web: admin panel

Angular 22 workspace for Payani's web front ends. This phase delivers **payani-admin**, the staff panel
(PrimeNG, English / தமிழ் / සිංහල). The public booking site (`payani-web`, SSR) comes in a later phase.

## What the admin panel does

| Area           | Pages                                                                                                                                                                                                                                         | Who can change things                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Approvals      | Owners, vehicles, drivers (approve, reject, suspend), document checks                                                                                                                                                                         | SuperAdmin, Operations (Support reads)                                                                                      |
| Network        | Stops with Tamil/Sinhala names and pickup points, routes and their stop order, seat layouts                                                                                                                                                   | SuperAdmin, Operations                                                                                                      |
| Operations     | Every owner's schedules, trips (filter, detail, cancel, make trips), airport-transfer prices                                                                                                                                                  | SuperAdmin, Operations                                                                                                      |
| Pricing        | Price rules (season, route, day), booking fee per seat, refund policies                                                                                                                                                                       | SuperAdmin, Finance                                                                                                         |
| Sales          | Bookings (search, detail with tickets, cancel with policy or full refund, mark cash collected), payments and refunds (PayHere notifications, retry a failed refund), payment settings (card and cash on or off, cash limit, commission rates) | Cancel a booking: SuperAdmin, Operations. Cash collected, refunds and settings: SuperAdmin, Finance. Every admin role reads |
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

| Command                 | What it does                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `npm start`             | Dev server on port 4300 (gateway `http://localhost:5100`)                                                      |
| `npm test`              | Unit tests (Vitest)                                                                                            |
| `npm run build`         | Production build into `dist/payani-admin` (gateway `https://api.payani.lk`)                                    |
| `npm run lint:format`   | Prettier check                                                                                                 |
| `npm run i18n:check`    | Every translation key in the code exists in en, ta and si                                                      |
| `npm run i18n:generate` | Rewrites `public/i18n/*.json` from `scripts/i18n-source.py` (edit translations there)                          |
| `npm run api:download`  | Saves the OpenAPI documents of the running Identity, Fleet, Trip, Booking and Payment services into `openapi/` |
| `npm run api:generate`  | Regenerates the typed clients in `src/app/api/` with NSwag                                                     |

After a backend API change: start the services, then `npm run api:download && npm run api:generate`.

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
