import { randomBytes } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { createInquiryWorkflow, hashInquiryKey } from "../../../workflows/inquiry"

const createSchema = z.object({
  product_id: z.string().min(1),
  customer_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  quantity: z.number().int().min(1).max(1000000),
  requirements: z.string().trim().min(1).max(10000),
}).strict()

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid inquiry details", issues: parsed.error.issues })
  }
  const access_key = randomBytes(32).toString("hex")
  const { result: inquiry } = await createInquiryWorkflow(req.scope).run({
    input: { ...parsed.data, access_key_hash: hashInquiryKey(access_key) },
  })
  res.status(201).json({
    inquiry: {
      id: inquiry.id,
      status: inquiry.status,
      product_id: inquiry.product_id,
      product_title: inquiry.product_title,
      quantity: inquiry.quantity,
      requirements: inquiry.requirements,
    },
    access_key,
  })
}
