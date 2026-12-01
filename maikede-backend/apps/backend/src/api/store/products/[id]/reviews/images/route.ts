import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { verifyImageToken } from "../../../../../../lib/review-public"

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, any>> }>
}

// Exchanges the review's opaque image handles (never the file keys) for
// short-lived download links. The token proves the caller was served this
// review with exactly these image ids by the public list; once the review
// stops being public or its images change, no new links can be minted.
// `product` is a link relation, so the route compares the related id rather
// than filtering the module by a column that does not exist.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as { review_id?: unknown; image_ids?: unknown; image_token?: unknown }
  const imageIds = body.image_ids
  if (
    !Array.isArray(imageIds) ||
    imageIds.length === 0 ||
    imageIds.length > 10 ||
    imageIds.some((id) => typeof id !== "string" || !id)
  ) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "image_ids must be a non-empty array of strings")
  }
  if (
    typeof body.review_id !== "string" ||
    typeof body.image_token !== "string" ||
    !verifyImageToken(body.review_id, imageIds as string[], body.image_token)
  ) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Invalid or expired image token")
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data: reviews } = await query.graph({
    entity: "review",
    fields: ["id", "status", "images", "product.id"],
    filters: { id: body.review_id },
  })
  const review = reviews[0]
  const productId = review?.product?.id ?? null
  if (!review || productId !== req.params.id || !["published", "flagged"].includes(review.status)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Review not found")
  }
  const stored: string[] = Array.isArray(review.images) ? review.images : []
  if (!imageIds.every((id) => stored.includes(id as string))) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Invalid or expired image token")
  }

  const files = req.scope.resolve(Modules.FILE)
  const resolved = await Promise.all((imageIds as string[]).map((id) => files.retrieveFile(id)))
  const byId = new Map(resolved.map((file) => [file.id, file.url]))
  res.json({
    images: (imageIds as string[])
      .filter((id) => byId.has(id))
      .map((id) => ({ url: byId.get(id)! })),
  })
}
