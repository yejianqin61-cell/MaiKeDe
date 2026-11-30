/**
 * Phase B2 / R-6: wires the certification gate into the two workflows every
 * product entry point runs through, so a product cannot become `published`
 * without the certifications its categories require.
 *
 * Covered entry points (all of them dogfood the core-flows):
 * - Admin UI product page   -> POST /admin/products/:id  -> updateProductsWorkflow
 * - Admin API create product-> POST /admin/products      -> createProductsWorkflow
 * - Admin API batch update  -> POST /admin/products/batch -> batchProductsWorkflow
 * - CSV / Excel import      -> batchProductsWorkflow (same two workflows inside)
 * - Native product import   -> chunked create/update of the same workflows
 *
 * The hook runs after the write step; a rejection throws, the workflow fails and
 * the product keeps its previous status (verified in
 * docs/tasks/phase-b2/certification-publish-gate.md).
 *
 * Loaded automatically: the backend loads every file under `src/workflows`
 * (including `src/workflows/hooks`) on boot, on `medusa exec` and on
 * `medusa db:migrate`.
 */
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  evaluatePublication,
  type CategoryLike,
  type ProductLike,
} from "../../lib/certification-gate"

const PRODUCT_FIELDS = [
  "id",
  "handle",
  "status",
  "metadata",
  "categories.id",
  "categories.name",
  "categories.parent_category_id",
  "categories.metadata",
]

type HookContainer = {
  resolve: (key: string) => unknown
}

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Record<string, unknown>[] }>
}

const enforceCertificationGate = async (
  container: HookContainer,
  products: ProductLike[] | undefined
): Promise<void> => {
  const ids = (products ?? [])
    .map((product) => product?.id)
    .filter((id): id is string => !!id)
  if (!ids.length) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data: stored } = await query.graph({
    entity: "product",
    fields: PRODUCT_FIELDS,
    filters: { id: ids },
  })
  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "parent_category_id", "metadata"],
  })

  // The workflow payload carries the post-write product; the stored row carries
  // the category links. Merge both so a stale read cannot skip the gate.
  const payloadById = new Map(
    (products ?? [])
      .filter((product) => !!product?.id)
      .map((product) => [product.id as string, product])
  )
  const merged: ProductLike[] = stored.map((row) => {
    const product = row as unknown as ProductLike
    const payload = payloadById.get(product.id as string)
    return {
      id: product.id,
      handle: payload?.handle ?? product.handle,
      status: payload?.status ?? product.status,
      metadata: payload?.metadata ?? product.metadata,
      categories: product.categories ?? payload?.categories ?? [],
    }
  })
  for (const [id, payload] of payloadById) {
    if (!merged.some((product) => product.id === id)) {
      merged.push(payload)
    }
  }

  const blocked = merged
    .map((product) => evaluatePublication(product, categories as CategoryLike[]))
    .filter((result) => !result.ok)

  if (blocked.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      blocked.map((result) => result.message).join("\n")
    )
  }
}

createProductsWorkflow.hooks.productsCreated(
  async ({ products }: { products?: ProductLike[] }, context: { container: HookContainer }) => {
    await enforceCertificationGate(context.container, products)
  }
)

updateProductsWorkflow.hooks.productsUpdated(
  async ({ products }: { products?: ProductLike[] }, context: { container: HookContainer }) => {
    await enforceCertificationGate(context.container, products)
  }
)
