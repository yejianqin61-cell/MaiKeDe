/**
 * Phase B2 / R-6: "required certification" publication gate.
 *
 * The rule lives on the category (`metadata.required_certifications`) and the
 * evidence lives on the product (`metadata.certification_*`, the reserved keys
 * documented in docs/tasks/phase-b2/attribute-template.md). This module only
 * decides whether a product may be `published`; it writes nothing.
 *
 * Rule format accepted on `product_category.metadata.required_certifications`:
 *   ["OEKO-TEX"]                                        -> type + number required
 *   ["OEKO-TEX", "CE"]                                  -> any one of the types
 *   [{ "type": "OEKO-TEX", "require_file": true }]      -> also a certificate file/URL
 *   "OEKO-TEX"                                          -> one type, same as the array form
 * A product carries one certificate, so several types on one category are
 * alternatives, not a list of everything at once. Which fields the certificate
 * must have is decided by the alternative the product actually holds: a
 * category listing `OEKO-TEX` (file required) or `CE` (file not required)
 * accepts a CE certificate with its number and no file.
 * Type matching ignores case, spaces, underscores and hyphens, so
 * `OEKO-TEX`, `oeko tex` and `oeko_tex` are the same certification.
 */
export type CategoryLike = {
  id: string
  name?: string | null
  parent_category_id?: string | null
  metadata?: Record<string, unknown> | null
}

export type ProductLike = {
  id?: string
  handle?: string | null
  status?: string | null
  categories?: ({ id?: string | null } | null)[] | null
  metadata?: Record<string, unknown> | null
}

export type CertificationRequirement = {
  category_id: string
  category_path: string
  certification_type: string
  require_file: boolean
}

export type CertificationViolation = {
  category_id: string
  category_path: string
  certification_type: string
  missing_fields: string[]
}

export type PublicationGate = {
  status: string
  required: CertificationRequirement[]
  violations: CertificationViolation[]
  ok: boolean
  message: string
}

export const CERTIFICATION_FIELDS = {
  type: "certification_type",
  number: "certification_number",
  file: "certification_file_url",
} as const

const asText = (value: unknown): string => {
  if (typeof value === "string") {
    return value.trim()
  }
  if (value === null || value === undefined) {
    return ""
  }
  return String(value).trim()
}

/** `OEKO-TEX` == `oeko tex` == `oeko_tex` */
export const normalizeCertificationType = (value: unknown): string =>
  asText(value).toLowerCase().replace(/[\s_]+/g, "-")

/** Walks `parent_category_id` so a rule set on a parent category also covers children. */
export const categoryPath = (
  category: CategoryLike,
  byId: Map<string, CategoryLike>
): string => {
  const names: string[] = [asText(category.name) || category.id]
  const seen = new Set<string>([category.id])
  let current: CategoryLike | undefined = category
  while (current?.parent_category_id && !seen.has(current.parent_category_id)) {
    const parent = byId.get(current.parent_category_id)
    if (!parent) {
      break
    }
    seen.add(parent.id)
    names.unshift(asText(parent.name) || parent.id)
    current = parent
  }
  return names.join(" > ")
}

const readRequirementsOf = (
  category: CategoryLike,
  byId: Map<string, CategoryLike>
): CertificationRequirement[] => {
  const raw = category.metadata?.required_certifications
  const entries: unknown[] = Array.isArray(raw) ? raw : raw ? [raw] : []
  const requirements: CertificationRequirement[] = []
  for (const entry of entries) {
    if (typeof entry === "string") {
      const certificationType = entry.trim()
      if (certificationType) {
        requirements.push({
          category_id: category.id,
          category_path: categoryPath(category, byId),
          certification_type: certificationType,
          require_file: false,
        })
      }
      continue
    }
    if (entry && typeof entry === "object") {
      const record = entry as Record<string, unknown>
      const certificationType = asText(record.type ?? record.certification_type)
      if (certificationType) {
        requirements.push({
          category_id: category.id,
          category_path: categoryPath(category, byId),
          certification_type: certificationType,
          require_file: record.require_file === true,
        })
      }
    }
  }
  return requirements
}

/**
 * Every requirement that applies to a product: the product's own categories
 * plus all of their ancestors, de-duplicated by category and certification type.
 */
