import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_OPS_MODULE } from "../../../../modules/site-ops"
import type SiteOpsModuleService from "../../../../modules/site-ops/service"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  const body = (req.body || {}) as Record<string, unknown>
  const updateData = Object.assign({ id }, body)
  const item = await service.updateSiteOpItems(updateData as never)
  res.json({ site_op: item })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  await service.deleteSiteOpItems(id)
  res.status(200).json({ id, deleted: true })
}
