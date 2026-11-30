<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Medusa
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/master/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
    <a href="https://www.producthunt.com/posts/medusa"><img src="https://img.shields.io/badge/Product%20Hunt-%231%20Product%20of%20the%20Day-%23DA552E" alt="Product Hunt"></a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow @medusajs" alt="Follow @medusajs" />
  </a>
</p>

## Store API configuration (Phase A)

The storefront talks to this backend's Store API (`/store/*`) using a publishable API key, which is linked to a sales channel. Local dev values, seeded by `src/migration-scripts/initial-data-seed.ts` and `src/migration-scripts/us-region-store-api.ts`:

| Setting | Value |
| --- | --- |
| Sales channel | `Default Sales Channel` |
| Publishable API key | `Default Publishable API Key` — send as the `x-publishable-api-key` header on every Store API request |
| Regions | `Europe` (eur) and `United States` (usd) — pass the right `region_id` to `POST /store/carts` |

The seeded bilingual test product `maikede-test-product` (variant `MKD-TEST-001`) is priced in
**both** `usd` (19.99) and `eur` (19.99) — the EUR price is added by
`src/migration-scripts/test-product-eur-price.ts`, an idempotent script that runs with
`npx medusa db:migrate` — so both the default `Europe` region and the `United States` region
can add it to a cart and check out (frontend-02 feedback gap).

Look up the current key's token and region IDs (they are generated per-database, so don't hardcode them in frontend code):

```bash
curl -s http://localhost:9100/admin/api-keys?type=publishable -H "Authorization: Bearer $ADMIN_TOKEN"
curl -s http://localhost:9100/admin/regions -H "Authorization: Bearer $ADMIN_TOKEN"
```

Store API checkout flow, exercised end-to-end in `integration-tests/http/store-cart-checkout.spec.ts` and manually via curl:

1. `POST /store/carts` with `region_id` → cart
2. `POST /store/carts/:id/line-items` with `variant_id` + `quantity`
3. `POST /store/carts/:id` with `email` + `shipping_address`
4. `GET /store/shipping-options?cart_id=:id`, then `POST /store/carts/:id/shipping-methods` with `option_id`
5. `POST /store/payment-collections` with `cart_id`, then `POST /store/payment-collections/:id/payment-sessions` with `provider_id: "pp_system_default"` (or `provider_id: "pp_paypal_sandbox"` once PayPal Sandbox credentials are configured — see below)
6. `POST /store/carts/:id/complete` → order

Every request above needs the `x-publishable-api-key` header.

## Local development

Prerequisites: Node >= 22.23.4 and the local Postgres referenced by `DATABASE_URL` in `.env`
(see `.env.template`). `PORT=9100` in `.env` is what the storefront expects.

```bash
# from maikede-backend/ (npm workspaces install everything at once)
npm install

# start the backend (Medusa dev server) on http://localhost:9100
cd apps/backend
npm run dev
# health check
curl -s http://localhost:9100/health
```

`npx medusa db:migrate` applies core migrations and then runs every script in
`src/migration-scripts/` (all of them are idempotent, so re-running is a no-op). That is where
the sales channel, publishable key, regions, shipping options, inventory and the test product
fixtures come from.

Tests:

```bash
cd apps/backend
npm run test:unit                # PayPal provider unit tests (mocked HTTP, no credentials needed)
npm run test:integration:http    # Store API cart → payment session → order integration test
```

## Admin dashboard (local dev login)

The Medusa Admin is served by the same backend at http://localhost:9100/app, and the admin
user lives in **the database that backend connects to** — `DATABASE_URL` in
`apps/backend/.env` (local dev: `postgres://…@127.0.0.1:55435/medusa_maikede`). A user
created against a different database, or before the dev database was recreated, is simply
not in this one.

### 1. Create the local dev admin

```bash
cd apps/backend          # the CLI reads apps/backend/.env, so run it from this folder
npx medusa user -e dev-admin@maikede.local -p MaikedeDev2026!
```

A first run prints `User created successfully.` These credentials are **local development
only** — never reuse them anywhere real.

The command only creates. Running it again for an existing email fails with
`User with email: dev-admin@maikede.local, already exists.` and does **not** change the
password of that account.

### 2. Verify the account before you rely on it

Sign-in is an ordinary API call, so it can be checked without opening the dashboard:

