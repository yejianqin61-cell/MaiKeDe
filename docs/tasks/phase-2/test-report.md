# Phase 2 Test & Verification Report

- **Commit under test**: `59a000f` (`feat(storefront): integrate R-4 reviews and Q&A on product detail page`)
- **Date**: 2026-12-06
- **Environment**:
  - Storefront: `http://localhost:8000` (Next.js production build)
  - Backend: `http://localhost:9100` (Medusa server + Admin at `/app`)
  - E2E Runner: `@playwright/test` (`chromium`, `workers: 1`, `fullyParallel: false`)

## 1. Existing E2E Regression Suite (`maikede-e2e`)

Executed prior to adding the R-4 spec to confirm zero regressions across Phase A & Phase B1 flows after integrating R-4 into the storefront.

- **Command**: `E2E_ADMIN_EMAIL=e2e-admin@maikede.local E2E_ADMIN_PASSWORD=e2e-admin-pass npx playwright test` (in `maikede-e2e`)
- **Result**: **PASS** (exit code `0`)
- **Summary**: `9 passed` (`0` failed, `0` skipped; duration `1.1m`)

| # | Spec | Test Case | Status | Duration | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `tests/catalog-b1.spec.ts:100:3` | `用例 1：Store API 里 Workwear/Jackets 父子关系可查，样品归属子类目` | **PASS** | `150ms` | `Workwear` (`pcat_01M959K7XNW85FARH6T4EW8V9Z`) > `Jackets` (`pcat_01M959K7YE9Q1JJ06Z1R368PZ5`), product `prod_01M959MN19BXXHY3PH89ZJVTVG`. |
| 2 | `tests/catalog-b1.spec.ts:128:3` | `用例 1b：Store API 里样品只有 MKD-CAT-M / MKD-CAT-L 两个规格` | **PASS** | `69ms` | Verified `MKD-CAT-M` and `MKD-CAT-L` variants only. |
| 3 | `tests/catalog-b1.spec.ts:153:3` | `用例 2+3：详情页 en/zh 描述逐字一致，M 与 L 分别加购且规格正确` | **PASS** | `7.1s` | Added `MKD-CAT-M` and `MKD-CAT-L`; cart showed `Variant: L \| Variant: M`. |
| 4 | `tests/catalog-b1.spec.ts:232:3` | `用例 2b：切到中文后描述变成「轻量样品外套。」，标题不变` | **PASS** | `5.4s` | Verified ZH description switching and unchanged title. |
| 5 | `tests/checkout-admin.spec.ts:68:1` | `主链路：加购 → 结算 → Manual Payment 下单成功 → Admin 订单详情可见` | **PASS** | `27.9s` | Placed order `order_01M95AZFP1KFNKKVX0J3KWE8CY` (`display_id=3`) via `Manual Payment` (`paypal options=0`); verified in Medusa Admin. |
| 6 | `tests/checkout-admin.spec.ts:163:1` | `补缺验证：/dk 欧洲区详情页显示 EUR 价格且加购按钮可用` | **PASS** | `3.9s` | Verified `/dk` EUR pricing and enabled add-to-cart button. |
| 7 | `tests/home-i18n.spec.ts:23:3` | `英文首页展示测试商品；切到中文后 UI 文案变中文；切回英文恢复` | **PASS** | `5.7s` | Verified EN/ZH homepage switching and test product rendering. |
| 8 | `tests/home-i18n.spec.ts:48:3` | `详情页中英切换：说明文案随语言变化，商品标题不变` | **PASS** | `4.1s` | Verified EN/ZH detail page switching and unchanged title. |
| 9 | `tests/order-regression.spec.ts:21:1` | `Phase A 回归：样品加购 → 结算 → Manual Payment 下单成功（不含 Admin 核对）` | **PASS** | `9.7s` | Placed order `order_01M95B0RA9SCKVPF87355BM4FN` for `MKD-CAT-M`. |

## 2. R-4 Reviews & Q&A Verification (`tests/r4-reviews-qa.spec.ts`)

Added `maikede-e2e/tests/r4-reviews-qa.spec.ts` covering R-4 Store API endpoints and storefront rendering on `http://localhost:8000/us/products/maikede-catalog-sample`.

