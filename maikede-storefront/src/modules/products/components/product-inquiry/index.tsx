"use client"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { Button, Heading, Input, Label, Text, Textarea } from "@medusajs/ui"
import { FormEvent, useCallback, useEffect, useState } from "react"

/**
 * B2 / R-5 customer side: request a custom quote for a published product.
 *
 * The quote request is independent from cart and order. The one-time access
 * access key returned by the API stays in this browser's sessionStorage and is only
 * ever sent back as the x-inquiry-access-key header, never in a URL or in the
 * rendered DOM.
 */
// ponytail: Session-only access covers B2 without accounts; add account recovery when cross-device access is required.
const STORAGE_KEY = "maikede.inquiries"

type StoredInquiry = {
  id: string
  access_key: string
}

type PublicInquiry = {
  id: string
  status: "submitted" | "quoted" | "closed"
  product_title: string
  quantity: number
  requirements: string
  quote_amount: number | null
  quote_currency: string | null
  quote_note: string | null
}

type InquiryStore = Record<string, StoredInquiry[]>

const readStore = (): InquiryStore => {
  if (typeof window === "undefined") {
    return {}
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as InquiryStore) : {}
  } catch {
    return {}
  }
}

const writeStore = (store: InquiryStore) => {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

const statusLabel = (status: PublicInquiry["status"]) => {
  switch (status) {
    case "quoted":
      return "Quote ready"
    case "closed":
      return "Closed"
    default:
      return "Awaiting quote"
  }
}

const formatMinorAmount = (amount: number, currency: string) => {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency })
    .resolvedOptions().maximumFractionDigits ?? 2
  return `${currency} ${(amount / 10 ** digits).toFixed(digits)}`
}

type ProductInquiryProps = {
  product: HttpTypes.StoreProduct
}

