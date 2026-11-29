<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Medusa
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/master/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
    <a href="https://www.producthunt.com/posts/medusa"><img src="https://img.shields.io/badge/Product%20Hunt-%231%20Product%20of%20the%20Day-%23DA552E" alt="Product Hunt"></a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  </a>
</p>

## Store API configuration (Phase A)

The storefront talks to this backend's Store API (`/store/*`) using a publishable API key, which is linked to a sales channel. Local dev values, seeded by `src/migration-scripts/initial-data-seed.ts` and `src/migration-scripts/us-region-store-api.ts`:

| Setting | Value |
| --- | --- |
| Sales channel | `Default Sales Channel` |
| Publishable API key | `Default Publishable API Key` — send as the `x-publishable-api-key` header on every Store API request |
| Regions | `Europe` (eur) and `United States` (usd) — pass the right `region_id` to `POST /store/carts` |

Look up the current key's token and region IDs (they are generated per-database, so don't hardcode them in frontend code):

```bash
curl -s http://localhost:9100/admin/api-keys?type=publishable -H "Authorization: Bearer $ADMIN_TOKEN"
curl -s http://localhost:9100/admin/regions -H "Authorization: Bearer $ADMIN_TOKEN"
```

Store API checkout flow, exercised end-to-end in `integration-tests/http/store-cart-checkout.spec.ts` and manually via curl:

1. `POST /store/carts` with `region_id` → cart
2. `POST /store/carts/:id/line-items` with `variant_id` + `quantity`
3. `POST /store/carts/:id` with `email` + `shipping_address`
4. `GET /store/shipping-options?cart_id=:id`, then `POST /store/carts/:id/shipping-methods` with `option_id`
5. `POST /store/payment-collections` with `cart_id`, then `POST /store/payment-collections/:id/payment-sessions` with `provider_id: "pp_system_default"`
6. `POST /store/carts/:id/complete` → order

Every request above needs the `x-publishable-api-key` header.

## Compatibility

This starter is compatible with versions >= 2 of `@medusajs/medusa`. 

## Getting Started

Visit the [Quickstart Guide](https://docs.medusajs.com/learn/installation) to set up a server.

Visit the [Docs](https://docs.medusajs.com/learn/installation#get-started) to learn more about our system requirements.

## What is Medusa

Medusa is a set of commerce modules and tools that allow you to build rich, reliable, and performant commerce applications without reinventing core commerce logic. The modules can be customized and used to build advanced ecommerce stores, marketplaces, or any product that needs foundational commerce primitives. All modules are open-source and freely available on npm.

Learn more about [Medusa’s architecture](https://docs.medusajs.com/learn/introduction/architecture) and [commerce modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules) in the Docs.

## Community & Contributions

The community and core team are available in [GitHub Discussions](https://github.com/medusajs/medusa/discussions), where you can ask for support, discuss roadmap, and share ideas.

Join our [Discord server](https://discord.com/invite/medusajs) to meet other community members.

## Other channels

- [GitHub Issues](https://github.com/medusajs/medusa/issues)
- [Twitter](https://twitter.com/medusajs)
- [LinkedIn](https://www.linkedin.com/company/medusajs)
- [Medusa Blog](https://medusajs.com/blog/)
