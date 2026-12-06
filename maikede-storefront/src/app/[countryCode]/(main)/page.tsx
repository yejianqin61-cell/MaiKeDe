import { Metadata } from "next"

import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"
import ProductPreview from "@modules/products/components/product-preview"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getLocale } from "@lib/data/locale-actions"
import { dictionary, resolveLocale } from "@lib/i18n/dictionary"
import { listSiteOps } from "@lib/data/site-ops"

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

  const locale = resolveLocale(await getLocale())
  const { site_ops } = await listSiteOps()

  const banners = site_ops.filter((item) => item.type === "banner")
  const categoryRecs = site_ops.filter((item) => item.type === "category_rec")
  const topics = site_ops.filter((item) => item.type === "topic")

  const { collections } = await listCollections({
    fields: "id, handle, title",
  })

  const siteOpsContent = (
    <>
      {banners.length > 0 && (
        <div className="content-container my-4 space-y-4" data-testid="site-ops-banners">
          {banners.map((banner) => {
            const title = locale === "zh" ? (banner.title_zh || banner.title_en) : (banner.title_en || banner.title_zh)
            const subtitle = locale === "zh" ? (banner.subtitle_zh || banner.subtitle_en) : (banner.subtitle_en || banner.subtitle_zh)
            return (
              <div key={banner.id} className="relative bg-ui-bg-subtle p-6 rounded-lg overflow-hidden border border-ui-border-base" data-testid={`banner-${banner.id}`}>
                {banner.image_url && (
                  <img src={banner.image_url} alt={title || ""} className="absolute inset-0 w-full h-full object-cover opacity-20" />
                )}
                <div className="relative z-10">
                  {title && <h2 className="text-2xl font-bold mb-2">{title}</h2>}
                  {subtitle && <p className="text-ui-fg-subtle mb-4">{subtitle}</p>}
                  {banner.link_url && (
                    <a href={banner.link_url} className="inline-block bg-ui-button-neutral-bg text-ui-button-neutral-text px-4 py-2 rounded font-medium hover:bg-ui-button-neutral-hover">
                      {locale === "zh" ? "了解详情" : "Learn More"}
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {categoryRecs.length > 0 && (
        <div className="content-container my-8" data-testid="site-ops-category-recs">
          <h2 className="text-xl font-bold mb-4">{locale === "zh" ? "推荐分类" : "Recommended Categories"}</h2>
          <div className="grid grid-cols-2 medium:grid-cols-4 gap-4">
            {categoryRecs.map((rec) => {
              const title = locale === "zh" ? (rec.title_zh || rec.title_en) : (rec.title_en || rec.title_zh)
              return (
                <a key={rec.id} href={rec.link_url || `/categories/${rec.category_handle || ""}`} className="group p-4 bg-ui-bg-subtle border border-ui-border-base rounded-lg hover:border-ui-border-interactive transition" data-testid={`category-rec-${rec.id}`}>
                  {rec.image_url && <img src={rec.image_url} alt={title || ""} className="w-full h-32 object-cover rounded mb-2" />}
                  <h3 className="font-semibold group-hover:text-ui-fg-interactive">{title}</h3>
                </a>
              )
            })}
          </div>
        </div>
      )}

      {topics.length > 0 && (
        <div className="content-container my-8 space-y-6" data-testid="site-ops-topics">
          {topics.map((topic) => {
            const title = locale === "zh" ? (topic.title_zh || topic.title_en) : (topic.title_en || topic.title_zh)
            const subtitle = locale === "zh" ? (topic.subtitle_zh || topic.subtitle_en) : (topic.subtitle_en || topic.subtitle_zh)
            return (
              <div key={topic.id} className="p-6 bg-ui-bg-field border border-ui-border-base rounded-lg" data-testid={`topic-${topic.id}`}>
                {title && <h2 className="text-xl font-bold mb-2">{title}</h2>}
                {subtitle && <p className="text-ui-fg-subtle mb-4">{subtitle}</p>}
                {topic.link_url && (
                  <a href={topic.link_url} className="text-ui-fg-interactive font-medium hover:underline">
                    {locale === "zh" ? "查看专题 &rarr;" : "Explore Topic &rarr;"}
                  </a>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )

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
      return (
        <>
          {siteOpsContent}
          <Hero />
        </>
      )
    }

    return (
      <>
        {siteOpsContent}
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
      {siteOpsContent}
      <Hero />
      <div className="py-12">
        <ul className="flex flex-col gap-x-6">
          <FeaturedProducts collections={collections} region={region} />
        </ul>
      </div>
    </>
  )
}
