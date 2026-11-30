# B2 / R-6 认证字段与"必填认证"上架校验

> **更新 2026-12-01**：复验发现的"混合备选认证附件误拦"已修复，编号清空、类目移入回滚与原生导入入口已有实测结论，见
> [r6-mixed-alternatives-fix.md](r6-mixed-alternatives-fix.md)。测试侧 2026-12-01 01:05 的独立复验 28/28 通过，见 [r6-recheck-2026-12-01.md](r6-recheck-2026-12-01.md)。本记录第 3–4 节描述的是首次提交 `9768646` 时的状态；第 4 节里"后台未点验""原生导入未单独跑"已被该修复记录的实跑补上。

2026-11-30，新加坡时间。提交：见本记录所在 commit（`feat(catalog): block publishing products that miss required certifications`）。
依据：`docs/plan.md` R-6 / Phase B2、`docs/tasks/phase-b2/attribute-template.md` 的认证预留字段。全部在本地开发库、虚构样例上验证，未接触生产数据、Phase A 商品或 B1 验收文件。

## 1. 规则怎么配、证据放哪

| 位置 | 键 | 作用 |
| --- | --- | --- |
| 类目 `product_category.metadata` | `required_certifications` | 该（子）类目下的商品上架前必须具备的认证 |
| 商品 `product.metadata` | `certification_type` | 认证类型，如 `OEKO-TEX` |
| 商品 `product.metadata` | `certification_number` | 证书编号 |
| 商品 `product.metadata` | `certification_file_url` | 证书附件 URL（规则要求附件时才校验） |
| 商品 `product.metadata` | `certification_issuer` / `certification_valid_until` | 发证机构 / 有效期，随商品保存，暂不参与校验 |

`required_certifications` 接受四种写法：

```json
["OEKO-TEX"]
["OEKO-TEX", "CE"]
[{"type": "OEKO-TEX", "require_file": true}]
"OEKO-TEX"
```

- 同一类目写多个类型表示**符合其一即可**（一个商品只带一份证书）。附件要求只看商品**实际持有的那个认证**：类目写 `OEKO-TEX`（需附件）或 `CE`（不需附件）时，持 CE + 编号、无附件的商品可以上架；持 OEKO-TEX 则必须补附件（2026-12-01 修复，见 [r6-mixed-alternatives-fix.md](r6-mixed-alternatives-fix.md)）。
- 没有匹配到任何备选时只报缺 `certification_type`（先补类型），不连带报附件。
- 认证类型比较忽略大小写、空格、下划线、连字符：`OEKO-TEX` = `oeko tex` = `oeko_tex`。
- 规则挂在父类目上，子类目商品同样受约束；报错里写明是哪一级类目要求的。

在管理后台里：商品 → 类目 → 编辑该类目 → Metadata 里加 `required_certifications`（JSON），保存即可生效，无需重启。

## 2. 校验放在哪

新增 `src/workflows/hooks/product-certification-gate.ts`，挂在两条商品写入工作流上：

- `updateProductsWorkflow.hooks.productsUpdated` —— 改状态（上架/下架）、编辑商品
- `createProductsWorkflow.hooks.productsCreated` —— 新建商品

所有商品入口最终都走这两条工作流，所以没有"绕过校验的入口"：

| 入口 | 走的工作流 | 实测 |
| --- | --- | --- |
| 管理后台商品页上下架 / 保存 | 更新商品 Admin API → `updateProductsWorkflow` | U1–U4（`evidence/b2xr6/09-admin-save.json`） |
| 管理后台商品列表批量操作 | `batchProductsWorkflow` → 上面两条 | 00-run 第 13 条 |
| 新建商品 | `createProductsWorkflow` | 00-run 第 9 条 |
| CSV / Excel 批量导入（R-3 脚本） | `parseProductCsvStep` 解析后 `batchProductsWorkflow` → 上面两条 | — |
| Medusa 原生商品导入 `/admin/products/import` | 202 受理 → 后台分块 `batchProductsWorkflow` → 上面两条 | 2026-12-01：published 行被拦且不落库、draft 行正常创建（`evidence/b2r6fix/02-admin-api-run.json` D1–D5）；测试侧独立复验 28/28，含导入 CSV 的 metadata 必须是合法 JSON（`evidence/b2r6r/`） |

判定逻辑是纯函数 `src/lib/certification-gate.ts`（不写库），钩子只负责查库、合并工作流载荷与库内实值后调用它。不满足时抛 `MedusaError`（`invalid_data`，HTTP 400），工作流的写入步骤回滚，商品保持原状态，后台显示：

```
[publication-blocked] 商品 "maikede-b2r6-a-draft" 无法上架：类目 "B2 Certification Samples > Outerwear" 要求认证 "OEKO-TEX"，缺少 certification_type / certification_number。请在商品元数据里补齐 certification_type / certification_number 后重试。
/ Publication blocked for product "maikede-b2r6-a-draft": category "B2 Certification Samples > Outerwear" requires certification "OEKO-TEX"; missing certification_type / certification_number.
```

