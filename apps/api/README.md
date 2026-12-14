# Threadline API

This Express 5 workspace stores customers, orders, accounts, and sessions in MongoDB through Mongoose. Run it with Node.js 24.13 or later in the Node 24 series. The Expo admin app uses this API for signed-in screens and local sample data in guest mode.

## Start locally

From the repository root, run the following commands.

```bash
npm ci
cp -n apps/api/.env.example apps/api/.env
npm run api:build
```

Set `MONGODB_URI` in `apps/api/.env` to the connection string for your database. The existing `DATABASE_PATH` key is accepted when it contains a MongoDB URI. Keep your URI and credentials in the ignored environment file. The API waits for MongoDB and its indexes before accepting requests.

Create an admin account once. Enter a unique password of at least 12 characters when prompted. The command reads it from standard input.

```bash
printf 'Admin password: '
read -rs THREADLINE_ADMIN_PASSWORD
printf '\n'
printf '%s' "$THREADLINE_ADMIN_PASSWORD" | npm run api:account -- admin owner@example.test
unset THREADLINE_ADMIN_PASSWORD
npm run api:dev
```

The development command compiles TypeScript in watch mode and restarts Node after compiled files change. Type errors leave the last valid build in place. Edits to `.env` also restart the API. To run without the watchers, use `npm run api:build` followed by `npm run api:start`.

