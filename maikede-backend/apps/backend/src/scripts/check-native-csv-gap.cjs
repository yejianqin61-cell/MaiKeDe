const assert = require("node:assert/strict")
const path = require("node:path")
const { CSVNormalizer } = require("@medusajs/framework/utils")
const { csv2json } = require("json-2-csv")

const coreFlowsDist = path.dirname(require.resolve("@medusajs/core-flows"))
const { normalizeForExport } = require(path.join(
  coreFlowsDist,
  "product/helpers/normalize-for-export"
))

const metadata = JSON.stringify({
  description_en: "Lightweight sample jacket.",
  description_zh: "\u8f7b\u91cf\u6837\u54c1\u5916\u5957\u3002",
})
const header = "Product Handle,Product Title,Product Description,Product Metadata,Product Category 1,Variant Title,Variant SKU,Variant Option 1 Name,Variant Option 1 Value,Variant Price USD"
const row = (size) => `maikede-b2-fixture,Fixture Jacket,Lightweight sample jacket.,"${metadata.replaceAll('"', '""')}",pcat_child,${size},MKD-B2-${size},Size,${size},29.99`
const csv = [header, row("M"), row("L")].join("\n")

const parsed = csv2json(csv)
assert.equal(typeof parsed[0]["Product Metadata"], "object")
const normalized = new CSVNormalizer(
  parsed.map((entry, index) => CSVNormalizer.preProcess(entry, index + 1))
).proccess()
const product = normalized.toCreate["maikede-b2-fixture"]
assert.equal(Object.keys(normalized.toCreate).length, 1)
assert.deepEqual(product.categories, [{ id: "pcat_child" }])
assert.deepEqual(product.variants.map((variant) => variant.sku), ["MKD-B2-M", "MKD-B2-L"])
assert.equal(product.metadata, undefined)

const exported = normalizeForExport([{
  ...product,
  id: "prod_fixture",
  metadata: JSON.parse(metadata),
  variants: product.variants.map((variant) => ({ ...variant, options: [] })),
}], { regions: [] })
assert.equal(exported.length, 2)
assert.ok(exported.every((entry) => !Object.hasOwn(entry, "Product Metadata")))

console.log("Medusa native CSV: 1 product, 2 SKUs, 1 category parsed; bilingual metadata lost on import and export")
