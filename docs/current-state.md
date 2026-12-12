# Threadline project handoff

Threadline is a single-shop order book for a tailor. A shop owner can register walk-in customers, record tailoring orders with promised dates, and check which orders need attention. This guide describes the implementation in the repository and distinguishes it from the longer-term design in the [project brief](project-brief.md).

## Contents

- [What is implemented](#what-is-implemented)
- [Run the project locally](#run-the-project-locally)
- [App screens and workflows](#app-screens-and-workflows)
- [Architecture and repository layout](#architecture-and-repository-layout)
- [API and storage](#api-and-storage)
- [Design and assets](#design-and-assets)
- [Verification and troubleshooting](#verification-and-troubleshooting)
- [Work remaining](#work-remaining)

## What is implemented

| Area | Current implementation |
| --- | --- |
| Admin app | Expo SDK 58 and React Native with Expo Router. Supports the iOS, Android, and web build targets. |
| First launch | Three onboarding steps with the original tailoring photos from Figma. Continue, Back, Skip, and Get started are available where applicable. The device remembers onboarding completion. |
| Language | English and Hindi on onboarding, sign-in, Settings, and the implemented shop screens. Choose the language without restarting the app. |
| Accounts | Admin and client sign-in. The server assigns permissions from the authenticated account. Guest mode is a separate offline preview with fictional records. |
| Shop workflow | Live overview, paginated customer and order lists, customer creation, customer selection when creating an order, and order status changes. |
| API | Express 5 and TypeScript, organized by feature. MongoDB persistence through Mongoose. |
| API reference | Scalar at `/docs` and machine-readable OpenAPI 3.1 at `/openapi.json`. |
| Admin setup | A local account CLI and an optional, key-protected HTTP endpoint. |

## Run the project locally

Use Node.js 24.13 or later in the Node 24 series and npm. From the repository root, install dependencies and configure a reachable MongoDB database.

```bash
npm ci
cp -n apps/api/.env.example apps/api/.env
```

The copy command preserves an existing environment file. Set the MongoDB connection string in `apps/api/.env`, then run `npm run api:dev`. An existing `DATABASE_PATH` containing a MongoDB URI is still accepted. The API waits for MongoDB and its indexes before listening.

### Create the first admin

- **Account CLI** — Run `npm run api:build`, then follow the [account CLI instructions](../apps/api/README.md#start-locally) to pipe the password to `npm run api:account -- admin owner@example.test`.
- **Temporary HTTP route** — Configure `ADMIN_BOOTSTRAP_KEY` in `apps/api/.env`. Submit an email and password to `POST /api/v1/auth/bootstrap/admin` with the key in `X-Admin-Bootstrap-Key`. See the [curl example and key setup](../apps/api/README.md#temporary-admin-route).
- Remove the bootstrap key and reload the API after provisioning. The route disappears from both the API and Scalar. Created accounts remain available. Never put the MongoDB URI or bootstrap key in Expo configuration.

### Start the app

In another terminal, run `npm start` for Expo or `npm run web` for the browser. Sign in with the provisioned admin account. Use **Continue as guest** to preview without a database connection.

| Where the app runs | API origin |
| --- | --- |
| iOS Simulator or local web | Defaults to `http://127.0.0.1:4000`. |
| Android Emulator | Defaults to `http://10.0.2.2:4000`. |
| Physical device | Set `EXPO_PUBLIC_API_URL` in `apps/admin/.env` to a reachable API origin and reload the app. For trusted LAN development, the server can bind to `0.0.0.0`. |
| Hosted app | Configure the public HTTPS API origin. For web, include the frontend’s exact origin in the backend’s `WEB_ORIGINS`. |

The app adds `/api/v1` to the API origin. `EXPO_PUBLIC_API_URL` is visible in the compiled app. Keep backend configuration in the API workspace.

### Commands and local URLs

| Command or URL | Purpose |
| --- | --- |
| `npm run api:dev` | Recompiles and restarts on API source or configuration changes. A TypeScript error leaves the last valid build running. |
| `npm run api:build` | Compiles the API. |
| `npm run api:start` | Runs the compiled API. |
| `npm run typecheck` | Runs TypeScript checks for the workspaces. |
| `npm test` | Runs the admin and API test suites. |
| [Health](http://127.0.0.1:4000/health) | Checks that the API process responds. |
| [Scalar](http://127.0.0.1:4000/docs) | Interactive endpoint reference and request examples. |
| [OpenAPI JSON](http://127.0.0.1:4000/openapi.json) | The API contract for tools and clients. |

## App screens and workflows

| Route | Audience | Behavior |
| --- | --- | --- |
| `/` | First launch | Loads saved preferences and shows onboarding if needed. |
| `/sign-in` | Signed out | Role selection, email and password validation, password visibility, language, and guest entry. |
| `/overview` | Guest | Read-only sample customers and orders. Makes no request for shop records. |
| `/dashboard` | Admin | Customer count, open orders, this week’s orders, overdue orders, and upcoming orders. |
| `/customers` and `/customers/new` | Admin | Search and paginate customers, or add a customer with name, phone, and address. |
| `/orders` and `/orders/[id]` | Admin or client | Search, filter, paginate, and open accessible orders. Admins can see internal notes and advance status. |
| `/orders/new` | Admin | Select a customer, record a fulfillment date, and optionally add internal notes. |
| `/settings` | Anyone | Switch English and Hindi and return to the previous screen. |

### Walk through the shop flow

1. Sign in as admin and add a customer from Customers or the dashboard. A customer record does not require a login account.
2. Start an order. Search for the customer or add one from the picker. Returning from customer creation keeps the order draft and selects the new customer.
3. Enter the promised date in `YYYY-MM-DD` format and any fitting notes. Save and verify the order number and initial status.
4. Open the order and advance it through **Received → In progress → Ready → Collected**. The API allows repeating the current status and rejects skips or reversals.
5. Use Overview to verify how open orders and dates affect the counts. An overdue order is an uncollected order with a fulfillment date before today in the shop timezone. The reporting week runs Monday through Sunday.
6. To check client access, provision a client account linked to one customer using the account CLI. When signed in as that client, verify that their own orders are visible and another customer’s orders and internal notes are inaccessible.

List and overview screens include loading skeletons, empty and no-match states, refresh controls, and retryable errors. Forms validate entries, preserve drafts on failed submissions, and block duplicate taps while saving. An expired session returns the user to sign-in.

## Architecture and repository layout

```mermaid
flowchart LR
  UI["Expo Router screens"] --> Q["Feature-specific TanStack Query hooks"]
  Q --> A["Shared Axios client"]
  A --> R["Express routes and controllers"]
  R --> S["Feature services"]
  S --> M["Repositories and Mongoose models"]
  M --> DB[(MongoDB)]
  Z["Feature-specific Zustand stores"] --> UI
  O["OpenAPI document"] --> Docs["Scalar reference"]
```

| Path | Responsibility |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | Project rules for development, UI states, tests, and API docs. |
| [apps/admin/src/app](../apps/admin/src/app) | Expo Router screens and route guards. |
| [apps/admin/src/api](../apps/admin/src/api) | Axios instance, shared API types, query provider, query keys, and session-cache cleanup. |
| [apps/admin/src/features](../apps/admin/src/features) | API functions and query hooks by feature, local stores, validation, preferences, and onboarding. |
| [apps/api/src/app.ts](../apps/api/src/app.ts) | Express app factory and dependency wiring. |
| [apps/api/src/server.ts](../apps/api/src/server.ts) | Database initialization, listener startup, and graceful shutdown. |
| [apps/api/src/env.ts](../apps/api/src/env.ts) | Central parser and export for backend environment variables. |
| [apps/api/src/features](../apps/api/src/features) | Class-based routes, controllers, and services, plus feature schemas and repository queries. |
| [apps/api/src/database](../apps/api/src/database) | Mongoose connection, models, indexes, and create-retry handling. |
| [apps/api/src/openapi](../apps/api/src/openapi) | OpenAPI contract and Scalar serving code. |
| `apps/customer` | Planned workspace for a separate customer app. |

**Frontend state.** TanStack Query owns API data, request lifecycles, and cache invalidation. An Axios interceptor normalizes errors and handles unauthorized requests for the matching session. Auth, preferences, customer filters, order filters, and customer selection use small Zustand stores. Signing out removes that session’s cached data and resets its filters. The device saves language and onboarding through AsyncStorage. Session tokens stay in memory.

**Backend layering.** Routes apply auth and validation. Controllers translate HTTP input and output. Services enforce order, calendar, and access rules. Repositories own persistence. Runtime request schemas are reused by OpenAPI. A central error handler returns stable codes, safe messages, and optional field errors.

## API and storage

| Area | Endpoints |
| --- | --- |
| Process and docs | `GET /health`, `GET /docs`, `GET /openapi.json` |
| Auth | `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout` |
| Temporary admin setup | `POST /api/v1/auth/bootstrap/admin` when enabled |
| Customers | `GET /api/v1/customers`, `POST /api/v1/customers`, `GET /api/v1/customers/{id}` |
| Orders | `GET /api/v1/orders`, `POST /api/v1/orders`, `GET /api/v1/orders/{id}`, `PATCH /api/v1/orders/{id}` |
| Overview | `GET /api/v1/overview` |

See the [API guide](../apps/api/README.md#endpoint-summary) for request examples, query parameters, provisioning, and environment settings.

- **Access** — Admins can manage shop data. Clients can read their own orders and cannot see internal notes. Attempts to open another customer’s order return 404. Guest mode confers no backend access.
- **Sessions** — Passwords are hashed with scrypt. Bearer tokens expire after 12 hours. MongoDB stores token hashes and a TTL index for expiry. The API rejects expired tokens even if cleanup has yet to remove them.
- **Pagination** — Lists default to page 1 and 20 records per page and support up to 100 per page. Responses include items, page, size, and totals.
- **Safe create retries** — Customer and order requests accept an `Idempotency-Key`. The same account can retry the same request with the same key for 24 hours. Reuse with different input returns 409. The app keeps the key when retrying an unchanged draft.
- **Data** — MongoDB collections hold customers, orders, accounts, sessions, and order counters. Public record IDs are separate from MongoDB’s internal IDs. Order numbers come from a counter and can have gaps after failed or concurrent allocations.
- **Storage history** — The API started with SQLite and now uses MongoDB. Startup does not move SQLite data into MongoDB.
- **Docs** — Scalar receives the exact OpenAPI document in its initializer. The standalone JSON endpoint remains available for tools. Docs are enabled by default outside production. The bootstrap route appears in the reference only if its key is configured.

## Design and assets

[Open the Threadline Figma file](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2)

The Studio refresh page contains editable screen references, reusable design components, shared colors, and samples of the artwork bundled with the app. [Open the refresh page](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=24-26) · [Open the Canva source board](https://canva.link/ni8bb6awd871zfx)

The signed-in overview includes workload bars based on all open orders and a date chart grouped from the upcoming orders returned by the API. The guest overview charts the built-in sample records.

| Reference | Figma |
| --- | --- |
| Phone welcome | [390 dp prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-269) |
| Unfolded foldable welcome | [720 dp prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-346) |
| Tablet welcome | [1024 dp prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-426) |
| Hindi welcome and language settings | [Hindi welcome prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=7-83) · [Settings frame](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=7-119) |
| Original photos and native branding | [Figma asset board](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=13-26) |

The visual theme uses plum, warm paper, and rose. Figma holds editable reference layouts and UI state examples. The app bundles the original onboarding photos in `apps/admin/assets/onboarding` and branding in `apps/admin/assets/branding`. [Expo configuration](../apps/admin/app.json) references the launcher icon, Android adaptive foreground, web favicon, and native splash mark. The existing Android native project contains the generated branding resources. Rebuild the native app after changing those assets.

The app defaults to Hindi when the device locale is Hindi and English otherwise. Users can change it from onboarding, sign-in, or Settings. Customer names, addresses, and order notes remain in the language originally entered.

## Verification and troubleshooting

Run both commands from the repository root before handing off code changes.

```bash
npm run typecheck
npm test
```

The workspace tests cover sign-in, authorization, customer pagination, order transitions, dates, create retries, admin bootstrap, Scalar and OpenAPI, development reloads, client caching, translations, preference persistence, and bundled branding. The Express route tests use in-memory repositories. The separate MongoDB integration suite requires an isolated database. See [how to run it](../apps/api/README.md#verification).

| Symptom | Check |
| --- | --- |
| API does not start | Confirm the MongoDB URI and permissions for collections and indexes. The API does not listen until MongoDB initializes. |
| The app cannot reach the API | Choose the platform-appropriate API origin, check the browser’s allowed origin, and open the health endpoint from the same network. |
| Create admin is absent in Scalar | Verify `ADMIN_BOOTSTRAP_KEY` is set in the API workspace, reload the server and page, then look under Authentication. |
| Brief placeholders while scrolling Scalar | Scalar renders off-screen sections on demand. If the reference fails to load, use `/openapi.json` and check browser access to the pinned bundle or use a local bundle with `SCALAR_ASSET_DIR`. |
| An icon or splash looks stale | Rebuild and reinstall the native app. Metro reloads JavaScript and does not replace native packaged assets. |
| Sign-in is required after an app restart | This is expected with the current in-memory session. Guest preview remains available offline. |

The latest workspace check passed TypeScript and 33 automated tests. The optional live MongoDB test was skipped. Expo exports have passed for iOS, Android, and web. Local port restrictions prevented a live device-to-MongoDB run here, so the device walkthrough remains pending.

## Work remaining

- Build the separate customer app and decide how the shop owner invites and links client accounts. The current CLI supports provisioning a linked client.
- Add secure session persistence if the shop wants people to stay signed in after an app restart.
- Verify the connected app on the intended phones, unfolded foldables, and tablets, including Hindi text, larger text, and keyboard behavior. Run the isolated MongoDB suite and test Scalar in a browser against the real API.
- Confirm which additional shop features are needed. Measurements, pricing and payments, notifications, customer editing, and order cancellation are outside the current implementation.
- Choose hosting, database backup and restore procedures, and rollout settings before using the app for real shop data.
