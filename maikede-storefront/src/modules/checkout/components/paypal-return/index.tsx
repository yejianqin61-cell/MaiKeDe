"use client"

import { placeOrder } from "@lib/data/cart"
import {
  PAYPAL_TOKEN_PARAM,
  decidePaypalReturn,
  getPaypalSession,
  stripPaypalReturnParams,
} from "@lib/paypal/approval"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { HttpTypes } from "@medusajs/types"

type PaypalReturnHandlerProps = {
  cart: HttpTypes.StoreCart
}

const IN_FLIGHT_MS = 30_000

/**
 * Reacts to PayPal sending the buyer back to the storefront.
 *
 * - `?paypal=cancel`: the buyer abandoned the approval. The cart is untouched,
 *   nothing is completed, and the notice explains it.
 * - `?paypal=return&token=...`: the returned token must equal the PayPal order
 *   id on this cart's payment session. Only then is the cart completed, with
 *   the same `placeOrder()` Manual Payment and Stripe use. A mismatch, a
 *   missing session or a missing token shows an error and completes nothing —
 *   landing on the return URL is never taken as proof of payment.
 *
 * The return parameters are one-shot: they are removed from the URL as soon as
 * they are handled, and an in-flight marker in `sessionStorage` stops a reload
 * from starting a second completion for the same PayPal order.
 */
const PaypalReturnHandler = ({ cart }: PaypalReturnHandlerProps) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)

  const handledQuery = useRef<string | null>(null)
  const query = searchParams?.toString() ?? ""

  useEffect(() => {
    if (handledQuery.current === query) {
      return
    }
    handledQuery.current = query

    const params = new URLSearchParams(query)
    const decision = decidePaypalReturn(params, getPaypalSession(cart))

    if (decision.action === "none") {
      return
    }

    const remainingQuery = stripPaypalReturnParams(params)
    const cleanUrl = remainingQuery ? `${pathname}?${remainingQuery}` : pathname

    if (decision.action !== "place-order") {
      // Drop the one-shot parameters before showing the result, so a refresh
      // or a back navigation cannot replay this attempt.
      router.replace(cleanUrl, { scroll: false })

      if (decision.action === "cancel") {
        setError(null)
        setNotice(decision.message ?? null)
      } else {
        setNotice(null)
        setError(decision.message ?? null)
      }
      return
    }

    const token = (params.get(PAYPAL_TOKEN_PARAM) ?? "").trim()
    const markerKey = `paypal-return:${token}`

    try {
      const startedAt = Number(window.sessionStorage.getItem(markerKey))
      if (startedAt && Date.now() - startedAt < IN_FLIGHT_MS) {
        setError(
          "This PayPal approval is already being confirmed. Check your orders before trying again."
        )
        return
      }
      window.sessionStorage.setItem(markerKey, String(Date.now()))
    } catch {
      // Storage can be unavailable (private mode); the ref guard above still
      // covers this mount.
    }

    setNotice(null)
    setError(null)
    setCompleting(true)

    const clearInFlight = () => {
      try {
        window.sessionStorage.removeItem(markerKey)
      } catch {
        // Storage can be unavailable in private mode.
      }
    }

    placeOrder()
      .then(() => {
        // placeOrder redirects to the confirmation page on success; reaching
        // here means the cart was not completed.
        clearInFlight()
        setCompleting(false)
        setError(
          "The order was not completed. Please return to payment and try again."
        )
        router.replace(cleanUrl, { scroll: false })
      })
      .catch((err: unknown) => {
        clearInFlight()
        setCompleting(false)
        setError(
          err instanceof Error ? err.message : "The order could not be completed. Please try again."
        )
        router.replace(cleanUrl, { scroll: false })
      })
  }, [query, pathname, router, cart])

  if (!notice && !error && !completing) {
    return null
  }

  return (
    <div className="content-container pt-8">
      {completing && (
        <div
          className="rounded-rounded border border-ui-border-base bg-ui-bg-subtle px-4 py-3 text-small-regular text-ui-fg-base"
          data-testid="paypal-return-progress"
          role="status"
        >
          Confirming your PayPal payment and placing the order…
        </div>
      )}
      {notice && (
        <div
          className="rounded-rounded border border-ui-border-base bg-ui-bg-subtle px-4 py-3 text-small-regular text-ui-fg-base"
          data-testid="paypal-return-notice"
          role="status"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          className="rounded-rounded border border-rose-500 bg-rose-50 px-4 py-3 text-small-regular text-rose-600"
          data-testid="paypal-return-error"
          role="alert"
        >
          {error}
        </div>
      )}
    </div>
  )
}

export default PaypalReturnHandler
