import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_OPS_MODULE } from "../../../../modules/site-ops"
import type SiteOpsModuleService from "../../../../modules/site-ops/service"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  const body = (req.body || {}) as Record<string, unknown>
  const updateData: Record<string, unknown> = {
    id,
  }
  if (body.type !== undefined) updateData.type = body.type
  if (body.title_en !== undefined) updateData.title_en = body.title_en
  if (body.title_zh !== undefined) updateData.title_zh = body.title_zh
  if (body.subtitle_en !== undefined) updateData.subtitle_en = body.subtitle_en
  if (body.subtitle_zh !== undefined) updateData.subtitle_zh = body.subtitle_zh
  if (body.image_url !== undefined) updateData.image_url = body.image_url
  if (body.link_url !== undefined) updateData.link_url = body.link_url
  if (body.category_handle !== undefined) updateData.category_handle = body.category_handle
  if (body.start_at !== undefined) updateData.start_at = body.start_at
  if (body.end_at !== undefined) updateData.end_at = body.end_at
  if (body.is_active !== undefined) updateData.is_active = body.is_active
  if (body.sort_order !== undefined) updateData.sort_order = body.sort_order

  const item = await service.updateSiteOpItems(updateData as never)
  res.json({ site_op: item })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SiteOpsModuleService>(SITE_OPS_MODULE)
  const id = req.params.id
  await service.deleteSiteOpItems(id)
  res.status(200).json({ id, deleted: true })
}