```bash
curl -s -X POST http://localhost:9100/auth/user/emailpass \
  -H 'Content-Type: application/json' \
  -d '{"email":"dev-admin@maikede.local","password":"MaikedeDev2026!"}'
```

- HTTP 200 and `{"token":"…"}` → this database has the account with exactly this password.
  Confirm it is a usable admin user:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:9100/admin/users/me \
  -H "Authorization: Bearer <token from the previous call>"      # expect: 200
```

- HTTP 401 `{"type":"unauthorized","message":"Invalid email or password"}` → either no user
  with that email in this database, or a different password. Do not document, hand out or
  sign in with the account until this call returns a token; use step 3.

Only after step 2 passes, open http://localhost:9100/app and sign in with
`dev-admin@maikede.local` / `MaikedeDev2026!` (Admin → Orders, Settings → Users).

### 3. Reset a password you no longer know (local dev only)

`npx medusa user` cannot change an existing password. To get back to a known one, remove the
dev user and re-run step 1. The user row, its `emailpass` credential and the auth identity
are three linked rows; delete them together against the same `DATABASE_URL` (`psql` is not
installed on this machine by default — use any Postgres client such as pgAdmin, DBeaver or
TablePlus pointed at `127.0.0.1:55435`, or a one-off `node` script with the repo's `pg`):

```sql
BEGIN;
CREATE TEMP TABLE _reset_target ON COMMIT DROP AS
  SELECT u.id AS user_id, p.auth_identity_id AS auth_id
  FROM "user" u
  LEFT JOIN provider_identity p ON p.entity_id = u.email
  WHERE u.email = 'dev-admin@maikede.local';
DELETE FROM user_rbac_role    WHERE user_id          IN (SELECT user_id FROM _reset_target);
DELETE FROM "user"            WHERE id               IN (SELECT user_id FROM _reset_target);
DELETE FROM provider_identity WHERE auth_identity_id IN (SELECT auth_id FROM _reset_target);
DELETE FROM auth_identity     WHERE id               IN (SELECT auth_id FROM _reset_target);
COMMIT;
```

Then repeat step 1 (`User created successfully.`) and step 2 (expect a token). If you already
have a working admin, the same reset can be done from the dashboard instead — Settings →
Users → open the user → delete — and then step 1 again.

**Checked on this machine, 2026-11-30** (Medusa 2.23.1, database `medusa_maikede` on
`127.0.0.1:55435`): step 1 printed `User created successfully.`; step 2 returned HTTP 200
with a token and `/admin/users/me` returned 200; the step 3 SQL removed the `user`,
`provider_identity` and `auth_identity` rows of a scratch account and its sign-in then
returned 401; the same delete on `dev-admin@maikede.local` followed by step 1 re-created the
account and step 2 then returned 200. Before that reset, `dev-admin@maikede.local` did
**not** sign in (401 `Invalid email or password`) although a row for it existed — it had been
created earlier with a different password, which is exactly the state step 2 catches.

## PayPal Sandbox payment provider (backend-03)

**Registered provider id: `pp_paypal_sandbox`** (Medusa builds it as `pp_{identifier}_{id}` —
identifier `paypal`, config id `sandbox`). Storefronts request it exactly like
`pp_system_default`: `POST /store/payment-collections/:id/payment-sessions` with
`provider_id: "pp_paypal_sandbox"`.

**Selection (checked 2026-11-29):** Medusa v2 ships no official PayPal plugin —
`@medusajs/payment-paypal` does not exist on npm and the v1 `medusa-payment-paypal` only
supports Medusa v1. Community candidates found on npm: `@alphabite/medusa-paypal` 0.2.6 (0.x,
~3.7k downloads/month, several diverging forks fixing shipping-address problems),
`@easypayment/medusa-payment-paypal` 1.3.13 (commercial bundle that also ships card fields —
outside the Phase A boundary of "PayPal only, no credit cards") and
`@rsc-labs/medusa-paypal-payment` 0.0.2 (very early, stale). None is pinned and reviewed
against Medusa 2.23.1's `AbstractPaymentProvider`, so per the task spec we implemented a
**thin in-repo provider** at `src/modules/paypal/` on the PayPal REST Orders v2 API:
**zero new dependencies** (Node's built-in `fetch`), full first-party mock unit tests, and no
third-party payment code in the checkout path. Per proposal §06 no card number or PayPal
account password is ever stored — the payment session `data` only carries PayPal order /
capture ids and public status fields.

**Getting Sandbox credentials:** log in at
https://developer.paypal.com/dashboard/applications/sandbox → *Create App* (App Type:
Merchant) → copy the **Client ID** and **Secret**. Then put them in `apps/backend/.env`
(never commit them; `.env.template` only lists the variable names):

| Variable | Meaning |
| --- | --- |
| `PAYPAL_CLIENT_ID` | Sandbox app client id |
| `PAYPAL_CLIENT_SECRET` | Sandbox app secret |
| `PAYPAL_ENVIRONMENT` | `sandbox` (default) or `live` |
| `PAYPAL_RETURN_URL` / `PAYPAL_CANCEL_URL` | required for the storefront redirect flow; for local US checkout use `http://localhost:8001/us/checkout?paypal=return` and `http://localhost:8001/us/checkout?paypal=cancel` |

