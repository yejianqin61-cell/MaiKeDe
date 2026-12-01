import { MedusaError } from "@medusajs/framework/utils"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { validateQuestionBody } from "../../../lib/review-input"
import { createRateLimiter, PUBLIC_STATUSES } from "../../../lib/review-public"
import { createQuestionWorkflow } from "../../../workflows/question"
import { toPublicQuestion } from "../../../lib/review-store"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = String(req.query.product_id ?? "")
  if (!productId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "product_id is required")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as {
    graph: (input: { entity: string; fields: string[]; filters: Record<string, unknown> }) => Promise<{ data: Record<string, any>[] }>
  }
  const { data } = await query.graph({
    entity: "product_question",
    fields: ["id", "question", "answer", "answered_at", "created_at", "product_id", "asker_id"],
    filters: { product_id: productId, status: PUBLIC_STATUSES },
  })
  res.json({ questions: data.map((row) => toPublicQuestion(row, new Set<string>())) })
}

const allowGuestQuestion = createRateLimiter({ limit: 10, windowMs: 10 * 60 * 1000 })

// Signed-in customers and guests. A signed-in customer is attributed to their
// own module id from the auth context; a guest is recorded without one. No
// request header can set either.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = validateQuestionBody(req.body)
  if ("issues" in parsed) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid question")
  }
  const auth = (req as unknown as { auth_context?: { actor_id?: string; actor_type?: string } }).auth_context
  const askerId = auth?.actor_type === "customer" && auth.actor_id ? auth.actor_id : null
  if (!askerId && !allowGuestQuestion(req.ip || "unknown")) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Too many questions; try again later")
  }
  const { result } = await createQuestionWorkflow(req.scope).run({
    input: { ...parsed.value, asker_id: askerId },
  })
  res.status(201).json({ question: { id: (result as { id: string }).id, status: "published" } })
}
