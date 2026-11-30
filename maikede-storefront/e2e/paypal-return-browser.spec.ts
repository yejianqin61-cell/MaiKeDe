import { expect, test } from "@playwright/test"

const countryCode = process.env.PLAYWRIGHT_CHECKOUT_COUNTRY_CODE ?? "us"

test("PayPal cancel and unmatched return keep the real cart on checkout", async ({ page }) => {
  await page.goto(`/${countryCode}/products/maikede-test-product`)
  await page.getByTestId("add-product-button").click()
  await expect(page.getByTestId("add-product-button")).toBeEnabled({ timeout: 30_000 })

  await page.goto(`/${countryCode}/checkout?paypal=cancel`)
  await expect(page.getByTestId("paypal-return-notice")).toContainText(
    "cancelled"
  )
  await expect(page).not.toHaveURL(/\/order\/.*\/confirmed/)

  await page.goto(`/${countryCode}/checkout?paypal=return&token=FORGED-ORDER`)
  await expect(page.getByTestId("paypal-return-error")).toContainText(
    "no PayPal payment session"
  )
  await expect(page).not.toHaveURL(/\/order\/.*\/confirmed/)

  await page.goto(`/${countryCode}/cart`)
  await expect(page.getByTestId("product-row").first()).toContainText(
    "Maikede Test Product"
  )
})
