import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_OPS_MODULE } from "../../../modules/site-ops"
import type SiteOpsModuleService from "../../../modules/site-ops/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const [items, count] = await service.listAndCountSiteOpItems({}, {
    take: 100,
    order: { sort_order: "ASC", created_at: "DESC" },
  })
  res.json({ site_ops: items, count })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const body = req.body as Record<string, unknown>
  const item = await service.createSiteOpItems(body as never)
  res.status(201).json({ site_op: item })
}
