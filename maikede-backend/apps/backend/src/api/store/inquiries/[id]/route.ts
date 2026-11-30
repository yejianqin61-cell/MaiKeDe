import { timingSafeEqual } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { INQUIRY_MODULE } from "../../../../modules/inquiry"
import type InquiryModuleService from "../../../../modules/inquiry/service"
import { hashInquiryKey } from "../../../../workflows/inquiry"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const key = req.header("x-inquiry-access-key")
  if (!key || !/^[a-f0-9]{64}$/.test(key)) {
    return res.sendStatus(404)
  }
  const service = req.scope.resolve<InquiryModuleService>(INQUIRY_MODULE)
  const [inquiry] = await service.listInquiries({ id: req.params.id })
  if (!inquiry) {
    return res.sendStatus(404)
  }
  const received = Buffer.from(hashInquiryKey(key), "hex")
  const stored = Buffer.from(inquiry.access_key_hash, "hex")
  if (stored.length !== received.length || !timingSafeEqual(stored, received)) {
    return res.sendStatus(404)
  }
  const { access_key_hash: _key, ...publicInquiry } = inquiry
  res.json({ inquiry: publicInquiry })
}