**Safe degradation:** without credentials the backend boots normally, `pp_system_default`
checkout and all existing tests keep passing, and only sessions created against
`pp_paypal_sandbox` fail fast with a clear "not configured" error.
`src/migration-scripts/paypal-region-enable.ts` links `pp_paypal_sandbox` to every region as
part of `npx medusa db:migrate` (idempotent), so once credentials are set the provider is
immediately selectable at checkout; until then asking for it returns an `invalid_data` error
naming the missing `PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET`.

**Flow (redirect approval):** `initiatePayment` creates a PayPal order (intent `CAPTURE`) and
returns `{ id, status, approve_url, amount, currency_code, environment }` in the session data;
the storefront sends the buyer to `approve_url`; on cart completion `authorizePayment`
re-checks the order, captures it when `APPROVED`, and reports
`authorized` / `pending` / `canceled` / `error`; `capturePayment` is a safe no-op after
authorize; `refundPayment` refunds against the stored capture id (原路返回);
`cancelPayment` only voids un-captured orders.
The storefront checks that PayPal's returned `token` matches the active cart's
PayPal order id before calling cart completion. The backend still determines
whether PayPal approved the payment; the return URL alone proves nothing.

**Pending until real Sandbox credentials arrive (Phase A close-out checklist):**
1. Put real Sandbox Client ID/Secret in `.env`, restart, and confirm `pp_paypal_sandbox`
   appears in the store payment providers list.
2. Complete one checkout in the storefront with a Sandbox buyer account (approve on PayPal,
   place order) and confirm the order shows a captured payment in Admin.
3. Refund that order from Admin and confirm the payment shows as refunded and the money
   arrives back on the Sandbox buyer account.
4. Decide webhook wiring for `CHECKOUT.ORDER.APPROVED` / `PAYMENT.CAPTURE.*`:
   `getWebhookActionAndData` currently answers `not_supported` because PayPal webhooks do not
   carry the Medusa payment session id — correlation needs a `custom_id` ↔ session pass.

## Compatibility

This starter is compatible with versions >= 2 of `@medusajs/medusa`. 

## Getting Started

Visit the [Quickstart Guide](https://docs.medusajs.com/learn/installation) to set up a server.

Visit the [Docs](https://docs.medusajs.com/learn/installation#get-started) to learn more about our system requirements.

## What is Medusa

Medusa is a set of commerce modules and tools that allow you to build rich, reliable, and performant commerce applications without reinventing core commerce logic. The modules can be customized and extended to build advanced ecommerce stores, marketplaces, or any product that needs foundational commerce primitives. All modules are open-source and freely available on npm.

Learn more about [Medusa’s architecture](https://docs.medusajs.com/learn/introduction/architecture) and [commerce modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules) in the Docs.

## Community & Contributions

The community and core team are available in [GitHub Discussions](https://github.com/medusajs/medusa/discussions), where you can get help from the team and other developers. Join our [Discord server](https://discord.com/invite/xpCwq3Kfn8) to chat with other community members.

## Other channels

- [GitHub Issues](https://github.com/medusajs/medusa/issues)
- [Twitter](https://twitter.com/medusajs)
- [LinkedIn](https://www.linkedin.com/company/medusajs)
- [Medusa Blog](https://medusajs.com/blog/)
