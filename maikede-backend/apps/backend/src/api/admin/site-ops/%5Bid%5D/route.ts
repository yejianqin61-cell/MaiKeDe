import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_OPS_MODULE } from "../../../../modules/site-ops"
import type SiteOpsModuleService from "../../../../modules/site-ops/service"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  const body = (req.body || {}) as Record<string, unknown>
  const updateData = {
    id,
    ...(body.type !== undefined && { type: body.type }),
    ...(body.title_en !== undefined && { title_en: body.title_en }),
    ...(body.title_zh !== undefined && { title_zh: body.title_zh }),
    ...(body.subtitle_en !== undefined && { subtitle_en: body.subtitle_en }),
    ...(body.subtitle_zh !== undefined && { subtitle_zh: body.subtitle_zh }),
    ...(body.image_url !== undefined && { image_url: body.image_url }),
    ...(body.link_url !== undefined && { link_url: body.link_url }),
    ...(body.category_handle !== undefined && { category_handle: body.category_handle }),
    ...(body.start_at !== undefined && { start_at: body.start_at }),
    ...(body.end_at !== undefined && { end_at: body.end_at }),
    ...(body.is_active !== undefined && { is_active: body.is_active }),
    ...(body.sort_order !== undefined && { sort_order: body.sort_order }),
  }
  const item = await service.updateSiteOpItems(updateData as never)
  res.json({ site_op: item })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  await service.deleteSiteOpItems(id)
  res.status(200).json({ id, deleted: true })
}
