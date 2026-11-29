import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, ModuleRegistrationName, ProductStatus } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

jest.setTimeout(180 * 1000)

/**
 * Covers docs/tasks/phase-a/backend-02-store-api-config.md's validation point:
 * build cart -> add line item -> create payment session -> complete cart, all
 * through the Store API a storefront actually calls, with only the
 * merchant-side setup (region, sales channel, stock, product) done directly
 * through workflows.
 */
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Store API cart to order (Phase A)", () => {
      let publishableKey: string
      let regionId: string
      let variantId: string

      beforeAll(async () => {
        const container = getContainer()
        const link = container.resolve(ContainerRegistrationKeys.LINK)
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const fulfillmentModuleService = container.resolve(ModuleRegistrationName.FULFILLMENT)

        const {
          result: [salesChannel],
        } = await createSalesChannelsWorkflow(container).run({
          input: { salesChannelsData: [{ name: "Test Sales Channel" }] },
        })

        const {
          result: [apiKey],
        } = await createApiKeysWorkflow(container).run({
          input: { api_keys: [{ title: "Test Publishable Key", type: "publishable", created_by: "" }] },
        })
        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: { id: apiKey.id, add: [salesChannel.id] },
        })
        publishableKey = apiKey.token

        await createStoresWorkflow(container).run({
          input: {
            stores: [
              {
                name: "Test Store",
                supported_currencies: [{ currency_code: "usd", is_default: true }],
                default_sales_channel_id: salesChannel.id,
              },
            ],
          },
        })

        const {
          result: [region],
        } = await createRegionsWorkflow(container).run({
          input: {
            regions: [
              {
                name: "United States",
                currency_code: "usd",
                countries: ["us"],
                payment_providers: ["pp_system_default"],
              },
            ],
          },
        })
        regionId = region.id

        await createTaxRegionsWorkflow(container).run({
          input: [{ country_code: "us", provider_id: "tp_system" }],
        })

        const {
          result: [stockLocation],
        } = await createStockLocationsWorkflow(container).run({
          input: {
            locations: [{ name: "Test Warehouse", address: { city: "San Francisco", country_code: "US", address_1: "" } }],
          },
        })

        await link.create({
          [ModuleRegistrationName.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
          [ModuleRegistrationName.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
        })

        const {
          result: [shippingProfile],
        } = await createShippingProfilesWorkflow(container).run({
          input: { data: [{ name: "Test Shipping Profile", type: "default" }] },
        })

        const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
          name: "Test warehouse delivery",
          type: "shipping",
          service_zones: [{ name: "US", geo_zones: [{ country_code: "us", type: "country" }] }],
        })

        await link.create({
          [ModuleRegistrationName.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
          [ModuleRegistrationName.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
        })

        await createShippingOptionsWorkflow(container).run({
          input: [
            {
              name: "Standard Shipping",
              price_type: "flat",
              provider_id: "manual_manual",
              service_zone_id: fulfillmentSet.service_zones[0].id,
              shipping_profile_id: shippingProfile.id,
              type: { label: "Standard", description: "Ship in 2-3 days.", code: "standard" },
              prices: [{ currency_code: "usd", amount: 10 }],
              rules: [
                { attribute: "enabled_in_store", value: "true", operator: "eq" },
                { attribute: "is_return", value: "false", operator: "eq" },
              ],
            },
          ],
        })

        await linkSalesChannelsToStockLocationWorkflow(container).run({
          input: { id: stockLocation.id, add: [salesChannel.id] },
        })

        const {
          result: [product],
        } = await createProductsWorkflow(container).run({
          input: {
            products: [
              {
                title: "Maikede Test Product EN/ZH",
                handle: "maikede-test-product-it",
                status: ProductStatus.PUBLISHED,
                shipping_profile_id: shippingProfile.id,
                options: [{ title: "Default", values: ["Default"] }],
                variants: [
                  {
                    title: "Default",
                    sku: "MKD-TEST-IT-001",
                    options: { Default: "Default" },
                    prices: [{ currency_code: "usd", amount: 19.99 }],
                  },
                ],
                sales_channels: [{ id: salesChannel.id }],
                metadata: { title_en: "Maikede Test Product", title_zh: "迈科德测试商品" },
              },
            ],
          },
        })
        variantId = product.variants[0].id

        const { data: inventoryItems } = await query.graph({
          entity: "inventory_item",
          fields: ["id"],
        })
        await createInventoryLevelsWorkflow(container).run({
          input: {
            inventory_levels: inventoryItems.map((item) => ({
              location_id: stockLocation.id,
              inventory_item_id: item.id,
              stocked_quantity: 100,
            })),
          },
        })
      })

      it("walks cart -> line item -> payment session -> complete order", async () => {
        const headers = { "x-publishable-api-key": publishableKey }

        const cartRes = await api.post("/store/carts", { region_id: regionId }, { headers })
        const cartId = cartRes.data.cart.id
        expect(cartId).toBeDefined()

        const lineItemRes = await api.post(
          `/store/carts/${cartId}/line-items`,
          { variant_id: variantId, quantity: 1 },
          { headers }
        )
        expect(lineItemRes.data.cart.items).toHaveLength(1)

        await api.post(
          `/store/carts/${cartId}`,
          {
            email: "buyer@maikede.com",
            shipping_address: {
              first_name: "Test",
              last_name: "Buyer",
              address_1: "1 Market St",
              city: "San Francisco",
              country_code: "us",
              postal_code: "94105",
            },
          },
          { headers }
        )

        const shippingOptionsRes = await api.get(`/store/shipping-options?cart_id=${cartId}`, { headers })
        const shippingOptionId = shippingOptionsRes.data.shipping_options[0].id
        await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: shippingOptionId }, { headers })

        const paymentCollectionRes = await api.post("/store/payment-collections", { cart_id: cartId }, { headers })
        const paymentCollectionId = paymentCollectionRes.data.payment_collection.id
        await api.post(
          `/store/payment-collections/${paymentCollectionId}/payment-sessions`,
          { provider_id: "pp_system_default" },
          { headers }
        )

        const completeRes = await api.post(`/store/carts/${cartId}/complete`, {}, { headers })
        expect(completeRes.data.type).toEqual("order")
        expect(completeRes.data.order.id).toBeDefined()
      })
    })
  },
})
