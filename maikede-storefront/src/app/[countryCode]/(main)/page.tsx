import { Metadata } from "next"

import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"
import ProductPreview from "@modules/products/components/product-preview"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getLocale } from "@lib/data/locale-actions"
import { dictionary, resolveLocale } from "@lib/i18n/dictionary"

export const metadata: Metadata = {
  title: "Medusa Next.js Starter Template",
  description:
    "A performant frontend ecommerce starter template with Next.js 15 and Medusa.",
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const { collections } = await listCollections({
    fields: "id, handle, title",
  })

  // The backend may not have any collections yet (just a bare test product,
  // e.g. backend-01's skeleton deliverable). Fall back to listing products
  // for the region directly so the homepage still proves "a product shows
  // up" without depending on collection setup.
  if (!collections?.length) {
    const t = dictionary[resolveLocale(await getLocale())]
    const {
      response: { products },
    } = await listProducts({
      regionId: region.id,
      queryParams: { fields: "*variants.calculated_price" },
    })

    if (!products.length) {
      return <Hero />
    }

    return (
      <>
        <Hero />
        <div className="content-container py-12 small:py-24">
          <h2
            className="txt-xlarge mb-8"
            data-testid="all-products-heading"
          >
            {t.allProductsHeading}
          </h2>
          <ul className="grid grid-cols-2 small:grid-cols-3 gap-x-6 gap-y-24 small:gap-y-36">
            {products.map((product) => (
              <li key={product.id}>
                <ProductPreview product={product} region={region} isFeatured />
              </li>
            ))}
          </ul>
        </div>
      </>
    )
  }

  return (
    <>
      <Hero />
      <div className="py-12">
        <ul className="flex flex-col gap-x-6">
          <FeaturedProducts collections={collections} region={region} />
        </ul>
      </div>
    </>
  )
}
