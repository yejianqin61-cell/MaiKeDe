# B2 / R-6 复验缺陷修复：混合备选认证的附件规则 + 编号清空 / 类目回滚 / 原生导入

2026-12-01，新加坡时间。在 `main` 上接 `9768646`，提交见本记录所在 commit（`fix(catalog): decide the certificate file by the matched certification alternative`）。
依据：测试同事复验证据 `docs/tasks/phase-b2/evidence/b2xr6/`（`00-run.json` 第 7/11c/14 条，`02-run.json` P4b），本记录只补缺陷修复与三处入口结论。全部在本地开发库、虚构 `b2r6fix-*` 样例上验证；测试同事的证据文件、既有缺陷样例商品、Phase A/B1 文件与 `node_modules` 均未改动。

## 1. 确证的缺陷与最小改法

**缺陷（阻断）**：类目规则为 `[{type:"OEKO-TEX", require_file:true},{type:"CE", require_file:false}]` 时，持 `CE` + 编号、无附件 URL 的商品上架被误拦，报错"缺少 certification_file_url"。原因在 `evaluatePublication`：附件需求用 `group.some(r => r.require_file)` 对**整组备选**求或，与"商品只持一份证书"的语义冲突。

**修法**（`apps/backend/src/lib/certification-gate.ts`，单文件、纯函数，不动钩子/工作流/迁移）：

- 先按商品实际持有的证书类型匹配出备选项 `matched`，附件需求只由 `matched.some(r => r.require_file)` 决定；同一类型重复列两次时，任一要求附件即要求附件（取严）。
- 无任何备选匹配时只报 `certification_type`（先改类型才是下一步），不再连带报附件。
- 编号始终必填（与所选备选无关）。
- 报错文案按缺失字段给出提示：只有真缺附件时才提 `certification_file_url`；类型不匹配的报错里列出的认证类型收窄到匹配项（未匹配时仍列出全部备选）。
- 规则格式、类目继承、钩子挂载点、HTTP 400 `invalid_data`、回滚行为均未变。

另一个复验里出现的"清空编号无报错"（`02-run.json` 之外的 00-run 第 6 条）经真实 Admin API 复现后确认是**测试写法问题**，不是闸门缺陷：更新请求的 `metadata` 里不带 `certification_number` 键时，Medusa 按合并语义保留原值；带 `""` 或 `null` 时都会被拦。详见第 3 节 B。

## 2. 修复前 / 修复后（同一只读探针，纯函数，不写库）

脚本 `evidence/b2r6fix/scripts/r6fix-probe.ts`，在 `apps/backend` 下执行：

```powershell
node ..\..\node_modules\@medusajs\cli\cli.js exec ./.b2r6fix-scratch/r6fix-probe.ts
```

| 判据 | 修复前（`00-probe-before.json`） | 修复后（`01-probe-after.json`） |
| --- | --- | --- |
| P-A CE + 编号 + 无附件，混合规则 | **误拦**：`missing=[certification_file_url]` | 放行 `ok=true` |
| P-B OEKO-TEX + 编号 + 无附件，同一混合规则 | 拦 `[certification_file_url]` | 拦 `[certification_file_url]`（不变） |
| P-C CE 上"只要求 OEKO-TEX(需附件)"的类目 | 拦 `[certification_type, certification_file_url]`（多报附件） | 拦 `[certification_type]` |
| P-D 完全没有类型，混合规则 | 拦 `[certification_type, certification_file_url]`（多报附件） | 拦 `[certification_type]` |
| 不一致项 | **3 / 4** | **0 / 4** |

## 3. 真实 Admin API + 直连数据库（`02-admin-api-run.json` / `.txt`）

本地 dev server（`PORT=9100`，自身数据库）以修复后代码重启；脚本 `evidence/b2r6fix/scripts/r6fix-api.mjs` 用 `dev-admin@maikede.local` 登录真实 Admin API，逐项直连 Postgres 读值：

```powershell
node .b2r6fix-scratch\r6fix-api.mjs http://127.0.0.1:9100 <out.json> fix3
```

**结果：23 / 23 通过，退出码 0。**

