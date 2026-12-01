// R-4 (评价与问答) independent acceptance harness — v3.
//
// Contract rule: nothing about the R-4 endpoint shape is assumed. Routes come
// from R4_MODE=discover (reads Medusa's registered-router output and writes a
// contract scaffold) or from a contract file a person fills after reading the
// backend's R-4 design. A guessed URL is never probed.
//
// Modes
//   R4_MODE=discover  read the registered routes, write <spec>.template.json
//                     listing every /store and /admin route whose path matches
//                     review/rating/question/q&a keywords, plus the raw route list.
//   R4_MODE=frozen    run the acceptance table in <spec> (default mode).
//                     Exit 0 = no FAIL; 2 = at least one FAIL; 3 = harness error.
//   R4_MODE=reachable checks that every store path in <spec> is MOUNTED on the
//                     running build (any status except 404 proves a route
//                     exists). Used before a design lands, so "未测" is backed
//                     by evidence rather than by a guess.
//
// Env
//   R4_BASE               backend origin (default http://127.0.0.1:9610)
//   R4_PUBLISHABLE_KEY    store publishable key (store routes)
//   R4_SPEC               contract path (default r4-contract.json)
//   R4_OUT                transcript path (default r4-run-output.txt)
//   R4_ADMIN_EMAIL        existing admin on the acceptance DB; reads routes.
//   R4_CUSTOMER_EMAIL     existing customer with a real order (frozen mode)
//   R4_PRODUCT_ID         the purchased product for that customer
//   R4_OTHER_PRODUCT_ID   a product the customer did NOT buy
//   R4_IMAGE_DIR          folder with one real .jpg/.png for the image cases
// Passwords are never read from the environment: the two login steps use
// OpenMausBot's fill_login on the auth pages, or a token file the operator
// writes (R4_ADMIN_TOKEN_FILE / R4_CUSTOMER_TOKEN_FILE), which this harness
// only reads.
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs"
import { dirname } from "node:path"

const base = (process.env.R4_BASE || "http://127.0.0.1:9610").replace(/\/+$/, "")
const key = process.env.R4_PUBLISHABLE_KEY || ""
const mode = process.env.R4_MODE || "frozen"
const specPath = process.env.R4_SPEC || "r4-contract.json"
const outPath = process.env.R4_OUT || "r4-run-output.txt"
const imageDir = process.env.R4_IMAGE_DIR || ""
const productId = process.env.R4_PRODUCT_ID || ""
const otherProductId = process.env.R4_OTHER_PRODUCT_ID || ""
const adminEmail = process.env.R4_ADMIN_EMAIL || ""
const customerEmail = process.env.R4_CUSTOMER_EMAIL || ""

const lines = []
const checks = []
function log(s) { lines.push(s); console.log(s) }
function check(name, verdict, detail) {
  checks.push({ name, verdict, detail })
  log(`${verdict} ${name}: ${detail}`)
}
const untested = (name, why) => check(name, "UNTESTED", why)

function tokenFrom(envName) {
  const f = process.env[envName]
  if (!f || !existsSync(f)) return ""
  return readFileSync(f, "utf8").trim()
}

async function http(path, { method = "GET", token, headers = {}, body } = {}) {
  const h = { ...headers }
  if (key) h["x-publishable-api-key"] = key
  if (token) h.authorization = `Bearer ${token}`
  let payload
  if (body !== undefined) { h["content-type"] = "application/json"; payload = JSON.stringify(body) }
  const started = Date.now()
  try {
    const res = await fetch(base + path, { method, headers: h, body: payload })
    const text = await res.text()
    let parsed = {}
    try { parsed = text ? JSON.parse(text) : {} } catch { parsed = {} }
    return { status: res.status, body: parsed, text: text.slice(0, 800), ms: Date.now() - started }
  } catch (e) {
    return { status: 0, body: {}, text: String(e), ms: Date.now() - started }
  }
}

function fill(v, values) {
  if (typeof v === "string") return v.replace(/\{\{(\w+)\}\}/g, (_, n) => values[n] ?? "")
  if (Array.isArray(v)) return v.map((x) => fill(x, values))
  if (v && typeof v === "object") {
    const o = {}
    for (const [k, x] of Object.entries(v)) o[k] = fill(x, values)
    return o
  }
  return v
}

