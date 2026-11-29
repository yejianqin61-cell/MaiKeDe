import { test, expect } from "@playwright/test"

/**
 * Covers cases 1 and 2 from
 * docs/tasks/phase-a/frontend-02-cart-checkout-ui.md against the real
 * maikede-backend (bilingual test product "maikede-test-product").
 * Case 3 (order visible in Medusa Admin) is checked by the DB/Admin query
 * documented in the commit message, not via UI here.
 */
// The bilingual test product only has a USD price, so checkout runs in the US region.
const COUNTRY_CODE = process.env.PLAYWRIGHT_CHECKOUT_COUNTRY_CODE ?? "us"
const PRODUCT_HANDLE = "maikede-test-product"

test.describe.configure({ mode: "serial" })

test("case 1: add to cart on detail page shows the product in the cart page", async ({
  page,
}) => {
  await page.goto(`/${COUNTRY_CODE}/products/${PRODUCT_HANDLE}`)
  await page.getByTestId("add-product-button").click()
  await expect(page.getByTestId("add-product-button")).toBeEnabled({ timeout: 30_000 })

  await page.goto(`/${COUNTRY_CODE}/cart`)
  await expect(page.getByTestId("product-row").first()).toBeVisible()
  await expect(page.getByTestId("product-row").first()).toContainText(
    "Maikede Test Product"
  )
  await expect(page.getByTestId("checkout-button")).toBeVisible()
})

test("case 2: checkout with a test address places an order and shows the success page", async ({
  page,
}) => {
  await page.goto(`/${COUNTRY_CODE}/products/${PRODUCT_HANDLE}`)
  await page.getByTestId("add-product-button").click()
  await expect(page.getByTestId("add-product-button")).toBeEnabled({ timeout: 30_000 })

  await page.goto(`/${COUNTRY_CODE}/cart`)
  await page.getByTestId("checkout-button").click()
  await expect(page).toHaveURL(/\/checkout/)

  // address
  await page.getByTestId("shipping-first-name-input").fill("Test")
  await page.getByTestId("shipping-last-name-input").fill("Buyer")
  await page.getByTestId("shipping-address-input").fill("1 Test Street")
  await page.getByTestId("shipping-postal-code-input").fill("10001")
  await page.getByTestId("shipping-city-input").fill("New York")
  await page.getByTestId("shipping-email-input").fill("buyer@example.com")
  await page.getByTestId("shipping-phone-input").fill("12345678")
  await page.getByTestId("submit-address-button").click()

  // delivery
  await page.getByTestId("delivery-option-radio").first().click()
  await page.getByTestId("submit-delivery-option-button").click()

  // payment: generic system provider (pluggable slot, PayPal later)
  await page.getByText("Manual Payment").first().click()
  await page.getByTestId("submit-payment-button").click()

  // review + place order
  await page.getByTestId("submit-order-button").click()

  await expect(page).toHaveURL(/\/order\/.+\/confirmed/, { timeout: 30_000 })
  await expect(page.getByTestId("order-complete-container")).toBeVisible()
})



