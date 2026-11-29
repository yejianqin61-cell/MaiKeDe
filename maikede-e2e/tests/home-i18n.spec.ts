import { test, expect } from "@playwright/test"

import {
  COUNTRY_CODE,
  PRODUCT_HANDLE,
  PRODUCT_TITLE,
  switchLanguage,
  shot,
} from "./support/env"

/**
 * 链路 0（Phase A 验收要求）：首页双语切换正常，双语测试商品标题能正常显示。
 * 语言切换走真实 UI：Menu → Language → Chinese / English。
 *
 * 注意：语言选项的显示名由 Intl.DisplayNames 按当前语言本地化，
 * 所以在中文界面下 “English” 显示为 “英语”，英文界面下 “Chinese” 显示为 “Chinese”。
 * 匹配时同时接受中英两种写法，断言本身不放松（仍然要求 UI 文案真的切换）。
 */
const OPTION_CHINESE = /^(Chinese|中文)$/
const OPTION_ENGLISH = /^(English|英语)$/

test.describe("首页与详情页双语渲染", () => {
  test("英文首页展示测试商品；切到中文后 UI 文案变中文；切回英文恢复", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" })

    await expect(page.getByTestId("nav-store-link")).toBeVisible()
    await expect(page.getByTestId("all-products-heading")).toHaveText(
      "All products"
    )
    // 首页商品卡片里的标题（testid 在卡片和详情页头部都会用，取文本匹配）
    await expect(page.getByText(PRODUCT_TITLE).first()).toBeVisible()
    await shot(page, "01-home-en.png")

    await switchLanguage(page, OPTION_CHINESE)
    await expect(page.getByTestId("all-products-heading")).toHaveText("全部商品")
    // 双语商品的英文标题在中文界面下依然正常展示
    await expect(page.getByText(PRODUCT_TITLE).first()).toBeVisible()
    await shot(page, "02-home-zh.png")

    await switchLanguage(page, OPTION_ENGLISH)
    await expect(page.getByTestId("all-products-heading")).toHaveText(
      "All products"
    )
  })

  test("详情页中英切换：说明文案随语言变化，商品标题不变", async ({ page }) => {
    await page.goto(`/${COUNTRY_CODE}/products/${PRODUCT_HANDLE}`, {
      waitUntil: "domcontentloaded",
    })
    const detailTitle = page
      .getByTestId("product-container")
      .getByTestId("product-title")

    await expect(detailTitle).toHaveText(PRODUCT_TITLE)
    await expect(page.getByTestId("product-detail-caption")).toHaveText(
      "Product details"
    )
    await expect(page.getByTestId("add-product-button")).toBeEnabled()
    await shot(page, "03-product-detail-en.png")

    await switchLanguage(page, OPTION_CHINESE)
    await expect(page.getByTestId("product-detail-caption")).toHaveText(
      "商品详情"
    )
    await expect(detailTitle).toHaveText(PRODUCT_TITLE)
    await shot(page, "04-product-detail-zh.png")
  })
})
