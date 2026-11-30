import { model } from "@medusajs/framework/utils"

const Inquiry = model.define("inquiry", {
  id: model.id().primaryKey(),
  access_key_hash: model.text(),
  status: model.enum(["submitted", "quoted"]).default("submitted"),
  product_id: model.text(),
  product_title: model.text(),
  customer_name: model.text(),
  email: model.text(),
  quantity: model.number(),
  requirements: model.text(),
  quote_amount: model.number().nullable(),
  quote_currency: model.text().nullable(),
  quote_note: model.text().nullable(),
})

export default Inquiry
