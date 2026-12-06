import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { aggregateSalesReport } from "../../../../lib/sales-report"

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, any>> }>
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "status", "total", "refunded_total"],
  })

  const report = aggregateSalesReport(orders || [])

  res.json(report)
}
