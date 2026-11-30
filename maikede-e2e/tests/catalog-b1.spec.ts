import { test, expect, type APIRequestContext } from "@playwright/test"

import {
  BACKEND_URL,
  CATALOG_CHILD_CATEGORY,
  CATALOG_DESCRIPTION_EN,
  CATALOG_DESCRIPTION_ZH,
  CATALOG_HANDLE,
  CATALOG_PARENT_CATEGORY,
  CATALOG_SKU_L,
  CATALOG_SKU_M,
  CATALOG_TITLE,
  COUNTRY_CODE,
  publishableKey,
  shotB1,
  switchLanguage,
} from "./support/env"

/**
 * Phase B1 商品目录端到端证据（docs/tasks/phase-b1/test-01-catalog-tracer.md）。
 *
 * 覆盖任务文档的四个用例：
 *   1. `Workwear/Jackets` 父子类目可查，样品归属子类目   → Store API
 *   2. 样品切换 en/zh 描述逐字一致                        → 真实浏览器
 *   3. 选择 M 与 L 分别加购，购物车里规格正确             → 真实浏览器
 *   4. Phase A 回归（双语首页 / 详情页 / 下单链路）        → 同项目其它用例，见 acceptance.md
 *
 * 本文件不依赖任何支付或 Admin 凭证：B1 只签收类目、SKU、双语描述与加购。
 * Store API 的 publishable key 是发给浏览器的公开 key（NEXT_PUBLIC_…），
 * 由 tests/support/env.ts 从环境变量或 storefront 的 .env.local 读取。
 */

const OPTION_CHINESE = /^(Chinese|中文)$/
const OPTION_ENGLISH = /^(English|英语)$/

type StoreVariant = {
  id: string
  sku: string | null
  title: string
}

type StoreProduct = {
  id: string
  handle: string
  title: string
  description: string | null
  metadata: Record<string, unknown> | null
  categories?: { id: string; name: string; handle: string }[]
  variants?: StoreVariant[]
}

const storeHeaders = () => ({
  "x-publishable-api-key": publishableKey(),
})

const PRODUCT_FIELDS =
  "fields=*categories,*variants,metadata,description,title"

const getSampleProduct = async (
  request: APIRequestContext
): Promise<StoreProduct> => {
  const response = await request.get(
    `${BACKEND_URL}/store/products?handle=${CATALOG_HANDLE}&${PRODUCT_FIELDS}`,
    { headers: storeHeaders() }
  )
  expect(response.status(), "GET /store/products").toBe(200)
  const body = await response.json()
  const product = (body.products ?? [])[0] as StoreProduct | undefined
  expect(
    product,
    `sample product "${CATALOG_HANDLE}" must exist in the Store API`
  ).toBeTruthy()
  return product!
}

const getCategory = async (
  request: APIRequestContext,
  handle: string
): Promise<{
  id: string
  name: string
  handle: string
  parent_category_id: string | null
}> => {
  const response = await request.get(
    `${BACKEND_URL}/store/product-categories?handle=${handle}&fields=id,name,handle,parent_category_id`,
    { headers: storeHeaders() }
  )
  expect(
    response.status(),
    `GET /store/product-categories?handle=${handle}`
  ).toBe(200)
  const body = await response.json()
  const category = (body.product_categories ?? [])[0]
  expect(category, `category "${handle}" must exist in the Store API`).toBeTruthy()
  return category
}

