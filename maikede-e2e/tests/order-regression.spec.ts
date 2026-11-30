import { test, expect } from "@playwright/test"

import {
  BUYER_EMAIL,
  CATALOG_HANDLE,
  CATALOG_SKU_M,
  CATALOG_TITLE,
  COUNTRY_CODE,
  shotB1,
} from "./support/env"

/**
 * Phase A 回归（B1 任务用例 4 的一部分）：老的「详情页 → 加购 → 购物车 → 结算 →
 * 配送 → Manual Payment 下单 → 成功页」链路在 B1 样品加入后仍然可用。
 *
 * 与 `checkout-admin.spec.ts` 的主链路区别：**不登录 Medusa Admin**。
 * Admin 订单详情核对需要本机 Admin 密码（`E2E_ADMIN_PASSWORD`，仓库里没有默认值），
 * 按用户「需要凭证的部分往后安排」的要求本轮不跑，因此这里只签到下单成功页为止，
 * 不伪造 Admin 端证据。Admin 端的 4/4 结论仍以 Phase A 记录（2026-11-30 02:03）为准。
 */
test("Phase A 回归：样品加购 → 结算 → Manual Payment 下单成功（不含 Admin 核对）", async ({
  page,
}) => {
  // 1. 详情页选 M 并加购
  await page.goto(`/${COUNTRY_CODE}/products/${CATALOG_HANDLE}`, {
    waitUntil: "domcontentloaded",
  })
  const addButton = page.getByTestId("add-product-button")
  await page
    .getByTestId("option-button")
    .filter({ hasText: new RegExp(`^M$`) })
    .click()
  await expect(addButton).toBeEnabled()
  await addButton.click()
  await expect(addButton).toBeEnabled({ timeout: 30_000 })

  // 2. 购物车
  await page.goto(`/${COUNTRY_CODE}/cart`, { waitUntil: "domcontentloaded" })
  const row = page.getByTestId("product-row").first()
  await expect(row.getByTestId("product-title")).toHaveText(CATALOG_TITLE)
  await expect(row.getByTestId("product-variant")).toHaveText("Variant: M")

  // 3. 结算：地址
  await page.getByTestId("checkout-button").click()
  await expect(page).toHaveURL(/\/checkout/)
  await page.getByTestId("shipping-first-name-input").fill("Test")
  await page.getByTestId("shipping-last-name-input").fill("Buyer")
  await page.getByTestId("shipping-address-input").fill("1 Test Street")
  await page.getByTestId("shipping-postal-code-input").fill("10001")
  await page.getByTestId("shipping-city-input").fill("New York")
  await expect(page.getByTestId("shipping-country-select")).toBeVisible()
  await page.getByTestId("shipping-email-input").fill(BUYER_EMAIL)
  await page.getByTestId("shipping-phone-input").fill("12345678")
  await page.getByTestId("submit-address-button").click()

  // 4. 配送方式
  await page.getByTestId("delivery-option-radio").first().click()
  await page.getByTestId("submit-delivery-option-button").click()

  // 5. 支付方式：只选 Manual Payment（PayPal 真实支付需要凭证，本轮不做）
  const manualOption = page.getByRole("radio", { name: /Manual Payment/i })
  await expect(manualOption).toBeVisible()
  await manualOption.click()
  await page.getByTestId("submit-payment-button").click()

  // 6. 下单
  await expect(page.getByTestId("submit-order-button")).toBeVisible()
  await page.getByTestId("submit-order-button").click()
  await expect(page).toHaveURL(/\/order\/.+\/confirmed/, { timeout: 60_000 })
  await expect(page.getByTestId("order-complete-container")).toBeVisible()
  await shotB1(page, "b1-06-order-confirmed.png")

  const segments = new URL(page.url()).pathname.split("/").filter(Boolean)
  // /{countryCode}/order/{order_id}/confirmed
  const orderId = segments[2]
  expect(orderId).toMatch(/^order_/)
  console.log(
    `[evidence] Phase A regression placed order id=${orderId} for ${CATALOG_SKU_M}`
  )
})