| # | 做什么 | 结论（库内实值） |
| --- | --- | --- |
| A0 | 混合规则写入类目 | 类目 metadata 原样保存 `[{OEKO-TEX,true},{CE,false}]` |
| A1 | CE + 编号无附件 → 上架 | **200，status=published**（修复目标） |
| A2 | 同一类目下 OEKO-TEX + 编号无附件 → 上架 | 400，报 `certification_file_url`，status 仍 draft |
| A3 | 只有编号、无类型 → 上架 | 400，只报 `certification_type`，不提附件 |
| A4 | 只要求 OEKO-TEX 的类目上拿 CE → 上架 | 400，报 `certification_type` |
| B1 | 完整证书（类型+编号+附件） | 200，status=published |
| B2 | 已上架商品把 `certification_number` 置 `""` | **400 + `[publication-blocked]`**，报缺 `certification_number` |
| B2b | 被拦后库内编号 | 仍是 `B2R6FIX-9`（写入回滚） |
| B3 | 更新只带 `certification_issuer`（metadata 不含编号键） | 200，**合并**保留原编号（"清空无报错"的真实原因） |
| B4 | 已上架商品把编号置 `null` | 400 + 拦截，库内编号不变 |
| C0 | 纯类目下已上架商品（前置） | 200，published |
| C1 | 移入受限类目 | 400 + `[publication-blocked]` |
| C2 | **被拒后分类关联（直查 `product_category_product`）** | 仍是 `B2R6FIX Plain fix3`，**未落库**（连续两次复现，C2/C3） |
| C4 | 补齐证书后同样移类 | 200，分类变为 `B2R6FIX Strict fix3` |
| C5 | 草稿移入受限类目 | 200（只在"变成 published"时校验） |
| D1 | 原生 `POST /admin/products/import` 导入 published 行（受限类目） | 202，`toCreate:1`，确认后进入处理 |
| D2 | 该商品最终是否落库 | **未创建**（闸门拦下，库内无该 handle） |
| D3 | 同一文件改 draft 行 | 202，创建成功，status=draft |
| D4 | 同一 published 行放在纯类目（对照） | 202，创建成功，status=published |
| D5 | 通知 | `Failed to import products from file b2r6fix-imp-published.csv` |

服务端日志同时留下该次导入的拦截栈：`import-products → batch-products-as-step → create-products-as-step → enforceCertificationGate`（`06-server-log-import-block.txt`），说明原生导入确实经过闸门，而不是别的 500。

**关于 `04b-import-run.txt`（2026-11-30）的 500**：那是**旧 `/admin/products/import`（multer）路由的 fixture** 被发到 `/admin/products/imports`（新分块路由，要求已上传的 `file_key`，不接受 multipart）而报的错，与认证校验无关。本记录的 D 组用旧路由的正确格式（multipart `file` 字段）重跑，闸门正常拦截。

**关于类目回滚的冲突结论**：`00-run.json` 第 11c（"categories=Test Parkas"）与 `02-run.json` P4b 说的"部分回滚"在本轮未复现；`07b-api-category-move.json` 与 `09-admin-save.json` 的"分类未变"与本轮一致（C2/C3）。冲突来源无法从现有证据判定，本轮以 C 组两次连续直查为准。

## 4. 回归（修复后）

| # | 命令（`apps/backend`） | 退出码 | 结果 |
| --- | --- | --- | --- |
| 1 | `node ..\..\node_modules\@medusajs\cli\cli.js lint src/lib/certification-gate.ts` | 0 | `No lint issues found.` |
| 2 | `npm run test:unit -- src/lib/__tests__/certification-gate.unit.spec.ts` | 0 | 55 条通过（认证闸门 15 条 + 既有 PayPal 套件） |
| 3 | `node ..\..\node_modules\@medusajs\cli\cli.js exec ./src/scripts/check-b2-certification-gate.ts` | 0 | **17/17 判据通过**，样例商品与样例类目已清理 |

新增单元用例（`src/lib/__tests__/certification-gate.unit.spec.ts`，原 11 条 → 15 条）：备选按实际持证项决定附件、无匹配不报附件、同类型重复取严、无附件备选仍要求编号。

## 5. 库内现状（只读，`07-leftovers.json`）

- 活动商品 39 / SKU 81 / 类目 18，`b2r6fix-*`、`maikede-b2r6-*` 活动商品 0 个，`B2R6FIX *` 活动类目 0 个。
- 测试同事留下的 6 个类目规则（`B2X …`）原样保留未动；`b2r6fix-*` 软删除墓碑 56 条（本轮多次运行的清理结果，不影响前台/后台列表）。

## 6. 未验证 / 遗留

- P4b/11c 两种"回滚不完整"记录未再复现，也未定位到当时的触发条件。
- `00-run.json` 第 14 条"已上架商品在类目后来加了规则后无法做普通编辑"未复测，属既有行为（只要表单再提交 published 就校验），若需要"类目加规则前已上架商品豁免"应另立需求。
- 证书附件仍是 URL 字符串，未接文件上传组件；`certification_valid_until` 不参与校验。
- 删除商品时 `src/search/helpers/resolve-product-ids.ts` 对 `product-option.deleted` 仍打印 `Cannot read properties of undefined (reading 'product_id')`（既有问题，未改）。
- 后台页面未逐屏点验；机制与 U1–U4、M1–M3 一致（同一 Admin API）。