只有"变成 published"时才校验：草稿、下架、改描述、改价格都不受影响（已上架商品再次提交 published 时会校验，见第 4 节）。

## 3. 实跑（工作目录 `maikede-backend/apps/backend`，本地开发库）

```powershell
npx eslint src/lib/certification-gate.ts src/workflows/hooks/product-certification-gate.ts src/scripts/check-b2-certification-gate.ts
npm run test:unit -- src/lib/__tests__/certification-gate.unit.spec.ts
npx medusa exec ./src/scripts/check-b2-certification-gate.ts
```

| # | 做什么 | 退出码 | 结果 |
| --- | --- | --- | --- |
| 1 | lint 三个新文件 | 0 | 0 error / 0 warning |
| 2 | 规则纯函数单元测试 | 0 | 11 条用例通过（连同既有 PayPal 套件共 51 条通过）；2026-12-01 起 15 条，共 55 条 |
| 3 | 闸门检查（首次） | 0 | 17/17 判据通过，样例商品与样例类目在结束时清理 |
| 4 | 闸门检查（新进程重跑） | 0 | 同样 17/17，重复执行不残留商品/类目 |
| 5 | 库内快照（前/后） | 0 | `maikede-b2r6-*` 商品 0 个，`B2 …` 样例类目 0 个，无类目残留认证规则 |

检查脚本自建两级类目 `B2 Certification Samples > Outerwear` 与 7 个虚构商品，逐条判据：

| 判据 | 预期 | 实际 |
| --- | --- | --- |
| A 需认证类目下的草稿商品 | 可创建，`status=draft` | 通过 |
| B 无认证直接上架 | 抛 `invalid_data`，含 `[publication-blocked]` | 通过 |
| B2 被拒后商品状态 | 仍为 `draft`（写入回滚） | 通过 |
| B3 报错可读 | 含两级类目名、`OEKO-TEX`、`certification_number`、英文行 | 通过 |
| C 只有证书编号、类型不符 | 仍拒，指明缺 `certification_type` | 通过 |
| C2 报错指出字段 | 含 `certification_type` | 通过 |
| D 类型+编号齐全（`oeKo_tex`） | 上架成功，`status=published` | 通过 |
| E1 父类目配置规则 | 子类目商品被拒 | 通过 |
| E2 报错指出规则所在类目 | 含父类目名与 `OEKO-TEX` | 通过 |
| E3 补齐后 | 上架成功 | 通过 |
| F 直接创建已发布商品 | 拒绝 | 通过 |
| F2 被拒创建是否落库 | 库内无该 handle | 通过 |
| F3 报错文案 | 含 `[publication-blocked]` | 通过 |
| G 对照：去掉规则 | 同一商品可上架 | 通过 |
| H 规则要求附件、无附件 | 拒绝 | 通过 |
| H2 报错字段 | 含 `certification_file_url` | 通过 |
| H3 补上附件 URL | 上架成功 | 通过 |

证据目录 `docs/tasks/phase-b2/evidence/b2r6/`：

- `01-lint.txt` — lint 输出与退出码
- `02-unit-tests.txt` — 单元测试输出与退出码
- `03-db-before.json` / `03-db-before.txt` — 运行前库内快照
- `04-gate-check-run.txt` — 闸门检查完整输出（17 条 PASS + 退出码）
- `05-db-after.json` / `05-db-after.txt` — 运行后库内快照（无残留）
- `06-repeat-run.txt` — 新进程重复运行
- `db-snapshot.ts` — 只读快照脚本（放在未入库的 `.b2r6-scratch/`，此处留副本）

2026-12-01 修复后的回归（lint、单测、闸门检查 17/17）与新增入口实测见 `evidence/b2r6fix/`。

## 4. 未验证 / 边界

- **管理后台页面未逐屏点验**：规则在后台类目 Metadata 里配置、报错在商品页弹出，已在真实 Admin API 上实跑（U1–U4、M1–M3、`evidence/b2r6fix/`），但没有在浏览器里逐步点一遍。
- **类目移入受限类目被拒后**：2026-12-01 两次连续直查 `product_category_product` 均为未落库（`evidence/b2r6fix/02-admin-api-run.json` C2/C3）；此前 `evidence/b2xr6/02-run.json` P4b 曾记录为"已落库"，原因未定位。
- **已上架商品在类目后来加了规则时**：再次提交 published 会被校验，普通编辑类目外的字段不受影响；若需要"加规则前已上架商品豁免"，应另立需求。
- **证书文件上传**：目前校验收的是 `certification_file_url`（字符串 URL），没有接文件上传组件；上传件与文件模块的联动未做。
- **有效期不校验**：`certification_valid_until` 过期后是否禁止上架未实现。
- 导出模板里认证字段仍在 `Product Metadata` 列，与本规则一致；导入含 `published` 的商品若缺认证会整批报错（错误里会列出商品 handle）。
- 生成商品删除事件时 `src/search/helpers/resolve-product-ids.ts` 会打印 `product-option.deleted` 的 `Cannot read properties of undefined (reading 'product_id')`。这是既有搜索索引代码的问题，删除产品时出现，不影响本检查的退出码，也未改动。