- **Command**: `npx playwright test tests/r4-reviews-qa.spec.ts` (in `maikede-e2e`)
- **Result**: **FAIL** (exit code `1` — `1 passed`, `1 failed`; duration `5.1s`)
- **R-4 Sign-off Status**: **BLOCKED / NOT SIGNED OFF** due to backend module link cardinality defect discovered during multi-question testing.

### Per-Test Breakdown

| # | Test Case | Status | Duration | Observations |
| --- | --- | --- | --- | --- |
| 1 | `API: GET /store/products/:id/reviews, POST /store/questions, GET /store/questions?product_id=:id` | **PASS** | `439ms` | Verified `prod_01M959MN19BXXHY3PH89ZJVTVG`: publishable key enforcement (`400` when missing), `GET /reviews` (`200`, `average_rating: null`, `count: 0`, `flagged_count: 0`, no PII), unauth `POST /reviews` (`401`), forged `asker_id` rejected (`400`), 1st `POST /store/questions` (`201`, `pque_01M95B3SDXKQ0M28QKCD7HX6JM`, `status: "published"`), and `GET /store/questions?product_id=:id` (`200`, returned question without `asker_id`/`email`). |
| 2 | `UI: Product detail page renders Reviews & Q&A and allows submitting a question` | **FAIL** | `3.1s` | Storefront rendered `[data-testid="product-reviews-qa-section"]`, Reviews form, Q&A form, and persisted question `pque_01M95B3SDXKQ0M28QKCD7HX6JM`; unauthenticated review submission returned `401` and rendered `[data-testid="review-error"]` (`Unauthorized`). **Failed** when submitting a 2nd question via UI (`POST /store/questions`): backend returned HTTP **`400`** (`Cannot create multiple links between 'review' and 'product'`). |

### Defect Details

- **Error**: `HTTP 400` — `Cannot create multiple links between 'review' and 'product'` on the 2nd `POST /store/questions` for `prod_01M959MN19BXXHY3PH89ZJVTVG`.
- **Root Cause (Read-Only Inspection)**:
  - `maikede-backend/apps/backend/src/links/product-question-product.ts` defines:
    ```ts
    export default defineLink(
      { linkable: ReviewModule.linkable.productQuestion, field: "product_id" },
      ProductModule.linkable.product
    )
    ```
    without `isList: true` on `ReviewModule.linkable.productQuestion`. Medusa 2 defaults `isList` to `false` (1:1 relation), so only a single question can ever be linked to a given product.
  - The same missing `isList: true` pattern is present in:
    - `maikede-backend/apps/backend/src/links/review-product.ts` (limits each product to 1 review)
    - `maikede-backend/apps/backend/src/links/review-customer.ts` (limits each customer to 1 review total across all products)
- **Required Fix (Backend)**: Add `isList: true` to the `review` / `productQuestion` side of these `defineLink` definitions and sync/migrate as needed, then restart the backend and re-run `npx playwright test tests/r4-reviews-qa.spec.ts`.

### Direct Store API Probe Output (for Reference)

- `GET /store/products/prod_01M959MN19BXXHY3PH89ZJVTVG/reviews` → `200 OK`:
  ```json
  {"reviews":[],"count":0,"limit":10,"offset":0,"average_rating":null,"flagged_count":0}
  ```
- `GET /store/questions?product_id=prod_01M959MN19BXXHY3PH89ZJVTVG` → `200 OK`:
  ```json
  {
    "questions": [
      {
        "id": "pque_01M95B3SDXKQ0M28QKCD7HX6JM",
        "product_id": "prod_01M959MN19BXXHY3PH89ZJVTVG",
        "question": "E2E API Question 1796549502369-928: Is the jacket machine washable?",
        "answer": null,
        "answered_at": null,
        "verified_purchase": false,
        "created_at": "2026-12-06T09:31:42.397Z"
      }
    ]
  }
  ```

## 3. Remaining Unverified R-4 Items

The following R-4 acceptance scenarios remain untested in this pass (requiring an authenticated customer account with a completed order and the link-cardinality fix above):
- Authenticated verified-buyer review creation (`POST /store/products/:id/reviews` returning `201`) and UI review list rendering + average rating update.
- Duplicate review rejection, unpurchased-product review rejection, review image validation/upload/readback (`POST /store/products/:id/reviews/images`), and low-rating (`<= 2`) `flagged` / `flagged_count` behavior.
