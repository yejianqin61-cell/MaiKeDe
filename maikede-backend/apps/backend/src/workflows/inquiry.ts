import { createHash } from "node:crypto"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { INQUIRY_MODULE } from "../modules/inquiry"
import type InquiryModuleService from "../modules/inquiry/service"

export type CreateInquiryInput = {
  access_key_hash: string
  product_id: string
  customer_name: string
  email: string
  quantity: number
  requirements: string
}

export type QuoteInquiryInput = {
  id: string
  quote_amount: number
  quote_currency: string
  quote_note: string
}

export const hashInquiryKey = (key: string) =>
  createHash("sha256").update(key).digest("hex")

const createInquiryStep = createStep(
  "create-inquiry",
  async (input: CreateInquiryInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as {
      graph: (input: object) => Promise<{ data: Array<{ id: string; title: string; status: string }> }>
    }
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "title", "status"],
      filters: { id: input.product_id },
    })
    if (data[0]?.status !== "published") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Product is unavailable")
    }
    const service = container.resolve<InquiryModuleService>(INQUIRY_MODULE)
    const inquiry = await service.createInquiries({
      ...input,
      product_title: data[0].title,
    })
    return new StepResponse(inquiry, inquiry.id)
  },
  async (id: string | undefined, { container }) => {
    if (id) {
      await container.resolve<InquiryModuleService>(INQUIRY_MODULE).deleteInquiries(id)
    }
  }
)

export const createInquiryWorkflow = createWorkflow(
  "create-inquiry",
  (input: CreateInquiryInput) => new WorkflowResponse(createInquiryStep(input))
)

const quoteInquiryStep = createStep(
  "quote-inquiry",
  async (input: QuoteInquiryInput, { container }) => {
    const service = container.resolve<InquiryModuleService>(INQUIRY_MODULE)
    const inquiry = await service.retrieveInquiry(input.id)
    if (inquiry.status !== "submitted") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Inquiry has already been quoted")
    }
    return new StepResponse(await service.updateInquiries({
      id: input.id,
      status: "quoted",
      quote_amount: input.quote_amount,
      quote_currency: input.quote_currency,
      quote_note: input.quote_note,
    }))
  }
)

export const quoteInquiryWorkflow = createWorkflow(
  "quote-inquiry",
  (input: QuoteInquiryInput) => new WorkflowResponse(quoteInquiryStep(input))
)
