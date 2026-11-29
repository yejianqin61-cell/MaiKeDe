import { test, expect, type Page } from "@playwright/test"

import {
  ADMIN_EMAIL,
  ADMIN_URL,
  BUYER_EMAIL,
  COUNTRY_CODE,
  PRODUCT_HANDLE,
  PRODUCT_TITLE,
  requireAdminPassword,
  shot,
} from "./support/env"

/**
 * Phase A tracer (docs/tasks/phase-a/test-01-e2e-tracer.md):
 * 详情页加购 → 购物车 → 结算填地址/选配送 → Manual Payment 下单 → 成功页
 * → Medusa Admin 订单详情核对。
 *
 * PayPal Sandbox 还没有真实凭证：本次 tracer 用 Manual Payment 走通下单，
 * 不伪造 PayPal 支付成功（见 acceptance.md 遗留项）。
 *
 * Admin 密码只从环境变量 E2E_ADMIN_PASSWORD 读取（源码无默认值），缺失时用例立即报错。
 */
test.describe.configure({ mode: "serial" })

const detailTitle = (page: Page) =>
  page.getByTestId("product-container").getByTestId("product-title")

const addToCart = async (page: Page) => {
  const addButton = page.getByTestId("add-product-button")
  await expect(addButton).toBeEnabled()
  await addButton.click()
  // 加购是 server action：按钮重新可用 = 请求已返回
  await expect(addButton).toBeEnabled({ timeout: 30_000 })
}

const fillAddress = async (page: Page) => {
  await page.getByTestId("shipping-first-name-input").fill("Test")
  await page.getByTestId("shipping-last-name-input").fill("Buyer")
  await page.getByTestId("shipping-address-input").fill("1 Test Street")
  await page.getByTestId("shipping-postal-code-input").fill("10001")
  await page.getByTestId("shipping-city-input").fill("New York")
  await expect(page.getByTestId("shipping-country-select")).toBeVisible()
  await page.getByTestId("shipping-email-input").fill(BUYER_EMAIL)
  await page.getByTestId("shipping-phone-input").fill("12345678")
}

const loginToAdmin = async (page: Page, password: string) => {
  const emailInput = page.locator('input[name="email"]')
  await page.goto(`${ADMIN_URL}/login`, { waitUntil: "domcontentloaded" })
  // Medusa Admin 是 Vite 开发服务器渲染的 SPA：后端重启/依赖预构建之后，
  // 首次加载的页面可能引用已失效的 deps chunk（Vite 返回 504），SPA 落到
  // error boundary 而不是登录表单。这种情况刷新一次就能拿到新的模块图。
  const rendered = await emailInput
    .first()
    .isVisible({ timeout: 45_000 })
    .catch(() => false)
  if (!rendered) {
    await page.reload({ waitUntil: "domcontentloaded" })
  }
  await emailInput.fill(ADMIN_EMAIL)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 })
  await expect(page.locator('input[name="email"]')).toHaveCount(0)
}

