import { defineRouteConfig } from "@medusajs/admin-sdk"
import Medusa from "@medusajs/js-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Table,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { FormEvent, useCallback, useEffect, useState } from "react"

/**
 * B2 / R-5 merchant side: list custom quote requests and reply with a quote.
 *
 * Amounts are entered and stored in the smallest currency unit, matching
 * POST /admin/inquiries/:id/quote (12000 = USD 120.00).
 */
const sdk = new Medusa({ baseUrl: "/", auth: { type: "session" } })

type InquiryStatus = "submitted" | "quoted" | "closed"

type Inquiry = {
  id: string
  status: InquiryStatus
  product_title: string
  customer_name: string
  email: string
  quantity: number
  requirements: string
  quote_amount: number | null
  quote_currency: string | null
  quote_note: string | null
  created_at: string
}

const statusLabel: Record<InquiryStatus, string> = {
  submitted: "Awaiting quote",
  quoted: "Quoted",
  closed: "Closed",
}

const statusColor: Record<InquiryStatus, "orange" | "green" | "grey"> = {
  submitted: "orange",
  quoted: "green",
  closed: "grey",
}

const formatMinorAmount = (amount: number, currency: string) => {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency })
    .resolvedOptions().maximumFractionDigits ?? 2
  return `${currency} ${(amount / 10 ** digits).toFixed(digits)}`
}

const formatDate = (iso: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString()
}

const InquiriesPage = () => {
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [amount, setAmount] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await sdk.client.fetch<{ inquiries: Inquiry[] }>(
        "/admin/inquiries",
        { method: "GET" }
      )
      setInquiries(response.inquiries)
      setLoadError(null)
    } catch (caught) {
      setLoadError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Could not load inquiries."
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const selected = inquiries.find((inquiry) => inquiry.id === selectedId) ?? null

  const startQuote = (inquiry: Inquiry) => {
    setSelectedId(inquiry.id)
    setFormError(null)
    setAmount(
      inquiry.quote_amount !== null ? String(inquiry.quote_amount) : ""
    )
    setCurrency(inquiry.quote_currency ?? "USD")
    setNote(inquiry.quote_note ?? "")
  }

  const submitQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) {
      return
    }
    const trimmedAmount = amount.trim()
    if (!/^\d+$/.test(trimmedAmount) || Number(trimmedAmount) > 1000000000) {
      setFormError(
        "Enter a whole amount from 0 to 1000000000 in the smallest currency unit."
      )
      return
    }
    const upperCurrency = currency.trim().toUpperCase()
    if (!/^[A-Z]{3}$/.test(upperCurrency)) {
      setFormError("Currency must be a three-letter code such as USD or EUR.")
      return
    }
    if (note.trim().length === 0) {
      setFormError("Add a short note for the customer.")
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      await sdk.client.fetch(`/admin/inquiries/${selected.id}/quote`, {
        method: "POST",
        body: {
          quote_amount: Number(trimmedAmount),
          quote_currency: upperCurrency,
          quote_note: note.trim(),
        },
      })
      toast.success("Quote sent to the customer")
      setSelectedId(null)
      setAmount("")
      setNote("")
      await load()
    } catch (caught) {
      setFormError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Could not save the quote."
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-4" data-testid="admin-inquiries-page">
      <Container>
        <div className="flex items-center justify-between mb-4">
          <div>
            <Heading level="h1">Inquiries</Heading>
            <Text className="text-ui-fg-subtle" size="small">
              Custom quote requests from the storefront. A quote never creates
              an order.
            </Text>
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => void load()}
            isLoading={loading}
            data-testid="admin-inquiry-refresh"
          >
            Refresh
          </Button>
        </div>

        {loadError && (
          <Text
            className="text-ui-fg-error mb-4"
            data-testid="admin-inquiry-error"
          >
            {loadError}
          </Text>
        )}

        {inquiries.length === 0 && !loading ? (
          <Text className="text-ui-fg-subtle" data-testid="inquiry-empty">
            No inquiries yet.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Received</Table.HeaderCell>
                <Table.HeaderCell>Product</Table.HeaderCell>
                <Table.HeaderCell>Customer</Table.HeaderCell>
                <Table.HeaderCell className="text-right">
                  Quantity
                </Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Quote</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {inquiries.map((inquiry) => (
                <Table.Row
                  key={inquiry.id}
                  data-testid={`inquiry-row-${inquiry.id}`}
                >
                  <Table.Cell>{formatDate(inquiry.created_at)}</Table.Cell>
                  <Table.Cell>{inquiry.product_title}</Table.Cell>
                  <Table.Cell>
                    <div className="flex flex-col">
                      <span>{inquiry.customer_name}</span>
                      <span className="text-ui-fg-subtle text-small-regular">
                        {inquiry.email}
                      </span>
                    </div>
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    {inquiry.quantity}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge color={statusColor[inquiry.status]} size="small">
                      {statusLabel[inquiry.status]}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell data-testid={`inquiry-quote-${inquiry.id}`}>
                    {inquiry.quote_amount !== null && inquiry.quote_currency
                      ? formatMinorAmount(
                          inquiry.quote_amount,
                          inquiry.quote_currency
                        )
                      : "—"}
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => startQuote(inquiry)}
                      data-testid={`inquiry-quote-button-${inquiry.id}`}
                    >
                      Reply quote
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>

      {selected && (
        <Container data-testid="quote-form">
          <Heading level="h2" className="mb-1">
            Reply to {selected.product_title}
          </Heading>
          <Text className="text-ui-fg-subtle mb-4" size="small">
            {selected.customer_name} · {selected.email} · quantity{" "}
            {selected.quantity}
          </Text>
          <Text className="mb-4">{selected.requirements}</Text>
          <form className="flex flex-col gap-y-4" onSubmit={submitQuote}>
            <div className="flex flex-col gap-y-1 max-w-[240px]">
              <Label htmlFor="quote-amount">
                Amount (smallest currency unit)
              </Label>
              <Input
                id="quote-amount"
                data-testid="quote-amount"
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="12000"
                required
              />
              <Text className="text-ui-fg-subtle text-small-regular">
                Stored as an integer. 12000 = USD 120.00.
              </Text>
            </div>
            <div className="flex flex-col gap-y-1 max-w-[120px]">
              <Label htmlFor="quote-currency">Currency</Label>
              <Input
                id="quote-currency"
                data-testid="quote-currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                maxLength={3}
                required
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="quote-note">Note to customer</Label>
              <Textarea
                id="quote-note"
                data-testid="quote-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                required
              />
            </div>
            {formError && (
              <Text className="text-ui-fg-error" data-testid="quote-form-error">
                {formError}
              </Text>
            )}
            <div className="flex gap-x-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={saving}
                data-testid="quote-submit"
              >
                Save quote
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSelectedId(null)}
                data-testid="quote-cancel"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Inquiries",
})

export default InquiriesPage