export const collectRequirements = (
  product: ProductLike,
  byId: Map<string, CategoryLike>
): CertificationRequirement[] => {
  const seen = new Set<string>()
  const requirements: CertificationRequirement[] = []
  const visitedCategories = new Set<string>()
  const visit = (categoryId?: string | null) => {
    if (!categoryId || visitedCategories.has(categoryId)) {
      return
    }
    visitedCategories.add(categoryId)
    const category = byId.get(categoryId)
    if (!category) {
      return
    }
    for (const requirement of readRequirementsOf(category, byId)) {
      const key = `${requirement.category_id}|${normalizeCertificationType(
        requirement.certification_type
      )}`
      if (!seen.has(key)) {
        seen.add(key)
        requirements.push(requirement)
      }
    }
    visit(category.parent_category_id)
  }
  for (const category of product.categories ?? []) {
    visit(category?.id)
  }
  return requirements
}

const readProductCertification = (product: ProductLike) => {
  const metadata = product.metadata ?? {}
  return {
    type: asText(metadata[CERTIFICATION_FIELDS.type]),
    number: asText(metadata[CERTIFICATION_FIELDS.number]),
    file: asText(metadata[CERTIFICATION_FIELDS.file]),
  }
}

const buildMessage = (
  product: ProductLike,
  violations: CertificationViolation[]
): string => {
  const handle = product.handle || product.id || "(unknown)"
  const parts = violations.map(
    (violation) =>
      `类目 "${violation.category_path}" 要求认证 "${
        violation.certification_type
      }"，缺少 ${violation.missing_fields.join(" / ")}。`
  )
  const english = violations.map(
    (violation) =>
      `category "${violation.category_path}" requires certification "${
        violation.certification_type
      }"; missing ${violation.missing_fields.join(" / ")}.`
  )
  const wantsFile = violations.some((violation) =>
    violation.missing_fields.includes(CERTIFICATION_FIELDS.file)
  )
  const hint = wantsFile
    ? `请在商品元数据里补齐 ${CERTIFICATION_FIELDS.type} / ${CERTIFICATION_FIELDS.number} / ${CERTIFICATION_FIELDS.file}（该认证要求证书附件）后重试。`
    : `请在商品元数据里补齐 ${CERTIFICATION_FIELDS.type} / ${CERTIFICATION_FIELDS.number} 后重试。`
  return (
    `[publication-blocked] 商品 "${handle}" 无法上架：${parts.join(" ")}${hint} ` +
    `/ Publication blocked for product "${handle}": ${english.join(" ")}`
  )
}

/**
 * Evaluates whether `product` may end up `published`.
 * Anything other than `published` is always allowed: the gate only guards 上架.
 * Rules are evaluated per category, and several types on one category are
 * alternatives (a product carries one certificate): the certificate number is
 * always required, and the file only when the alternative the product matches
 * asks for it.
 */
export const evaluatePublication = (
  product: ProductLike,
  categories: Map<string, CategoryLike> | CategoryLike[]
): PublicationGate => {
  const byId =
    categories instanceof Map
      ? categories
      : new Map(categories.map((category) => [category.id, category]))
  const status = asText(product.status)
  const required = collectRequirements(product, byId)
  if (status !== "published" || required.length === 0) {
    return { status, required, violations: [], ok: true, message: "" }
  }

  const certification = readProductCertification(product)
  const productType = normalizeCertificationType(certification.type)

  const groups = new Map<string, CertificationRequirement[]>()
  for (const requirement of required) {
    const group = groups.get(requirement.category_id) ?? []
    group.push(requirement)
    groups.set(requirement.category_id, group)
  }

  const violations: CertificationViolation[] = []
  for (const [categoryId, group] of groups) {
    const missing: string[] = []
    const matched = group.filter(
      (requirement) =>
        !!productType &&
        productType === normalizeCertificationType(requirement.certification_type)
    )
    if (!matched.length) {
      missing.push(CERTIFICATION_FIELDS.type)
    }
    if (!certification.number) {
      missing.push(CERTIFICATION_FIELDS.number)
    }
    // Only the alternative the product actually holds decides whether a file is
    // needed. Before the match nothing is demanded: the type is the first fix.
    if (
      matched.some((requirement) => requirement.require_file) &&
      !certification.file
    ) {
      missing.push(CERTIFICATION_FIELDS.file)
    }
    if (missing.length) {
      violations.push({
        category_id: categoryId,
        category_path: group[0].category_path,
        certification_type: (matched.length ? matched : group)
          .map((requirement) => requirement.certification_type)
          .join(" / "),
        missing_fields: missing,
      })
    }
  }

  const ok = violations.length === 0
  return {
    status,
    required,
    violations,
    ok,
    message: ok ? "" : buildMessage(product, violations),
  }
}
