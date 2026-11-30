import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { quoteInquiryWorkflow } from "../../../../../workflows/inquiry"

const quoteSchema = z.object({
  quote_amount: z.number().int().min(0).max(1000000000),
  quote_currency: z.string().regex(/^[A-Z]{3}$/),
  quote_note: z.string().trim().min(1).max(10000),
}).strict()

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = quoteSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid quote details", issues: parsed.error.issues })
  }
  const { result } = await quoteInquiryWorkflow(req.scope).run({
    input: { id: req.params.id, ...parsed.data },
  })
  const { access_key_hash: _key, ...inquiry } = result
  res.json({ inquiry })
}
