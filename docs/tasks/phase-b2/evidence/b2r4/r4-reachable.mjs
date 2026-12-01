// R-4 路由存在性探测（只读）。
// 读 r4-contract.json 的 env_probe：对每个已实现的真实路由发一次空请求，
// 任何非 404 的响应都证明路由已挂载（400/401/405 都算挂载）。
// 不提交业务数据，不写库。输出 r4-reachable-output.txt。
import { readFileSync, writeFileSync } from "node:fs"

const base = (process.env.R4_BASE || "http://127.0.0.1:9610").replace(/\/+$/, "")
const specPath = process.env.R4_SPEC || "r4-contract.json"
const outPath = process.env.R4_OUT || "r4-reachable-output.txt"
const token = process.env.R4_ADMIN_TOKEN || ""
const spec = JSON.parse(readFileSync(specPath, "utf8"))
const lines = []

for (const p of spec.env_probe || []) {
  const method = p.method || "GET"
  const h = { "content-type": "application/json" }
  if (token) h.authorization = `Bearer ${token}`
  const r = await fetch(base + p.path, { method, headers: h, body: method === "GET" ? undefined : "{}" })
  const mounted = r.status !== 404
  lines.push(`${mounted ? "PASS" : "FAIL"} ${p.label} ${method} ${p.path} -> HTTP ${r.status} (${mounted ? "mounted" : "not mounted"})`)
}
lines.push(`RESULT pass=${lines.filter((l) => l.startsWith("PASS")).length} fail=${lines.filter((l) => l.startsWith("FAIL")).length}`)
writeFileSync(outPath, lines.join("\n") + "\n")
console.log(lines.join("\n"))
