/**
 * Credential-free checks for the PayPal approval rules
 * (docs/tasks/phase-a/frontend-03-paypal-redirect.md).
 *
 * These run under the storefront's existing Playwright runner but need no
 * browser, no Medusa backend and no PayPal Sandbox credentials: they exercise
 * the same pure module the checkout uses, with simulated PayPal session data
 * and simulated return URLs. Real Sandbox approval is a separate acceptance
 * step (see docs/tasks/phase-a/acceptance.md).
 */
import { expect, test } from "@playwright/test"
import {
  PAYPAL_CANCEL_MESSAGE,
  decidePaypalReturn,
  getPaypalSession,
  parsePaypalApprovalUrl,
  paypalApprovalUrlError,
  stripPaypalReturnParams,
} from "../src/lib/paypal/approval"

const SANDBOX_APPROVE_URL =
  "https://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-ORDER-1"
const LIVE_APPROVE_URL = "https://www.paypal.com/checkoutnow?token=PAYPAL-ORDER-1"

const paypalSession = (
  overrides: {
    id?: string
    status?: string
    approve_url?: string | undefined
  } = {}
) => ({
  provider_id: "pp_paypal_sandbox",
  status: overrides.status ?? "pending",
  data: {
    id: "id" in overrides ? overrides.id : "PAYPAL-ORDER-1",
    approve_url: "approve_url" in overrides ? overrides.approve_url : SANDBOX_APPROVE_URL,
  },
})

test.describe("approval link is only followed when it is PayPal over HTTPS", () => {
  test("accepts the sandbox and live approval hosts", () => {
    expect(parsePaypalApprovalUrl(SANDBOX_APPROVE_URL)?.hostname).toBe(
      "www.sandbox.paypal.com"
    )
    expect(parsePaypalApprovalUrl(LIVE_APPROVE_URL)?.hostname).toBe(
      "www.paypal.com"
    )
    // A pasted link with surrounding whitespace is still the same link.
    expect(parsePaypalApprovalUrl(`  ${SANDBOX_APPROVE_URL}\n`)?.hostname).toBe(
      "www.sandbox.paypal.com"
    )
  })

  test("rejects anything that is not an https URL on those exact hosts", () => {
    const refused = [
      undefined,
      null,
      "",
      "   ",
      42,
      "not a url",
      "www.sandbox.paypal.com/checkoutnow?token=PAYPAL-ORDER-1",
      "http://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-ORDER-1",
      "javascript:alert(document.cookie)",
      "data:text/html,<script>alert(1)</script>",
      "ftp://www.paypal.com/checkoutnow",
      // look-alike hosts
      "https://www.paypal.com.evil.example/checkoutnow",
      "https://www.sandbox.paypal.com.evil.example/checkoutnow",
      "https://evil.example/www.paypal.com/checkoutnow",
      "https://paypal.com/checkoutnow?token=PAYPAL-ORDER-1",
      "https://www.paypal.community/checkoutnow",
      // credentials in the URL are never forwarded
      "https://user:secret@www.paypal.com/checkoutnow",
      "https://www.paypal.com@evil.example/checkoutnow",
      // a non-443 port is not PayPal's checkout endpoint
      "https://www.paypal.com:8443/checkoutnow",
    ]

    for (const candidate of refused) {
      expect(
        parsePaypalApprovalUrl(candidate),
        `expected ${String(candidate)} to be refused`
      ).toBeNull()
    }
  })

  test("explains why the button cannot leave the store", () => {
    expect(paypalApprovalUrlError(SANDBOX_APPROVE_URL)).toBeNull()

    const missing = paypalApprovalUrlError(undefined)
    expect(missing).toContain("no PayPal approval link")
    expect(missing).toContain("No order was created")

    const invalid = paypalApprovalUrlError("http://www.paypal.com/checkoutnow")
    expect(invalid).toContain("not a PayPal HTTPS address")
    expect(invalid).toContain("No order was created")
  })
})