test("主链路：加购 → 结算 → Manual Payment 下单成功 → Admin 订单详情可见", async ({
  page,
}) => {
  // 先取密码：未提供环境变量时立刻报错，不白跑一遍结算
  const adminPassword = requireAdminPassword()

  // 1. 商品详情页
  await page.goto(`/${COUNTRY_CODE}/products/${PRODUCT_HANDLE}`, {
    waitUntil: "domcontentloaded",
  })
  await expect(detailTitle(page)).toHaveText(PRODUCT_TITLE)
  await expect(page.getByTestId("add-product-button")).toBeEnabled()
  await shot(page, "05-product-detail-us.png")

  // 2. 加购
  await addToCart(page)

  // 3. 购物车页能看到商品
  await page.goto(`/${COUNTRY_CODE}/cart`, { waitUntil: "domcontentloaded" })
  const cartRow = page.getByTestId("product-row").first()
  await expect(cartRow).toContainText(PRODUCT_TITLE)
  await expect(page.getByTestId("checkout-button")).toBeVisible()
  await shot(page, "06-cart.png")

  // 4. 结算页：收货地址
  await page.getByTestId("checkout-button").click()
  await expect(page).toHaveURL(/\/checkout/)
  await fillAddress(page)
  await shot(page, "07-checkout-address.png")
  await page.getByTestId("submit-address-button").click()

  // 5. 配送方式
  await page.getByTestId("delivery-option-radio").first().click()
  await page.getByTestId("submit-delivery-option-button").click()

  // 6. 支付方式：确认 Manual Payment 可选并选中（PayPal 未配凭证，不选）
  const manualOption = page.getByRole("radio", { name: /Manual Payment/i })
  await expect(manualOption).toBeVisible()
  const paypalOptionCount = await page
    .getByRole("radio", { name: /paypal/i })
    .count()
  console.log(
    `[evidence] payment methods on checkout: Manual Payment available, paypal options=${paypalOptionCount}`
  )
  await manualOption.click()
  await shot(page, "08-checkout-payment.png")
  await page.getByTestId("submit-payment-button").click()

  // 7. 复核并下单
  await expect(page.getByTestId("submit-order-button")).toBeVisible()
  await page.getByTestId("submit-order-button").click()
  await expect(page).toHaveURL(/\/order\/.+\/confirmed/, { timeout: 60_000 })
  await expect(page.getByTestId("order-complete-container")).toBeVisible()
  await shot(page, "09-order-confirmed.png")

  const segments = new URL(page.url()).pathname.split("/").filter(Boolean)
  // /{countryCode}/order/{order_id}/confirmed
  const orderId = segments[2]
  expect(orderId).toMatch(/^order_/)
  const orderDisplayId = await page
    .getByTestId("order-id")
    .first()
    .textContent()
    .catch(() => null)
  console.log(
    `[evidence] placed order id=${orderId} display_id=${orderDisplayId}`
  )

  // 8. Medusa Admin：订单列表 + 订单详情
  await loginToAdmin(page, adminPassword)
  await page.goto(`${ADMIN_URL}/orders`, { waitUntil: "domcontentloaded" })
  await expect(page.getByText(BUYER_EMAIL).first()).toBeVisible({
    timeout: 60_000,
  })
  await shot(page, "10-admin-orders-list.png")

  await page.goto(`${ADMIN_URL}/orders/${orderId}`, {
    waitUntil: "domcontentloaded",
  })
  await expect(page.getByText(BUYER_EMAIL).first()).toBeVisible({
    timeout: 60_000,
  })
  await expect(page.getByText(PRODUCT_TITLE).first()).toBeVisible()
  const adminOrderText = await page.locator("body").innerText()
  await shot(page, "11-admin-order-detail.png")

  // 记录 Admin 页面里看到的订单号（形如 #1），便于验收记录引用
  const displayIdMatch = adminOrderText.match(/#\s?(\d{1,6})/)
  console.log(
    `[evidence] admin order detail display_id candidate=${
      displayIdMatch?.[1] ?? "n/a"
    }`
  )
})

test("补缺验证：/dk 欧洲区详情页显示 EUR 价格且加购按钮可用", async ({
  page,
}) => {
  await page.goto(`/dk/products/${PRODUCT_HANDLE}`, {
    waitUntil: "domcontentloaded",
  })

  await expect(detailTitle(page)).toHaveText(PRODUCT_TITLE)
  const price = page.getByTestId("product-price").first()
  await expect(price).toBeVisible()
  await expect(price).toContainText("19.99")
  await expect(price).toContainText("€")
  await shot(page, "12-dk-product-eur.png")

  // 加购后购物车里应有该商品（EUR 区真的能下单的前提）
  await addToCart(page)
  await page.goto(`/dk/cart`, { waitUntil: "domcontentloaded" })
  await expect(page.getByTestId("product-row").first()).toContainText(
    PRODUCT_TITLE
  )
  await shot(page, "13-dk-cart.png")
})
