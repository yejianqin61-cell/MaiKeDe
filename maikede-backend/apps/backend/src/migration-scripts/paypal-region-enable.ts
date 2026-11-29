import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * backend-03 pre-integration: link the PayPal Sandbox provider to every region
 * so a storefront can select `provider_id: "pp_paypal_sandbox"` at checkout.
 * The provider itself degrades safely while PAYPAL_CLIENT_ID/SECRET are empty
 * (session creation answers with a clear "not configured" error), and becomes
 * fully usable once real Sandbox credentials are set in .env.
 *
 * Idempotent: regions that already offer the provider are skipped.
 */
const PROVIDER_ID = "pp_paypal_sandbox"
const SYSTEM_PROVIDER_ID = "pp_system_default"

export default async function paypal_region_enable({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "payment_providers.id"],
  })

  for (const region of regions) {
    const linked: { id: string }[] = (region as { payment_providers?: { id: string }[] })
      .payment_providers ?? []
    const current = linked.map((provider) => provider.id)

    if (current.includes(PROVIDER_ID)) {
      logger.info(`Region "${region.name}" already offers ${PROVIDER_ID}, skipping.`)
      continue
    }

    // Keep pp_system_default available even if the region had no linked
    // providers at all, so existing manual checkout is never removed.
    const next = Array.from(new Set([...current, SYSTEM_PROVIDER_ID, PROVIDER_ID]))

    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: { payment_providers: next },
      },
    })

    logger.info(
      `Enabled ${PROVIDER_ID} for region "${region.name}" (providers: ${next.join(", ")}).`
    )
  }
}