test.describe("the PayPal session is the pending pp_paypal_* one", () => {
  test("finds a pending PayPal session", () => {
    const session = getPaypalSession({
      payment_collection: { payment_sessions: [paypalSession()] },
    })

    expect(session?.provider_id).toBe("pp_paypal_sandbox")
    expect(session?.data?.id).toBe("PAYPAL-ORDER-1")
  })

  test("prefers the live session over a replaced one", () => {
    const session = getPaypalSession({
      payment_collection: {
        payment_sessions: [
          { ...paypalSession(), status: "canceled", data: { id: "REPLACED" } },
          paypalSession(),
        ],
      },
    })

    expect(session?.status).toBe("pending")
    expect(session?.data?.id).toBe("PAYPAL-ORDER-1")
  })

  test("ignores other providers and empty carts", () => {
    expect(
      getPaypalSession({
        payment_collection: {
          payment_sessions: [
            { provider_id: "pp_system_default", status: "pending", data: {} },
            { provider_id: "pp_stripe_stripe", status: "pending", data: {} },
          ],
        },
      })
    ).toBeUndefined()

    expect(getPaypalSession({ payment_collection: { payment_sessions: [] } })).toBeUndefined()
    expect(getPaypalSession({ payment_collection: null })).toBeUndefined()
    expect(getPaypalSession(null)).toBeUndefined()
    expect(getPaypalSession(undefined)).toBeUndefined()
    expect(
      getPaypalSession({
        payment_collection: {
          payment_sessions: [{ ...paypalSession(), status: "canceled" }],
        },
      })
    ).toBeUndefined()
  })
})

test.describe("returning from PayPal", () => {
  test("an ordinary checkout URL is left alone", () => {
    expect(decidePaypalReturn(new URLSearchParams("step=review"), paypalSession())).toEqual({
      action: "none",
    })
    expect(decidePaypalReturn(new URLSearchParams(""), undefined)).toEqual({
      action: "none",
    })
  })

  test("paypal=cancel keeps the cart and creates no order", () => {
    const decision = decidePaypalReturn(
      new URLSearchParams("step=review&paypal=cancel"),
      paypalSession()
    )

    expect(decision.action).toBe("cancel")
    expect(decision.message).toBe(PAYPAL_CANCEL_MESSAGE)
  })

  test("a matching token is the only case allowed to complete the cart", () => {
    const decision = decidePaypalReturn(
      new URLSearchParams("paypal=return&token=PAYPAL-ORDER-1&PayerID=PAYER123"),
      paypalSession()
    )

    expect(decision.action).toBe("place-order")
  })

  test("a token that does not match the session never completes the cart", () => {
    const forged = decidePaypalReturn(
      new URLSearchParams("paypal=return&token=FORGED-ORDER"),
      paypalSession()
    )
    expect(forged.action).toBe("error")
    expect(forged.message).toContain("does not match")
    expect(forged.message).toContain("No order was created")

    const fromAnotherCart = decidePaypalReturn(
      new URLSearchParams("paypal=return&token=PAYPAL-ORDER-2"),
      paypalSession({ id: "PAYPAL-ORDER-1" })
    )
    expect(fromAnotherCart.action).toBe("error")
  })

  test("a return without a token, without a session or with an unknown flag errors out", () => {
    const noToken = decidePaypalReturn(
      new URLSearchParams("paypal=return"),
      paypalSession()
    )
    expect(noToken.action).toBe("error")
    expect(noToken.message).toContain("without an order token")

    const noSession = decidePaypalReturn(
      new URLSearchParams("paypal=return&token=PAYPAL-ORDER-1"),
      undefined
    )
    expect(noSession.action).toBe("error")
    expect(noSession.message).toContain("no PayPal payment session")

    const noSessionId = decidePaypalReturn(
      new URLSearchParams("paypal=return&token=PAYPAL-ORDER-1"),
      paypalSession({ id: undefined })
    )
    expect(noSessionId.action).toBe("error")

    const unknown = decidePaypalReturn(
      new URLSearchParams("paypal=something-else"),
      paypalSession()
    )
    expect(unknown.action).toBe("error")
    expect(unknown.message).toContain("unknown status")
  })

  test("the one-shot return parameters are removed, the checkout step is kept", () => {
    expect(
      stripPaypalReturnParams(
        new URLSearchParams("step=review&paypal=return&token=PAYPAL-ORDER-1&PayerID=PAYER123")
      )
    ).toBe("step=review")

    expect(stripPaypalReturnParams(new URLSearchParams("paypal=cancel"))).toBe("")
    expect(stripPaypalReturnParams(new URLSearchParams("step=payment"))).toBe("step=payment")
  })
})
