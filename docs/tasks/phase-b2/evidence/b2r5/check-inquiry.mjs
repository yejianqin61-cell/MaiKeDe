const base = process.env.R5_BASE || "http://127.0.0.1:9400"
const email = process.env.R5_ADMIN_EMAIL || "r5-inquiry-test@example.invalid"
const password = process.env.R5_ADMIN_PASSWORD
if (!password) throw new Error("R5_ADMIN_PASSWORD is required")

async function call(path, { token, key, ...options } = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(key ? { "x-publishable-api-key": key } : {}),
      ...options.headers,
    },
  })
  const body = await response.json().catch(() => ({}))
  return { status: response.status, body }
}

const checks = []
function check(name, condition, detail) {
  checks.push({ name, pass: !!condition, detail })
  console.log(`${condition ? "PASS" : "FAIL"} ${name}: ${detail}`)
}

const auth = await call("/auth/user/emailpass", {
  method: "POST", body: JSON.stringify({ email, password }),
})
const token = auth.body.token
check("admin login", auth.status === 200 && !!token, `HTTP ${auth.status}`)
if (!token) process.exit(1)

const unauthAdmin = await call("/admin/inquiries")
check("anonymous admin list denied", unauthAdmin.status === 401, `HTTP ${unauthAdmin.status}`)

const products = await call("/admin/products?limit=100", { token })
const product = products.body.products?.find((p) => p.status === "published")
check("published fixture exists", !!product, product ? product.id : "none")
if (!product) process.exit(1)

const keys = await call("/admin/api-keys?type=publishable&limit=100", { token })
const key = keys.body.api_keys?.find((k) => k.type === "publishable")?.token
check("publishable key exists", !!key, `HTTP ${keys.status}, count ${keys.body.count ?? "?"}`)
if (!key) process.exit(1)

const invalid = await call("/store/inquiries", {
  key, method: "POST", body: JSON.stringify({
    product_id: product.id, customer_name: "R5 Test", email: "r5@example.invalid",
    quantity: 0, requirements: "sample",
  }),
})
check("invalid quantity rejected", invalid.status === 400, `HTTP ${invalid.status}`)

const created = await call("/store/inquiries", {
  key, method: "POST", body: JSON.stringify({
    product_id: product.id, customer_name: "R5 Test", email: "r5@example.invalid",
    quantity: 12, requirements: "R5 test quotation",
  }),
})
const id = created.body.inquiry?.id
const accessKey = created.body.access_key
check("store creates inquiry", created.status === 201 && !!id && !!accessKey,
  `HTTP ${created.status}, id ${id ?? "none"}`)
if (!id || !accessKey) {
  console.log(JSON.stringify({ error: created.body.message }))
  process.exit(1)
}

const noKey = await call(`/store/inquiries/${id}`, { key })
const wrongKey = await call(`/store/inquiries/${id}`, {
  key, headers: { "x-inquiry-access-key": "a".repeat(64) },
})
check("missing inquiry key denied", noKey.status === 404, `HTTP ${noKey.status}`)
check("wrong inquiry key denied", wrongKey.status === 404, `HTTP ${wrongKey.status}`)

const listed = await call("/admin/inquiries", { token })
check("admin lists inquiry", listed.status === 200 &&
  listed.body.inquiries?.some((i) => i.id === id), `HTTP ${listed.status}`)
check("list omits secret hash", !listed.body.inquiries?.some((i) => "access_key_hash" in i), "hash hidden")

const quoted = await call(`/admin/inquiries/${id}/quote`, {
  token, method: "POST", body: JSON.stringify({
    quote_amount: 12000, quote_currency: "USD", quote_note: "R5 sample quote",
  }),
})
check("admin quotes", quoted.status === 200 && quoted.body.inquiry?.status === "quoted",
  `HTTP ${quoted.status}, status ${quoted.body.inquiry?.status ?? "none"}`)

const read = await call(`/store/inquiries/${id}`, {
  key, headers: { "x-inquiry-access-key": accessKey },
})
check("owner reads quote", read.status === 200 &&
  read.body.inquiry?.quote_amount === 12000, `HTTP ${read.status}, amount ${read.body.inquiry?.quote_amount ?? "none"}`)
check("owner response omits hash", !read.body.inquiry?.access_key_hash, "hash hidden")

console.log(`RESULT ${checks.filter((c) => c.pass).length}/${checks.length}`)
if (checks.some((c) => !c.pass)) process.exitCode = 1
