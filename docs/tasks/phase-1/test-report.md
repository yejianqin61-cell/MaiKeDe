# Phase 1 Baseline Test & Verification Report

- **Commit verified**: `5731487` (`fix(build): ensure backend and storefront production builds pass`)
- **Date**: 2026-12-06

## 1. Backend Unit Tests

- **Command**: `npm run test:unit` (in `maikede-backend/apps/backend`)
- **Result**: **PASS** (exit code `0`)
- **Summary**: `3 passed, 3 total` test suites; `69 passed, 69 total` tests; `0` snapshots; duration `5.863 s`.
- **Suites**:
  - `src/modules/paypal/__tests__/paypal-payment-provider.unit.spec.ts`
  - `src/lib/__tests__/review-input.unit.spec.ts`
  - `src/lib/__tests__/certification-gate.unit.spec.ts`

## 2. TypeScript Typecheck

| Workspace | Command | Result | Errors |
| --- | --- | --- | --- |
| `maikede-backend` | `npx tsc --noEmit -p apps/backend/tsconfig.json` | **PASS** (exit code `0`) | 0 |
| `maikede-storefront` | `npx tsc --noEmit` | **PASS** (exit code `0`) | 0 |

## 3. E2E Suite Inspection (`maikede-e2e`)

`maikede-e2e` is a standalone Playwright (`@playwright/test` 1.65.1) project targeting Chromium (`workers: 1`, `fullyParallel: false`).

### Existing E2E Specs

| Spec File | Coverage |
| --- | --- |
| `tests/home-i18n.spec.ts` | 2 tests: Homepage EN/ZH language switching (`Menu → Language → Chinese/English`) and bilingual product title rendering; product detail page EN/ZH caption switching on `maikede-test-product`. |
| `tests/checkout-admin.spec.ts` | 2 tests (serial): US checkout main tracer (`maikede-test-product` add-to-cart → cart → address/delivery → `Manual Payment` → order confirmation → Medusa Admin login & order list/detail check); `/dk` EUR region price (`€19.99`) and add-to-cart verification. |
| `tests/catalog-b1.spec.ts` | 3 tests: Store API verification of `Workwear` → `Jackets` category hierarchy and `maikede-catalog-sample` variants (`MKD-CAT-M`, `MKD-CAT-L`) + `metadata.description_en`/`description_zh`; browser verification of M/L variant selection, cart line items, and EN/ZH description switching. |
| `tests/order-regression.spec.ts` | 1 test: Phase A checkout regression using `maikede-catalog-sample` (`M` variant → cart → checkout → `Manual Payment` → order confirmation, without Medusa Admin verification). |

Support utilities live in `tests/support/env.ts`.

### Environment Needed to Run E2E

1. **PostgreSQL (and Redis per `.env.template`)**: Running database configured via `DATABASE_URL` in `maikede-backend/apps/backend/.env`, with `npx medusa db:migrate` executed (applies core migrations and idempotent `src/migration-scripts/` seeds for regions, sales channel, publishable API key, shipping options, `maikede-test-product`, and `maikede-catalog-sample`).
2. **Running Backend & Admin**: `maikede-backend/apps/backend` (`npm run dev` or production start) listening on `http://localhost:9100` (Admin at `/app`; override with `E2E_BACKEND_URL` / `E2E_ADMIN_URL`).
3. **Running Storefront**: `maikede-storefront` listening on `http://localhost:8000` (override with `E2E_STORE_URL` / `PLAYWRIGHT_BASE_URL`), configured with `NEXT_PUBLIC_MEDUSA_BACKEND_URL` and `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.
4. **Credentials & Config**:
   - `E2E_ADMIN_EMAIL` (defaults to `e2e-admin@maikede.local`) and `E2E_ADMIN_PASSWORD` (required env var with no default; needed by `checkout-admin.spec.ts`).
   - `E2E_PUBLISHABLE_KEY` env var or `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `maikede-storefront/.env.local` (needed by `catalog-b1.spec.ts` Store API checks).
5. **Playwright Runtime**: `npm install` and Chromium browser binaries installed in `maikede-e2e`.

**Current VM Status**: Not executed in this baseline pass because PostgreSQL (ports 5432/55435), backend (`9100`), and storefront (`8000`) are not running, `apps/backend/.env` and `maikede-storefront/.env.local` are not provisioned, and `maikede-e2e/node_modules` is not installed.
