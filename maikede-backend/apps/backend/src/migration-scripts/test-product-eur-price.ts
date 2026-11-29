import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Phase A fixture gap (frontend-02 feedback): the bilingual test product
 * maikede-test-product was seeded with a USD price only, so the default
 * Europe (eur) region could not add it to a cart. This adds an EUR price to
 * every variant of that product, mirroring the USD fixture amount. Every
 * variant is checked first, so re-running db:migrate is a no-op once the EUR
 * price exists.
 */
const HANDLE = "maikede-test-product"
const EUR_AMOUNT = 19.99

type PriceSnapshot = {
  id: string
  currency_code?: string
  amount?: unknown
}

export default async function test_product_eur_price({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "variants.id",
      "variants.sku",
      "variants.prices.id",
      "variants.prices.currency_code",
      "variants.prices.amount",
    ],
    filters: { handle: HANDLE },
  })

  const product = products[0]
  if (!product) {
    logger.warn(`Product "${HANDLE}" not found, skipping EUR price seed.`)
    return
  }

  const variants: { id: string; sku?: string | null; prices?: PriceSnapshot[] }[] =
    product.variants ?? []

  for (const variant of variants) {
    const prices = variant.prices ?? []

    if (prices.some((price) => price.currency_code === "eur")) {
      logger.info(`Variant "${variant.sku ?? variant.id}" already has an EUR price, skipping.`)
      continue
    }

    await updateProductVariantsWorkflow(container).run({
      input: {
        selector: { id: variant.id },
        update: {
          prices: [
            ...prices.map((price) => ({
              id: price.id,
              amount: price.amount as never,
            })),
            { currency_code: "eur", amount: EUR_AMOUNT },
          ],
        },
      },
    })

    logger.info(
      `Added EUR price (${EUR_AMOUNT}) to variant "${variant.sku ?? variant.id}" of "${HANDLE}".`
    )
  }
}
