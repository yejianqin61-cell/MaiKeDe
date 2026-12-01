import { model } from "@medusajs/framework/utils"

// A review belongs to one customer and one product. `product_id` and
// `customer_id` are module links (src/links/review-product.ts,
// src/links/review-customer.ts), created by the create-review workflow.
// A review only reaches the public response once `status` is "published" (or
// "flagged" - a negative review that was auto-flagged for the team but is
// still shown); "pending" can only exist briefly if a later step fails.
const Review = model.define(
  {
    name: "review",
    tableName: "review",
  },
  {
    id: model.id({ prefix: "rev" }).primaryKey(),
    rating: model.number(),
    title: model.text(),
    content: model.text(),
    images: model.array(),
    // Auto-flag for a poor rating (B2 scope: 差评预警标记, field level).
    flagged: model.boolean().default(false),
    flag_reason: model.text().nullable(),
    status: model.enum(["pending", "published", "flagged"]).default("pending"),
  }
)

export default Review
