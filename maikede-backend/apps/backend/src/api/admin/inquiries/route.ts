import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { INQUIRY_MODULE } from "../../../modules/inquiry"
import type InquiryModuleService from "../../../modules/inquiry/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<InquiryModuleService>(INQUIRY_MODULE)
  // ponytail: The first 50 newest inquiries cover the current small catalog; add cursor pagination when the queue grows.
  const [inquiries, count] = await service.listAndCountInquiries({}, {
    take: 50,
    order: { created_at: "DESC" },
  })
  res.json({
    inquiries: inquiries.map(({ access_key_hash: _key, ...inquiry }) => inquiry),
    count,
  })
}
