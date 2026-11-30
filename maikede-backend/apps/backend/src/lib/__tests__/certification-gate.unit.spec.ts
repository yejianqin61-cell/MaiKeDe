import {
  evaluatePublication,
  normalizeCertificationType,
  type CategoryLike,
} from "../certification-gate"

const cat = (
  id: string,
  name: string,
  parent: string | null = null,
  required?: unknown
): CategoryLike => ({
  id,
  name,
  parent_category_id: parent,
  metadata: required === undefined ? {} : { required_certifications: required },
})

const product = (overrides: Record<string, unknown> = {}) => ({
  id: "prod_test",
  handle: "test-handle",
  status: "published",
  categories: [{ id: "cat_child" }],
  metadata: {},
  ...overrides,
})

const tree = () => [cat("cat_root", "Workwear"), cat("cat_child", "Jackets", "cat_root")]

describe("certification gate", () => {
  it("normalizes certification type spellings", () => {
    expect(normalizeCertificationType(" OEKO TEX ")).toBe("oeko-tex")
    expect(normalizeCertificationType("oeko_tex")).toBe("oeko-tex")
    expect(normalizeCertificationType("OEKO-TEX")).toBe("oeko-tex")
  })

  it("lets a draft through even when the category requires certification", () => {
    const categories = [cat("cat_child", "Jackets", null, ["OEKO-TEX"])]
    const gate = evaluatePublication(product({ status: "draft" }), categories)
    expect(gate.ok).toBe(true)
    expect(gate.violations).toHaveLength(0)
  })

  it("lets a published product through when no category requires certification", () => {
    const gate = evaluatePublication(product(), tree())
    expect(gate.ok).toBe(true)
    expect(gate.required).toHaveLength(0)
  })

  it("blocks a published product without certification and names what is missing", () => {
    const categories = [cat("cat_child", "Jackets", null, ["OEKO-TEX"])]
    const gate = evaluatePublication(product(), categories)
    expect(gate.ok).toBe(false)
    expect(gate.violations[0].missing_fields).toEqual([
      "certification_type",
      "certification_number",
    ])
    expect(gate.message).toContain("Jackets")
    expect(gate.message).toContain("OEKO-TEX")
    expect(gate.message).toContain("[publication-blocked]")
    expect(gate.message).toContain("Publication blocked")
  })

  it("accepts a matching certification regardless of case and separators", () => {
    const categories = [cat("cat_child", "Jackets", null, ["OEKO-TEX"])]
    const gate = evaluatePublication(
      product({
        metadata: {
          certification_type: "oeko_tex",
          certification_number: "B2R6-001",
        },
      }),
      categories
    )
    expect(gate.ok).toBe(true)
  })

  it("rejects a certificate of a different certification type", () => {
    const categories = [cat("cat_child", "Jackets", null, ["OEKO-TEX"])]
    const gate = evaluatePublication(
      product({
        metadata: { certification_type: "CE", certification_number: "CE-1" },
      }),
      categories
    )
    expect(gate.ok).toBe(false)
    expect(gate.violations[0].missing_fields).toEqual(["certification_type"])
  })

  it("accepts either of two required certification types", () => {
    const categories = [cat("cat_child", "Jackets", null, ["OEKO-TEX", "CE"])]
    const gate = evaluatePublication(
      product({
        metadata: { certification_type: "CE", certification_number: "CE-1" },
      }),
      categories
    )
    expect(gate.required).toHaveLength(2)
    expect(gate.ok).toBe(true)
  })

  it("requires the certificate file when the rule asks for it", () => {
    const categories = [
      cat("cat_child", "Jackets", null, [{ type: "OEKO-TEX", require_file: true }]),
    ]
    const withoutFile = evaluatePublication(
      product({
        metadata: { certification_type: "OEKO-TEX", certification_number: "1" },
      }),
      categories
    )
    expect(withoutFile.ok).toBe(false)
    expect(withoutFile.violations[0].missing_fields).toEqual([
      "certification_file_url",
    ])
    const withFile = evaluatePublication(
      product({
        metadata: {
          certification_type: "OEKO-TEX",
          certification_number: "1",
          certification_file_url: "https://example.com/cert.pdf",
        },
      }),
      categories
    )
    expect(withFile.ok).toBe(true)
  })

  it("requires the file only for the alternative the product actually holds", () => {
    const categories = [
      cat("cat_child", "Jackets", null, [
        { type: "OEKO-TEX", require_file: true },
        { type: "CE", require_file: false },
      ]),
    ]
    const ce = evaluatePublication(
      product({
        metadata: { certification_type: "CE", certification_number: "CE-7" },
      }),
      categories
    )
    expect(ce.ok).toBe(true)
    expect(ce.message).toBe("")

    const oeko = evaluatePublication(
      product({
        metadata: { certification_type: "OEKO-TEX", certification_number: "OK-7" },
      }),
      categories
    )
    expect(oeko.ok).toBe(false)
    expect(oeko.violations[0].missing_fields).toEqual(["certification_file_url"])

    const oekoWithFile = evaluatePublication(
      product({
        metadata: {
          certification_type: "OEKO-TEX",
          certification_number: "OK-7",
          certification_file_url: "https://example.com/ok.pdf",
        },
      }),
      categories
    )
    expect(oekoWithFile.ok).toBe(true)
  })

  it("does not ask for a file before any alternative matches", () => {
    const categories = [
      cat("cat_child", "Jackets", null, [
        { type: "OEKO-TEX", require_file: true },
        { type: "CE", require_file: false },
      ]),
    ]
    const noType = evaluatePublication(
      product({ metadata: { certification_number: "X-1" } }),
      categories
    )
    expect(noType.ok).toBe(false)
    expect(noType.violations[0].missing_fields).toEqual(["certification_type"])
    expect(noType.message).not.toContain("certification_file_url")
    expect(noType.message).toContain("OEKO-TEX / CE")

    const wrongType = evaluatePublication(
      product({
        metadata: { certification_type: "GOTS", certification_number: "G-1" },
      }),
      categories
    )
    expect(wrongType.violations[0].missing_fields).toEqual(["certification_type"])
  })

  it("keeps the stricter file rule when the same type is listed twice", () => {
    const categories = [
      cat("cat_child", "Jackets", null, [
        { type: "OEKO-TEX", require_file: true },
        { type: "OEKO-TEX", require_file: false },
      ]),
    ]
    const gate = evaluatePublication(
      product({
        metadata: { certification_type: "OEKO-TEX", certification_number: "1" },
      }),
      categories
    )
    expect(gate.ok).toBe(false)
    expect(gate.violations[0].missing_fields).toEqual(["certification_file_url"])
  })

  it("still requires the number for an alternative that needs no file", () => {
    const categories = [
      cat("cat_child", "Jackets", null, [
        { type: "OEKO-TEX", require_file: true },
        { type: "CE", require_file: false },
      ]),
    ]
    const gate = evaluatePublication(
      product({ metadata: { certification_type: "CE" } }),
      categories
    )
    expect(gate.ok).toBe(false)
    expect(gate.violations[0].missing_fields).toEqual(["certification_number"])
  })

  it("applies a rule set on the parent category to child products", () => {
    const categories = [cat("cat_root", "Workwear", null, ["OEKO-TEX"]), cat("cat_child", "Jackets", "cat_root")]
    const gate = evaluatePublication(product(), categories)
    expect(gate.ok).toBe(false)
    expect(gate.required[0].category_path).toBe("Workwear")
  })

  it("accepts the single-string rule form", () => {
    const categories = [cat("cat_child", "Jackets", null, "OEKO-TEX")]
    expect(evaluatePublication(product(), categories).ok).toBe(false)
    expect(
      evaluatePublication(
        product({
          metadata: { certification_type: "OEKO-TEX", certification_number: "1" },
        }),
        categories
      ).ok
    ).toBe(true)
  })

  it("ignores categories the product does not belong to", () => {
    const categories = [
      cat("cat_other", "Other", null, ["OEKO-TEX"]),
      cat("cat_child", "Jackets", null),
    ]
    expect(evaluatePublication(product(), categories).ok).toBe(true)
  })
})
