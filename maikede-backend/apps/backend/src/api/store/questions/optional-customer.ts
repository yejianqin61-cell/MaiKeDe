import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { authenticate } from "@medusajs/framework/http"

// /store/questions is open to signed-in customers and to guests (a visitor may
// ask a product question before buying). `authenticate` with
// allowUnauthenticated sets a customer auth context when a valid session or
// bearer token is present and simply continues otherwise; no header is read,
// so a guest cannot become someone else.
export const optionalCustomer = authenticate("customer", ["session", "bearer"], {
  allowUnauthenticated: true,
})

export type MedusaNext = MedusaNextFunction
export type Request = MedusaRequest
export type Response = MedusaResponse
