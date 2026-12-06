import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_OPS_MODULE } from "../../../modules/site-ops"
import type SiteOpsModuleService from "../../../modules/site-ops/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const allItems = await service.listSiteOpItems({ is_active: true }, {
    order: { sort_order: "ASC", created_at: "DESC" },
  })

  const now = new Date()
  const activeItems = allItems.filter((item) => {
    const startOk = !item.start_at || new Date(item.start_at) <= now
    const endOk = !item.end_at || new Date(item.end_at) >= now
    return startOk && endOk
  })

  res.json({ site_ops: activeItems, count: activeItems.length })
}
