/**
 * Pure rules for the PayPal redirect-approval branch of the checkout
 * (docs/tasks/phase-a/frontend-03-paypal-redirect.md).
 *
 * Nothing here touches the network, the DOM or the Medusa SDK, so the browser
 * components and the credential-free tests in `e2e/paypal-approval.spec.ts`
 * use exactly the same code. The rules are the point of the module:
 *
 * - an approval link is only followed when it is HTTPS on PayPal's own hosts;
 * - a PayPal return is only turned into an order when the returned `token`
 *   equals the PayPal order id stored on this cart's payment session, so
 *   landing on the return URL is never treated as proof of payment.
 */

/** Only HTTPS is accepted for the PayPal approval redirect. */
export const PAYPAL_APPROVAL_PROTOCOL = "https:"

/**
 * PayPal hosts a buyer may be sent to. `approve` links are served from these
 * two hostnames (`www.` is part of the name); anything else — including bare
 * `paypal.com`, look-alikes and URLs carrying credentials — is refused.
 */
export const PAYPAL_APPROVAL_HOSTS = ["www.paypal.com", "www.sandbox.paypal.com"]

/** `paypal=...` value used by the backend's PayPal return/cancel URLs. */
export const PAYPAL_RETURN_PARAM = "paypal"
export const PAYPAL_RETURN_VALUE = "return"
export const PAYPAL_CANCEL_VALUE = "cancel"
/** PayPal appends `token` (order id) and `PayerID` to the return URL. */
export const PAYPAL_TOKEN_PARAM = "token"
export const PAYPAL_PAYER_ID_PARAM = "PayerID"

export const PAYPAL_CANCEL_MESSAGE =
  "PayPal payment was cancelled. Your cart is unchanged and no order was created."

export type PaypalSessionData = {
  /** PayPal order id created by `initiatePayment`; the approval token must match it. */
  id?: string
  /** PayPal order status, e.g. CREATED / APPROVED / COMPLETED. */
  status?: string
  /** HTTPS approval link the buyer must be sent to. */
  approve_url?: string
} & Record<string, unknown>

export type PaypalSession =
  | {
      provider_id?: string
      status?: string
      data?: PaypalSessionData
    }
  | null
  | undefined

type CartLike =
  | {
      payment_collection?: {
        payment_sessions?: PaypalSession[]
      } | null
    }
  | null
  | undefined

/** `pp_paypal_sandbox` and any future `pp_paypal_*` provider id. */
export const isPaypalProviderId = (providerId?: string | null): boolean =>
  typeof providerId === "string" && providerId.startsWith("pp_paypal")

/**
 * The active pending PayPal payment session of a cart. Replaced or canceled
 * sessions must never approve a new order.
 */
export function getPaypalSession(cart: CartLike): PaypalSession {
  const sessions = (cart?.payment_collection?.payment_sessions ?? []).filter(
    (session): session is NonNullable<PaypalSession> =>
      Boolean(session) && isPaypalProviderId(session?.provider_id)
  )

  if (sessions.length === 0) {
    return undefined
  }

  return sessions.find((session) => session.status === "pending")
}

/**
 * Validates a PayPal approval link and returns it ready to be opened, or
 * `null` when it must not be followed.
 */
export function parsePaypalApprovalUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") {
    return null
  }

  const value = raw.trim()
  if (!value) {
    return null
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }

  if (url.protocol !== PAYPAL_APPROVAL_PROTOCOL) {
    return null
  }

  // Credentials in the URL would be sent to whatever host is listed, so a URL
  // like https://user:pass@www.paypal.com/... is refused outright.
  if (url.username || url.password) {
    return null
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "")
  if (!PAYPAL_APPROVAL_HOSTS.includes(hostname)) {
    return null
  }

  // https already defaults to 443 (and then `url.port` is empty); an explicit
  // other port means this is not PayPal's checkout endpoint.
  if (url.port && url.port !== "443") {
    return null
  }

  return url
}

/**
 * Buyer-facing reason why an approval link cannot be used, or `null` when it
 * can. Kept next to `parsePaypalApprovalUrl` so message and rule never drift.
 */
export function paypalApprovalUrlError(raw: unknown): string | null {
  if (parsePaypalApprovalUrl(raw)) {
    return null
  }

  if (typeof raw !== "string" || !raw.trim()) {
    return "PayPal could not be started because this payment session has no PayPal approval link. No order was created and nothing was charged — choose the payment method again, or pay another way."
  }

  return "PayPal could not be started because the payment session's approval link is not a PayPal HTTPS address. No order was created and nothing was charged — choose the payment method again, or pay another way."
}

export type PaypalReturnAction = "none" | "cancel" | "error" | "place-order"

export type PaypalReturnDecision = {
  action: PaypalReturnAction
  message?: string
}

/** Something that can read a query string, e.g. `URLSearchParams`. */
type QueryLike = { get: (name: string) => string | null }

/**
 * Decides what the storefront should do with the current URL's PayPal return
 * parameters.
 *
 * - no `paypal` parameter → `none` (ordinary checkout);
 * - `paypal=cancel` → stay on checkout with the cart intact;
 * - `paypal=return` with a token that matches the session's PayPal order id →
 *   `place-order` (the only case that may complete the cart);
 * - anything else → `error`, and the cart is never completed.
 */
export function decidePaypalReturn(
  query: QueryLike,
  session: PaypalSession
): PaypalReturnDecision {
  const flag = query.get(PAYPAL_RETURN_PARAM)

  if (!flag) {
    return { action: "none" }
  }

  if (flag === PAYPAL_CANCEL_VALUE) {
    return { action: "cancel", message: PAYPAL_CANCEL_MESSAGE }
  }

  if (flag !== PAYPAL_RETURN_VALUE) {
    return {
      action: "error",
      message: `PayPal returned an unknown status ("${flag}"). No order was created — please place the order again.`,
    }
  }

  const token = (query.get(PAYPAL_TOKEN_PARAM) ?? "").trim()
  const sessionOrderId =
    typeof session?.data?.id === "string" ? session.data.id.trim() : ""

  if (!sessionOrderId) {
    return {
      action: "error",
      message:
        "PayPal sent you back to the checkout page, but this cart has no PayPal payment session, so the approval cannot be verified. No order was created — please place the order again.",
    }
  }

  if (!token) {
    return {
      action: "error",
      message:
        "PayPal sent you back to the checkout page without an order token, so the approval cannot be verified. No order was created — please place the order again.",
    }
  }

  if (token !== sessionOrderId) {
    return {
      action: "error",
      message:
        "PayPal sent you back to the checkout page with an order token that does not match this cart's payment session, so the approval cannot be verified. No order was created — please place the order again.",
    }
  }

  return { action: "place-order" }
}

/**
 * Removes the one-shot PayPal return parameters from a query string and
 * returns the remaining query (empty string when nothing is left), so a
 * refresh or a back navigation does not replay the approval handling.
 */
export function stripPaypalReturnParams(query: QueryLike): string {
  if (typeof (query as URLSearchParams).forEach !== "function") {
    return ""
  }

  const params = new URLSearchParams(query as unknown as URLSearchParams)
  params.delete(PAYPAL_RETURN_PARAM)
  params.delete(PAYPAL_TOKEN_PARAM)
  params.delete(PAYPAL_PAYER_ID_PARAM)
  return params.toString()
}