- [Health check](http://127.0.0.1:4000/health)
- [Scalar API Reference](http://127.0.0.1:4000/docs)
- [OpenAPI 3.1 JSON](http://127.0.0.1:4000/openapi.json)

Open Scalar, run the login request with your provisioned credentials, and use the returned token in the bearer authentication field. Scalar gets the same OpenAPI document as `/openapi.json` directly in its initializer. Its off-screen sections still render on demand, so short-lived placeholders can appear during fast scrolling. The browser bundle is pinned to version 1.86.1 and served by jsDelivr by default. For offline use, save that browser bundle as `standalone.js` and set `SCALAR_ASSET_DIR` to its containing directory. The request client calls this API directly without an external proxy.

The app factory lives in `src/app.ts`. Server startup and shutdown live in `src/server.ts`. Each feature has routes, controllers, schemas, and services. Repositories own Mongoose queries. Models are registered on one managed connection, with indexed IDs, customer/order lookups, unique retry keys, and a session expiry index. Environment values are parsed once and exported from `src/env.ts`. Both the server and account command load the workspace `.env`. Request schemas are shared by runtime validation and the OpenAPI contract in `src/openapi/spec.ts`.

## Temporary admin route

Use this route if you prefer HTTP to the account CLI for provisioning. Generate a random key locally.

```bash
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'
```

Put the generated value in `ADMIN_BOOTSTRAP_KEY` in `apps/api/.env`. Watch mode reloads the configuration. The route appears in Scalar only while configured. It takes an email and a password of 12–128 characters and always creates an admin. A successful request returns 201 with the account fields. Sign in afterward to get a bearer token.

For local setup, read the same bootstrap key and your chosen admin password into the shell without echoing either value.

```bash
printf 'Bootstrap key: '
read -rs BOOTSTRAP_KEY
printf '
Admin password: '
read -rs ADMIN_PASSWORD
printf '
'
ADMIN_PASSWORD="$ADMIN_PASSWORD" node -e 'process.stdout.write(JSON.stringify({
  email:"owner@example.test", password:process.env.ADMIN_PASSWORD
}))' | curl --fail-with-body http://127.0.0.1:4000/api/v1/auth/bootstrap/admin \
  -H "X-Admin-Bootstrap-Key: $BOOTSTRAP_KEY" \
  -H 'Content-Type: application/json' --data-binary @-
unset BOOTSTRAP_KEY ADMIN_PASSWORD
```

A missing or incorrect key returns 403. An existing email returns 409. Remove `ADMIN_BOOTSTRAP_KEY` and restart the API after setup. This unregisters the route and removes it from the published OpenAPI document. Accounts already created remain available. Use loopback during local setup and HTTPS if provisioning over a network. The CLI remains available after the route is disabled.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address. Set explicitly when deploying behind a proxy. |
| `PORT` | `4000` | API port. |
| `MONGODB_URI` | Required unless `DATABASE_PATH` is set | MongoDB or Atlas connection string. Include the database name in the URI or set `MONGODB_DB`. |
| `DATABASE_PATH` | Unset | Backward-compatible MongoDB URI when `MONGODB_URI` is unset. A filesystem path is rejected. |
| `MONGODB_DB` | URI or driver default | Optional override for the database name. |
| `TEST_MONGODB_URI` | Unset | Enables the opt-in repository integration test on a dedicated test deployment. |
| `SHOP_TIMEZONE` | `Asia/Kolkata` | IANA timezone for promised dates and overview totals. |
| `WEB_ORIGINS` | Empty | Comma-separated exact browser origins permitted by CORS, including scheme and port. Native clients do not need CORS. |
| `ENABLE_DOCS` | Enabled outside production | Set to `false` to disable `/docs` and `/openapi.json`, or `true` to enable explicitly. |
| `SCALAR_ASSET_DIR` | Unset | Serve the local Scalar browser bundle named `standalone.js`. |
| `ADMIN_BOOTSTRAP_KEY` | Unset | Temporarily enable admin provisioning over HTTP. Set a random 32–128 character URL-safe key. |

Use HTTPS for traffic outside local development. When using a proxy, enforce your access policy and per-client request limits there. The API also limits login attempts by direct peer address and bounds concurrent password verification per process. Use a database account scoped to this app’s database with permission to create collections and indexes. Keep MongoDB backups using your database provider’s tools. Existing SQLite files are left alone. Data from an older SQLite deployment needs a separate migration before it appears in MongoDB.

## Endpoint summary

All application routes are under `/api/v1`. Send an `Authorization: Bearer <token>` header on authenticated requests and `Content-Type: application/json` on requests with JSON bodies.

| Method and path | Role | Behavior |
| --- | --- | --- |
| `POST /auth/login` | Public | Exchanges email and password for an opaque token. An optional role must match the account. |
| `POST /auth/bootstrap/admin` | Temporary setup key | Provisions an admin. Only mounted and documented when enabled. |
| `GET /auth/me` | Authenticated | Reads the signed-in account. |
| `POST /auth/logout` | Authenticated | Revokes the token and returns 204. |
| `GET /customers` | Admin | Searches by name or phone and paginates by name and ID. |
| `POST /customers` | Admin | Creates a customer with `name`, `phone`, and `address`. |
| `GET /customers/{id}` | Admin | Reads a customer by UUID. |
| `GET /orders` | Admin or client | Searches and paginates accessible orders by fulfillment date and ID. |
| `POST /orders` | Admin | Creates an order with `customerId`, `fulfillmentDate`, and optional `notes`. |
| `GET /orders/{id}` | Admin or client | Returns one accessible order. |
| `PATCH /orders/{id}` | Admin | Accepts `{ "status": "in_progress" }` and applies a valid transition. |
| `GET /overview` | Admin | Returns customer count, open and overdue orders, due-this-week count, and upcoming orders. |

### Account and order rules

- Passwords are hashed with scrypt. Sessions expire after 12 hours, and MongoDB stores the hash of each session token. The current admin app keeps tokens in memory and requires a new sign-in after a full restart.
- Walk-in customers can exist without login accounts. To provision a client locally, pipe a password to `npm run api:account -- client customer@example.test CUSTOMER_UUID`. Each client account is linked to one existing customer. Client reads omit internal notes and admin-only details. Accessing someone else's order returns 404.
- New orders start at `received`. They advance through `in_progress`, `ready`, and `collected`. Repeating the current status succeeds. Skipping stages or moving backward returns 409.
- Fulfillment dates use `YYYY-MM-DD`. Overdue means an uncollected order has a fulfillment date before today in the shop timezone. The dashboard week runs Monday through Sunday. Order numbers are unique. A failed or concurrent creation can leave a gap in the sequence. Upcoming orders exclude past dates and are limited to ten.
- List queries accept `page` and `pageSize`, defaulting to 1 and 20. Page size is capped at 100. Empty results return `items: []` and pagination metadata.
- For create retries, send an `Idempotency-Key` containing 8–128 letters, digits, hyphens, or underscores. Reuse it for the same request. The API returns the existing record for a matching retry within 24 hours. Reusing the key with a different request returns 409.
- Errors use `{ "error": { "code": "...", "message": "...", "fields": [...] } }`. The optional `fields` array carries field-level validation messages. Mobile clients can translate based on the stable code and field name.

### Local walkthrough

Sign in with an admin account and use its token in the following examples. Replace `CUSTOMER_UUID` with the customer ID from the first response.

```bash
curl --fail-with-body http://127.0.0.1:4000/api/v1/customers \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: dev-customer-001' \
  -d '{"name":"Example Customer","phone":"+91 00000 00000","address":"Example area, Jaipur"}'

curl --fail-with-body http://127.0.0.1:4000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: dev-order-001' \
  -d '{"customerId":"CUSTOMER_UUID","fulfillmentDate":"2026-12-20","notes":"Example fitting note"}'

curl --fail-with-body http://127.0.0.1:4000/api/v1/overview \
  -H "Authorization: Bearer $TOKEN"
```

## Verification

```bash
npm run typecheck
npm test --workspace @threadline/api
npm run api:build
```

The default suite exercises the Express pipeline with in-memory test repositories, validates the Mongoose models and indexes, and covers account ownership, sessions, malformed requests, retry keys, status changes, and shop-timezone calculations. The docs tests check the Scalar initializer, validate the published request and response schemas and examples, and compare them with live handler responses.

To test real persistence and concurrent create retries, point the suite at a dedicated MongoDB test deployment. It creates and drops a randomly named test database. The script only uses the test URI for this run.

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test --workspace @threadline/api
```

## Deploying to Vercel

1. Create a Vercel project pointing at this repository and set the **Root Directory** to `apps/api`.
2. Configure the required environment variables in Vercel (at minimum `MONGODB_URI`, and optionally `ENABLE_DOCS=true`, `CORS_ORIGINS`, `SHOP_TIMEZONE`, and `ADMIN_BOOTSTRAP_KEY`).
3. Deploy — `apps/api/vercel.json` routes all incoming requests (`/(.*)`) to `apps/api/api/index.ts`, which reuses the MongoDB connection and Express app across warm serverless invocations.

For customer push notifications, add `FIREBASE_SERVICE_ACCOUNT_JSON` to the Vercel project environment variables. Its value must be the complete service account JSON as a single line, including the outer braces; do not wrap it in shell quotes in the Vercel dashboard. Keep the `\n` escapes in the private key. You can generate the value from a downloaded Firebase service account file with `node -e 'console.log(JSON.stringify(require(process.argv[1])))' /absolute/path/to/service-account.json`. Copy the output directly to Vercel and redeploy. Treat that output as a secret.

For local development, use `FIREBASE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'` with the complete JSON on one line, or set `FIREBASE_SERVICE_ACCOUNT_PATH` to the path of the JSON file. The path option requires the file to exist on the API server and is not suitable for a local file on Vercel. The API sends status-change notifications on Vercel, but its local process timer for daily reminders does not run reliably in a serverless deployment; a scheduler is required for those reminders.

To include saved order images in notifications, set `PUBLIC_API_URL` to the public API origin, such as `https://your-project.vercel.app` (without `/api/v1`), and set `PUSH_MEDIA_SECRET` to a long random secret in Vercel. Redeploy after changing environment variables. Orders without an image still produce a text notification.
