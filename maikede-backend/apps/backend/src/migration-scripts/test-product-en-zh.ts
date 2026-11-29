import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Phase A validation fixture (docs/tasks/phase-a/backend-01-medusa-skeleton.md):
 * one published product carrying bilingual titles, so /admin/products and the
 * Store API cart flow have something real to exercise. Skipped if the handle
 * already exists, so re-running db:migrate is a no-op.
 */
const HANDLE = "maikede-test-product"

export default async function test_product_en_zh({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle: HANDLE },
  })
  if (existing.length) {
    logger.info(`Test product "${HANDLE}" already exists, skipping.`)
    return
  }

  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id"],
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })

  await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "Maikede Test Product EN/ZH",
          handle: HANDLE,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfiles[0].id,
          options: [{ title: "Default", values: ["Default"] }],
          variants: [
            {
              title: "Default",
              sku: "MKD-TEST-001",
              options: { Default: "Default" },
              prices: [{ currency_code: "usd", amount: 19.99 }],
            },
          ],
          sales_channels: salesChannels.map((sc) => ({ id: sc.id })),
          metadata: {
            title_en: "Maikede Test Product",
            title_zh: "迈科德测试商品",
          },
        },
      ],
    },
  })

  logger.info(`Created test product "${HANDLE}".`)
}
