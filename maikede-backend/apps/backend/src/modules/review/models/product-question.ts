import { model } from "@medusajs/framework/utils"

// A customer question on a product, optionally answered by the merchant.
// `product_id` is a module link (src/links/review-product.ts). `asker_id` is
// the customer's module id when the asker was signed in, or null for a
// question asked by an anonymous guest; it is never exposed publicly.
const ProductQuestion = model.define(
  {
    name: "product_question",
    tableName: "product_question",
  },
  {
    id: model.id({ prefix: "pque" }).primaryKey(),
    asker_id: model.text().nullable(),
    question: model.text(),
    answer: model.text().nullable(),
    answered_at: model.dateTime().nullable(),
    status: model.enum(["pending", "published", "hidden"]).default("pending"),
  }
)

export default ProductQuestion