test.describe("B1 商品目录：类目、SKU 与双语描述", () => {
  test("用例 1：Store API 里 Workwear/Jackets 父子关系可查，样品归属子类目", async ({
    request,
  }) => {
    const parent = await getCategory(request, CATALOG_PARENT_CATEGORY.toLowerCase())
    const child = await getCategory(request, CATALOG_CHILD_CATEGORY.toLowerCase())

    expect(parent.name).toBe(CATALOG_PARENT_CATEGORY)
    expect(parent.parent_category_id).toBeNull()
    expect(child.name).toBe(CATALOG_CHILD_CATEGORY)
    // 父子关系：子类目的 parent 必须正是 Workwear 的 id
    expect(
      child.parent_category_id,
      "Jackets.parent_category_id === Workwear.id"
    ).toBe(parent.id)

    const product = await getSampleProduct(request)
    const categoryIds = (product.categories ?? []).map((category) => category.id)
    expect(categoryIds, "样品挂在 Jackets 子类目下").toContain(child.id)
    expect(categoryIds, "样品不直接挂在 Workwear 父类目下").not.toContain(
      parent.id
    )

    console.log(
      `[evidence] categories: ${parent.name}=${parent.id} > ${child.name}=${child.id}; ` +
        `product=${product.id} categories=${categoryIds.join(",")}`
    )
  })

  test("用例 1b：Store API 里样品只有 MKD-CAT-M / MKD-CAT-L 两个规格", async ({
    request,
  }) => {
    const product = await getSampleProduct(request)
    const skus = (product.variants ?? []).map((variant) => variant.sku).sort()

    expect(product.title).toBe(CATALOG_TITLE)
    expect(skus, "样品的两个 SKU").toEqual([CATALOG_SKU_L, CATALOG_SKU_M].sort())
    // 每个规格都必须有 id，购物车按 variant id 下单
    for (const variant of product.variants ?? []) {
      expect(variant.id, `variant ${variant.sku} id`).toMatch(/^variant_/)
    }

    // 描述字段契约：metadata.description_en / description_zh
    expect(product.metadata?.description_en).toBe(CATALOG_DESCRIPTION_EN)
    expect(product.metadata?.description_zh).toBe(CATALOG_DESCRIPTION_ZH)

    console.log(
      `[evidence] sample variants: ` +
        (product.variants ?? [])
          .map((variant) => `${variant.sku}->${variant.id}(${variant.title})`)
          .join(", ")
    )
  })

  test("用例 2+3：详情页 en/zh 描述逐字一致，M 与 L 分别加购且规格正确", async ({
    page,
    request,
  }) => {
    const product = await getSampleProduct(request)
    const variantBySku = new Map(
      (product.variants ?? []).map((variant) => [variant.sku ?? "", variant])
    )
    const m = variantBySku.get(CATALOG_SKU_M)
    const l = variantBySku.get(CATALOG_SKU_L)
    expect(m?.id, `${CATALOG_SKU_M} variant id`).toBeTruthy()
    expect(l?.id, `${CATALOG_SKU_L} variant id`).toBeTruthy()

    const detailTitle = page
      .getByTestId("product-container")
      .getByTestId("product-title")
    const description = page.getByTestId("product-description")
    const optionButton = (value: string) =>
      page
        .getByTestId("option-button")
        .filter({ hasText: new RegExp(`^${value}$`) })
    const addButton = page.getByTestId("add-product-button")

    await page.goto(`/${COUNTRY_CODE}/products/${CATALOG_HANDLE}`, {
      waitUntil: "domcontentloaded",
    })

    // --- 英文描述 ---
    await expect(detailTitle).toHaveText(CATALOG_TITLE)
    await expect(description).toHaveText(CATALOG_DESCRIPTION_EN)

    // --- 选 M：URL 的 v_id 必须等于 MKD-CAT-M 的 variant id ---
    await optionButton("M").click()
    await expect(page).toHaveURL(new RegExp(`v_id=${m!.id}`))
    await expect(addButton).toBeEnabled()
    await shotB1(page, "b1-01-detail-en-m.png")

    await addButton.click()
    await expect(addButton).toBeEnabled({ timeout: 30_000 })

    await page.goto(`/${COUNTRY_CODE}/cart`, { waitUntil: "domcontentloaded" })
    const rows = page.getByTestId("product-row")
    await expect(rows).toHaveCount(1)
    await expect(rows.first().getByTestId("product-title")).toHaveText(
      CATALOG_TITLE
    )
    await expect(rows.first().getByTestId("product-variant")).toHaveText(
      "Variant: M"
    )
    await shotB1(page, "b1-02-cart-m.png")

    // --- 回到详情页选 L 再加购 ---
    await page.goto(`/${COUNTRY_CODE}/products/${CATALOG_HANDLE}`, {
      waitUntil: "domcontentloaded",
    })
    await optionButton("L").click()
    await expect(page).toHaveURL(new RegExp(`v_id=${l!.id}`))
    await expect(addButton).toBeEnabled()
    await shotB1(page, "b1-03-detail-en-l.png")

    await addButton.click()
    await expect(addButton).toBeEnabled({ timeout: 30_000 })

    await page.goto(`/${COUNTRY_CODE}/cart`, { waitUntil: "domcontentloaded" })
    await expect(rows).toHaveCount(2)
    const variantTexts = await page.getByTestId("product-variant").allInnerTexts()
    expect(variantTexts.sort()).toEqual(["Variant: L", "Variant: M"])
    // 两个行项目都是同一个样品
    await expect(rows.first().getByTestId("product-title")).toHaveText(
      CATALOG_TITLE
    )
    await shotB1(page, "b1-04-cart-m-l.png")

    console.log(
      `[evidence] added ${CATALOG_SKU_M}=${m!.id} and ${CATALOG_SKU_L}=${l!.id}; ` +
        `cart variants=${variantTexts.join(" | ")}`
    )
  })

  test("用例 2b：切到中文后描述变成「轻量样品外套。」，标题不变", async ({
    page,
  }) => {
    await page.goto(`/${COUNTRY_CODE}/products/${CATALOG_HANDLE}`, {
      waitUntil: "domcontentloaded",
    })
    const detailTitle = page
      .getByTestId("product-container")
      .getByTestId("product-title")
    const description = page.getByTestId("product-description")

    await expect(description).toHaveText(CATALOG_DESCRIPTION_EN)
    await switchLanguage(page, OPTION_CHINESE)

    await expect(description).toHaveText(CATALOG_DESCRIPTION_ZH)
    // 商品名称保持既有显示行为（Phase A 契约）：中文界面下标题仍是英文原名
    await expect(detailTitle).toHaveText(CATALOG_TITLE)
    await shotB1(page, "b1-05-detail-zh.png")

    // 切回英文，描述恢复，证明是语言驱动而不是一次性替换
    await switchLanguage(page, OPTION_ENGLISH)
    await expect(description).toHaveText(CATALOG_DESCRIPTION_EN)
  })
})