import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

// Reads the authenticated customer (set by `authenticate("customer", ...)`
// earlier in the chain) and refuses a request whose x-customer-id names
// someone else. The body never carries an author.
export function requireOwnCustomer(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const auth = (req as unknown as { auth_context?: { actor_id?: string; actor_type?: string } }).auth_context
  if (!auth?.actor_id || auth.actor_type !== "customer") {
    return next(new MedusaError(MedusaError.Types.UNAUTHORIZED, "Customer sign-in required"))
  }
  const claimed = req.header("x-customer-id")
  if (claimed && claimed !== auth.actor_id) {
    return next(
      new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "x-customer-id does not match the authenticated customer"
      )
    )
  }
  // One place decides the author for routes downstream of this middleware.
  ;(req as unknown as { customer_id?: string }).customer_id = auth.actor_id
  return next()
}

/** The author the middleware above resolved, for use inside a route handler. */
export function requestCustomerId(req: MedusaRequest): string {
  return (req as unknown as { customer_id?: string }).customer_id ?? ""
}
