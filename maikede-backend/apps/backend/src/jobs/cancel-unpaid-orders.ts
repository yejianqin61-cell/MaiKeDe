import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { getUnpaidOrderCutoff, shouldCancelUnpaidOrder } from "../lib/unpaid-order-timeout"

export default async function cancelUnpaidOrdersJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const timeoutMinutes = Number(process.env.UNPAID_ORDER_TIMEOUT_MINUTES || 30)
  const now = new Date()
  const cutoffDate = getUnpaidOrderCutoff(now, timeoutMinutes)

  logger.info(`Checking for unpaid orders older than ${timeoutMinutes} minutes (cutoff: ${cutoffDate.toISOString()})`)

  try {
    // Query pending orders using Remote Query
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "status", "payment_status", "created_at"],
      filters: {
        status: ["pending"],
      },
    })

    if (!orders || orders.length === 0) {
      return
    }

    let canceledCount = 0
    for (const order of orders) {
      if (shouldCancelUnpaidOrder(order, cutoffDate)) {
        try {
          await cancelOrderWorkflow(container).run({
            input: {
              order_id: order.id,
            },
          })
          canceledCount++
          logger.info(`Canceled unpaid order: ${order.id} (created at ${order.created_at})`)
        } catch (error: any) {
          logger.error(`Failed to cancel unpaid order ${order.id}: ${error?.message || error}`)
        }
      }
    }

    if (canceledCount > 0) {
      logger.info(`Successfully canceled ${canceledCount} unpaid timeout order(s)`)
    }
  } catch (error: any) {
    logger.error(`Error running cancel-unpaid-orders job: ${error?.message || error}`)
  }
}

export const config = {
  name: "cancel-unpaid-orders",
  schedule: "*/15 * * * *", // Run every 15 minutes
}