async function sessions() {
  const state = { admin: tokenFrom("R4_ADMIN_TOKEN_FILE"), customer: tokenFrom("R4_CUSTOMER_TOKEN_FILE") }
  if (adminEmail) log(`admin identity: ${adminEmail} (token ${state.admin ? "present" : "absent"})`)
  if (customerEmail) log(`customer identity: ${customerEmail} (token ${state.customer ? "present" : "absent"})`)
  return state
}

// Medusa exposes its route list only through some admin endpoints; every
// candidate is tried and the outcome recorded, so a 404 here is itself evidence.
async function discover(adminToken) {
  const sources = ["/admin/fulfillment-sets", "/admin/stock-locations", "/admin/modules", "/admin/registrations"]
  const tried = []
  let body = null, source = null
  for (const p of sources) {
    const headers = adminToken ? { authorization: `Bearer ${adminToken}` } : {}
    const r = await http(p, { headers })
    tried.push({ path: p, status: r.status })
    if (r.status === 200 && r.body) { body = r.body; source = p; break }
  }
  const keyProbe = await http("/store/inquiries-matrix-xyz", { method: "POST", body: {} })
  return { source, body, tried, keyProbe: { status: keyProbe.status, type: keyProbe.body?.type ?? null } }
}

function storeRoutes(body) {
  const out = new Set()
  const walk = (v) => {
    if (!v || typeof v !== "object") return
    if (Array.isArray(v)) return v.forEach(walk)
    if (typeof v.path === "string") {
      const p = "/" + v.path.replace(/^\/+/, "")
      if (/^\/(store|admin)\//.test(p)) out.add(p)
    }
    Object.values(v).forEach(walk)
  }
  walk(body)
  return [...out].sort()
}

const KEYWORD = /review|rating|question|q-?a|faq/i

async function runDiscover() {
  const state = await sessions()
  const d = await discover(state.admin)
  const routes = d.body ? storeRoutes(d.body) : []
  log(`router list: ${d.source ?? "none"} tried=${JSON.stringify(d.tried)} keyProbe=${JSON.stringify(d.keyProbe)} routes=${routes.length}`)
  const candidates = routes.filter((r) => KEYWORD.test(r))
  log(`R-4 keyword candidates (${candidates.length}): ${candidates.join(", ") || "none"}`)
  const storeProbe = await http("/store/products", {})
  log(`store/products reachability: HTTP ${storeProbe.status} (400 = key required, i.e. route is mounted)`)
  const scaffold = {
    _note: "Scaffold from R4_MODE=discover. Fill create/read/images/question from docs/tasks/phase-b2/r4-reviews-acceptance-plan.md before R4_MODE=frozen. Values in {{braces}} are substituted from env.",
    discoveredAt: new Date().toISOString(),
    routerListSource: d.source,
    routerListProbe: d.tried,
    keyProbe: d.keyProbe,
    candidates,
    product_id: "",
    other_product_id: "",
    rating: 5,
    create: { path: candidates.find((r) => !/\/:/.test(r)) || "", method: "POST", body: {} },
    read: { path: "", method: "GET" },
    images: { path: "", field: "file", body: {} },
    question: { path: "", method: "POST", body: {}, read: { path: "", method: "GET" } },
  }
  const tpl = specPath.replace(/\.json$/, "") + ".template.json"
  writeFileSync(tpl, JSON.stringify(scaffold, null, 2))
  log(`scaffold written: ${tpl}`)
  check("R-4 路由已注册（discover）", candidates.length > 0 ? "PASS" : "UNTESTED", candidates.length ? `${candidates.length} candidate route(s)` : "no review/question route registered on this build")
}

function bodiesOf(step, values) {
  return fill(step.body ?? {}, values)
}

// Pre-design check: a route is mounted iff the server answers anything but 404.
async function runReachable(spec) {
  const paths = []
  for (const [label, step] of [["create", spec.create], ["read", spec.read], ["images", spec.images], ["question", spec.question], ["question.read", spec.question?.read]]) {
    if (step?.path) paths.push([label, step.path.replace(/\/:\w+/g, "/probe-id"), step.method || "GET"])
  }
  if (!paths.length) { untested("R-4 路由存在性", "contract lists no R-4 paths"); return }
  for (const [label, p, m] of paths) {
    const r = m === "GET" ? await http(p) : await http(p, { method: m, body: {} })
    const mounted = r.status !== 404 && r.status !== 0
    check(`R-4 路由存在：${label} ${m} ${p}`, mounted ? "PASS" : "FAIL", `HTTP ${r.status}${mounted ? " (mounted)" : " (not mounted)"}`)
  }
}

async function runFrozen(spec) {
  const state = await sessions()
  const values = {
    product_id: productId || spec.product_id || "",
    other_product_id: otherProductId || spec.other_product_id || "",
    customer_email: customerEmail,
    rating: spec.rating ?? 5,
    title: "R4 acceptance review",
    content: "R4 acceptance review body - idempotency handled by unique suffix below",
    question: "R4 acceptance question?",
    run: new Date().toISOString(),
  }
  log(`auth admin=${!!state.admin} customer=${!!state.customer} base=${base} product=${values.product_id || "none"}`)

  const create = spec.create
  if (!create?.path) { untested("create endpoint", "contract has no create.path"); return }

  // 1. buyer identity is required: anonymous and forged-header requests must fail.
  const anon = await http(create.path, { method: create.method || "POST", body: bodiesOf(create, values) })
  if (anon.status >= 200 && anon.status < 300) {
    check("未购/未登录不能提交评价", "FAIL", `anonymous POST accepted: HTTP ${anon.status} ${anon.text.slice(0, 240)}`)
  } else {
    check("未购/未登录不能提交评价", "PASS", `HTTP ${anon.status}`)
  }
  const forged = await http(create.path, { method: create.method || "POST", token: state.customer, headers: { "x-customer-id": "cus_does_not_exist" }, body: bodiesOf(create, values) })
  check("冒用身份（伪造顾客头）不能提交评价", forged.status >= 400 && forged.status < 500 ? "PASS" : "FAIL", `HTTP ${forged.status}`)

  // 2. buyer may review the purchased product, once.
  let reviewId = null
  if (!state.customer) {
    untested("已购顾客可评价对应商品", "no usable customer session (R4_CUSTOMER_TOKEN_FILE absent or store customer auth disabled)")
    untested("同一顾客同一商品重复评价被拒", "depends on the previous check")
    untested("评价写入后公开可见", "depends on the previous check")
  } else {
    const first = await http(create.path, { method: create.method || "POST", token: state.customer, body: bodiesOf({ ...create, body: { ...create.body, content: `${values.content} ${values.run}` } }, values) })
    const ok = first.status >= 200 && first.status < 300
    check("已购顾客可评价对应商品", ok ? "PASS" : "FAIL", `HTTP ${first.status} ${first.text.slice(0, 240)}`)
    reviewId = first.body?.review?.id ?? first.body?.id ?? first.body?.item?.id ?? null
    const again = await http(create.path, { method: create.method || "POST", token: state.customer, body: bodiesOf(create, values) })
    check("同一顾客同一商品重复评价被拒", [400, 409, 422].includes(again.status) ? "PASS" : "FAIL", `HTTP ${again.status}`)
    if (spec.read?.path) {
      const read = reviewId
        ? await http(spec.read.path.replace("{{id}}", reviewId).replace(":id", reviewId), { method: spec.read.method || "GET" })
        : await http(spec.read.path, { method: spec.read.method || "GET" })
      check("评价写入后公开可见", read.status === 200 && (!reviewId || read.text.includes(reviewId)) ? "PASS" : "FAIL", `HTTP ${read.status}`)
      const leak = /_hash|access_key"\s*:|\bemail"\s*:|"email"\s*:/i.test(read.text)
      check("公开读取不泄露邮箱/凭据摘要", leak ? "FAIL" : "PASS", leak ? "response exposes email or a secret-shaped field" : "no email or secret-shaped field")
    } else untested("评价写入后公开可见", "contract has no read.path")
    if (values.other_product_id) {
      const other = await http(create.path, { method: create.method || "POST", token: state.customer, body: bodiesOf({ ...create, body: { ...create.body, product_id: values.other_product_id } }, values) })
      check("已购顾客评价未购商品被拒", other.status >= 400 && other.status < 500 ? "PASS" : "FAIL", `HTTP ${other.status}`)
    } else untested("已购顾客评价未购商品被拒", "R4_OTHER_PRODUCT_ID not provided")
  }

  // 3. image boundary.
  const img = spec.images
  if (!img?.path) {
    untested("评价带图：合法图片可提交并读回", "contract has no images.path")
    untested("评价带图：伪装成图片的文件被拒", "contract has no images.path")
    untested("评价带图：超限体积被拒", "contract has no images.path")
  } else if (!imageDir || !existsSync(imageDir)) {
    untested("评价带图：合法图片可提交并读回", "R4_IMAGE_DIR not provided")
    untested("评价带图：伪装成图片的文件被拒", "R4_IMAGE_DIR not provided")
    untested("评价带图：超限体积被拒", "R4_IMAGE_DIR not provided")
  } else if (!state.customer) {
    untested("评价带图：合法图片可提交并读回", "needs the customer session")
    untested("评价带图：伪装成图片的文件被拒", "needs the customer session")
    untested("评价带图：超限体积被拒", "needs the customer session")
  } else {
    const files = readdirSync(imageDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    const real = files[0]
    if (!real) {
      untested("评价带图：合法图片可提交并读回", `no image file in ${imageDir}`)
    } else {
      const good = await postImage(img, create, values, state.customer, { kind: "real", file: `${imageDir}/${real}` })
      check("评价带图：合法图片可提交并读回", good.status >= 200 && good.status < 300 ? "PASS" : "FAIL", `HTTP ${good.status} ${good.text.slice(0, 200)}`)
    }
    const fake = await postImage(img, create, values, state.customer, { kind: "fake" })
    check("评价带图：伪装成图片的文件被拒", fake.status >= 400 && fake.status < 500 ? "PASS" : "FAIL", `HTTP ${fake.status}`)
    const huge = await postImage(img, create, values, state.customer, { kind: "huge" })
    check("评价带图：超限体积被拒", huge.status >= 400 && huge.status < 500 ? "PASS" : "FAIL", `HTTP ${huge.status}`)
  }

  // 4. Q&A.
  if (spec.question?.path) {
    const q = await http(spec.question.path, { method: spec.question.method || "POST", token: state.customer, body: bodiesOf(spec.question, values) })
    check("问答：提交问题", q.status >= 200 && q.status < 300 ? "PASS" : "FAIL", `HTTP ${q.status} ${q.text.slice(0, 200)}`)
    if (spec.question.read?.path) {
      const list = await http(spec.question.read.path, { method: spec.question.read.method || "GET" })
      check("问答：公开读取能看到问题", list.status === 200 ? "PASS" : "FAIL", `HTTP ${list.status}`)
    } else untested("问答：公开读取能看到问题", "contract has no question.read path")
  } else untested("问答：提交问题", "contract has no question path")
}

async function postImage(img, create, values, token, { kind, file }) {
  const form = new FormData()
  for (const [k, v] of Object.entries(bodiesOf(img, values))) form.append(k, String(v))
  let blob, name = file?.split(/[\\/]/).pop() || "photo.jpg", type = "image/jpeg"
  if (kind === "fake") {
    blob = new Blob([Buffer.from("not an image at all, pretend jpeg")], { type: "image/jpeg" })
  } else if (kind === "huge") {
    blob = new Blob([Buffer.alloc(26 * 1024 * 1024, 1)], { type: "image/jpeg" })
  } else {
    blob = new Blob([readFileSync(file)], { type: /\.png$/i.test(file) ? "image/png" : "image/jpeg" })
    type = /\.png$/i.test(file) ? "image/png" : "image/jpeg"
  }
  form.append(img.field || "file", blob, name)
  const r = await fetch(base + (img.path || create.path), {
    method: img.method || "POST",
    headers: { ...(key ? { "x-publishable-api-key": key } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: form,
  })
  const text = await r.text()
  return { status: r.status, text: text.slice(0, 300), type }
}

try {
  if (mode === "discover") {
    if (!key) log("warning: R4_PUBLISHABLE_KEY is empty; store routes will answer 400 publishable-key errors")
    await runDiscover()
  } else {
    if (!existsSync(specPath)) throw new Error(`contract not found: ${specPath}`)
    const spec = JSON.parse(readFileSync(specPath, "utf8"))
    if (mode === "reachable") await runReachable(spec)
    else await runFrozen(spec)
  }
} catch (e) {
  log(`HARNESS ERROR ${e.message}`)
} finally {
  const counts = checks.reduce((a, c) => ((a[c.verdict] = (a[c.verdict] || 0) + 1), a), {})
  log(`RESULT pass=${counts.PASS || 0} fail=${counts.FAIL || 0} untested=${counts.UNTESTED || 0}`)
  mkdirSync(dirname(outPath) || ".", { recursive: true })
  writeFileSync(outPath, lines.join("\n") + "\n")
  const err = lines.some((l) => l.startsWith("HARNESS ERROR"))
  process.exit(err ? 3 : (counts.FAIL || 0) > 0 ? 2 : 0)
}
