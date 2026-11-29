import { test, expect } from "@playwright/test"

/**
 * Covers the 3 acceptance cases from
 * docs/tasks/phase-a/frontend-01-storefront-skeleton.md.
 * Run against whatever Medusa backend is configured in .env.local.
 */
const COUNTRY_CODE = process.env.PLAYWRIGHT_COUNTRY_CODE ?? "dk"

test("homepage shows a test product", async ({ page }) => {
  await page.goto(`/${COUNTRY_CODE}`)

  await expect(page.getByTestId("site-headline")).toBeVisible()
  await expect(page.getByTestId("product-wrapper").first()).toBeVisible()
  await expect(page.getByTestId("product-title").first()).not.toBeEmpty()
})

test("product detail page shows title, price and an image", async ({
  page,
}) => {
  await page.goto(`/${COUNTRY_CODE}`)
  await page.getByTestId("product-wrapper").first().click()

  await expect(page).toHaveURL(/\/products\//)
  await expect(page.getByTestId("product-title").first()).toBeVisible()
  await expect(page.getByTestId("product-price").first()).toBeVisible()
  await expect(page.locator("img").first()).toBeVisible()
})

test("locale switch changes the title text without error", async ({
  page,
  context,
}) => {
  await page.goto(`/${COUNTRY_CODE}`)
  const enHeadline = await page.getByTestId("site-headline").textContent()

  await context.addCookies([
    {
      name: "_medusa_locale",
      value: "zh",
      url: page.url(),
    },
  ])
  await page.reload()

  await expect(page.getByText("Application error")).toHaveCount(0)
  const zhHeadline = await page.getByTestId("site-headline").textContent()

  expect(zhHeadline).not.toEqual(enHeadline)
  expect(zhHeadline).toBe("电商骨架模板")
})