const ProductInquiry = ({ product }: ProductInquiryProps) => {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [requirements, setRequirements] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [stored, setStored] = useState<StoredInquiry[]>([])
  const [quotes, setQuotes] = useState<Record<string, PublicInquiry>>({})
  const [loadingQuotes, setLoadingQuotes] = useState(false)

  useEffect(() => {
    setStored(readStore()[product.id] ?? [])
  }, [product.id])

  const loadQuotes = useCallback(async (items: StoredInquiry[]) => {
    if (items.length === 0) {
      return
    }
    setLoadingQuotes(true)
    const loaded: Record<string, PublicInquiry> = {}
    await Promise.all(
      items.map(async (item) => {
        try {
          const { inquiry } = await sdk.client.fetch<{ inquiry: PublicInquiry }>(
            `/store/inquiries/${item.id}`,
            {
              method: "GET",
              headers: { "x-inquiry-access-key": item.access_key },
            }
          )
          loaded[item.id] = inquiry
        } catch {
          // A key that no longer resolves (or a deleted inquiry) is skipped.
        }
      })
    )
    setQuotes((previous) => ({ ...previous, ...loaded }))
    setLoadingQuotes(false)
  }, [])

  useEffect(() => {
    void loadQuotes(stored)
  }, [stored, loadQuotes])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setCreatedId(null)

    const parsedQuantity = Number(quantity)
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("Quantity must be a whole number of at least 1.")
      return
    }

    setSubmitting(true)
    try {
      const response = await sdk.client.fetch<{
        inquiry: { id: string }
        access_key: string
      }>("/store/inquiries", {
        method: "POST",
        body: {
          product_id: product.id,
          customer_name: name.trim(),
          email: email.trim(),
          quantity: parsedQuantity,
          requirements: requirements.trim(),
        },
      })

      const store = readStore()
      const next = [
        ...(store[product.id] ?? []),
        { id: response.inquiry.id, access_key: response.access_key },
      ]
      store[product.id] = next
      const saved = writeStore(store)
      setStored(next)
      setCreatedId(response.inquiry.id)
      if (!saved) {
        setError("This browser could not save your access key. Keep this tab open to view the quote.")
      }
      setName("")
      setEmail("")
      setQuantity("1")
      setRequirements("")
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Could not submit the inquiry. Please check the details and try again."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-8 small:flex-row small:gap-x-16">
      <div className="w-full small:max-w-[420px]">
        <Heading level="h2" className="text-xl mb-2">
          Request a custom quote
        </Heading>
        <Text className="text-ui-fg-subtle mb-6">
          Tell us what you need and we will reply with a price. A quote request
          is separate from the cart and does not place an order.
        </Text>
        <form
          className="flex flex-col gap-y-4"
          onSubmit={handleSubmit}
          data-testid="inquiry-form"
        >
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="inquiry-name" className="text-small-regular">
              Name
            </Label>
            <Input
              id="inquiry-name"
              data-testid="inquiry-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="inquiry-email" className="text-small-regular">
              Email
            </Label>
            <Input
              id="inquiry-email"
              data-testid="inquiry-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
            />
          </div>
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="inquiry-quantity" className="text-small-regular">
              Quantity
            </Label>
            <Input
              id="inquiry-quantity"
              data-testid="inquiry-quantity"
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="inquiry-requirements" className="text-small-regular">
              Requirements
            </Label>
            <Textarea
              id="inquiry-requirements"
              data-testid="inquiry-requirements"
              value={requirements}
              onChange={(event) => setRequirements(event.target.value)}
              required
              maxLength={10000}
              rows={4}
            />
          </div>
          {error && (
            <Text className="text-ui-fg-error" data-testid="inquiry-error">
              {error}
            </Text>
          )}
          {createdId && (
            <Text className="text-ui-fg-interactive" data-testid="inquiry-created">
              Inquiry {createdId} sent. Keep this browser tab to check the
              quote.
            </Text>
          )}
          <Button
            type="submit"
            variant="primary"
            className="w-full h-10"
            isLoading={submitting}
            data-testid="inquiry-submit"
          >
            Send inquiry
          </Button>
        </form>
      </div>

      <div className="w-full">
        <div className="flex items-center justify-between mb-2">
          <Heading level="h2" className="text-xl">
            My quote requests
          </Heading>
          <Button
            size="small"
            variant="transparent"
            onClick={() => void loadQuotes(stored)}
            isLoading={loadingQuotes}
            disabled={loadingQuotes || stored.length === 0}
            data-testid="inquiry-refresh"
          >
            Refresh
          </Button>
        </div>
        <Text className="text-ui-fg-subtle mb-6">
          Requests made in this browser for this product. Quotes are shown only
          when this browser holds the matching access key.
        </Text>
        {stored.length === 0 ? (
          <Text className="text-ui-fg-muted" data-testid="inquiry-empty">
            No quote requests from this browser yet.
          </Text>
        ) : (
          <ul className="flex flex-col gap-y-4" data-testid="inquiry-list">
            {stored.map((item) => {
              const inquiry = quotes[item.id]
              return (
                <li
                  key={item.id}
                  className="border rounded-rounded p-4 flex flex-col gap-y-1"
                  data-testid={`inquiry-item-${item.id}`}
                >
                  <Text className="text-small-regular font-medium">
                    {inquiry ? inquiry.product_title : product.title}
                  </Text>
                  <Text className="text-ui-fg-subtle text-small-regular">
                    {inquiry ? statusLabel(inquiry.status) : "Checking status…"}
                  </Text>
                  {inquiry?.status === "quoted" &&
                    inquiry.quote_amount !== null &&
                    inquiry.quote_currency && (
                      <>
                        <Text
                          className="font-medium"
                          data-testid={`inquiry-quote-${item.id}`}
                        >
                          {formatMinorAmount(
                            inquiry.quote_amount,
                            inquiry.quote_currency
                          )}
                        </Text>
                        {inquiry.quote_note && (
                          <Text className="text-ui-fg-subtle text-small-regular">
                            {inquiry.quote_note}
                          </Text>
                        )}
                      </>
                    )}
                  <Text className="text-ui-fg-muted text-xs">
                    Inquiry {item.id}
                  </Text>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

export default ProductInquiry
