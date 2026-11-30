# B2 / R-3 Excel 批量导入：独立验收记录

2026-11-30，新加坡时间。由测试侧独立执行：只用虚构样例与本机开发库（postgres `127.0.0.1:55435/medusa_maikede`），未连生产环境、未改后端代码、未改 Phase A / B1 文件。所有证据见 `evidence/b2x/`。

> **更新（同日 19:30 后）**：后端已提交 `.xlsx` 解码薄适配（`src/scripts/lib/xlsx-to-csv.ts` + 导入脚本入口），本记录下方“Excel 段未验收”的结论**仅适用于提交 `87c1bfc` 时点**。重跑判据见文末“后端交付后需要重跑的判据”；后端实跑记录见 [excel-import-run.md](excel-import-run.md)。若本次重跑确认通过，可在本文件末尾补签核。

## 结论

**Excel 段（提交 `87c1bfc` 时点）未验收。** 截至本次核验，仓库里没有可运行的 `.xlsx` 导入路径：`main` 最新提交 `87c1bfc`（17:01）只有 CSV 脚本 `b2-csv-import-export.ts`，仓库内无任何 xlsx 解析依赖，Medusa 原生商品解析器（`@medusajs/core-flows` → `csvtojson` → `json-2-csv`）只接受文本 CSV。把一份真实 `.xlsx` 原样交给该脚本，退出码 **1**，报 `Product handle is required when importing products`（`invalid_data`），数据库零写入、无导出文件。

**CSV 段独立复跑通过**，但这只作参照，不能当作 Excel 段通过。同一批数据落成 CSV 走同一脚本：退出码 **0**，创建 2 个商品 / 4 个 SKU；重复导入（同进程内再次导入、以及新进程重跑）均 **0 新增**；导出 4 行，双语 metadata、两级类目、M/L 规格往返完好。

因此 B2 的 Excel 导入不能签收，B2 整批仍不能签收。

## 仓库状态

| 检查项 | 结果 |
| --- | --- |
| 分支 / HEAD | `main` / `87c1bfc feat(catalog): verify B2 CSV import and metadata export`（17:01:13） |
| 后端导入脚本 | 仅 `src/scripts/b2-csv-import-export.ts`（11700 B，17:01:13），另有 `check-native-csv-gap.cjs`、`seed-demo-products.ts`、`check-catalog-sample.ts` |
| 仓库内 xlsx 关键字 | 只有 `csv-import-export-check.md:25` 与 `native-csv-gap.md:9` 两处自述"未验证 `.xlsx` 直接导入"，无实现 |
| xlsx 解析依赖 | `exceljs` / `xlsx` / `node-xlsx` / `read-excel-file` 在 `maikede-backend/node_modules` 中均不存在 |
| 原生导入通道 | `core-flows/dist/product/utils/csvtojson.js`：`csv2json(data, {preventCsvInjection, delimiter})`，无 zip/OpenXML 解码步骤 |

## 实跑记录

工作目录 `maikede-backend/apps/backend`，每条都记录进程退出码，并回到数据库/导出文件核对，不以日志作为唯一依据。

| # | 做什么 | 命令 | 退出码 | 结果 |
| --- | --- | --- | --- | --- |
| A | 自写 CSV 样例（2 商品 × M/L，双语 metadata，Workwear>Jackets） | `set B2_CSV_FILE/B2_CSV_EXPORT` 后 `npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts` | 0 | 创建 2、4 SKU；同进程第二次导入 0 新增、跳过 2；导出 4 行 |
| B1 | **同一批数据的真实 `.xlsx` 原样投喂** | 同上，`B2_CSV_FILE=…\xlsx-fresh-products.xlsx` | **1** | `Error running script: Product handle is required when importing products`；无导出文件；库里无 `maikede-b2x-ember-coat` / `maikede-b2x-slate-shirt` |
| B2 | 把该工作簿的单元格解码成 CSV 再导入 | 同上，`B2_CSV_FILE=…xlsx-fresh-products.converted.csv` | 0 | 创建 2、4 SKU；导出 4 行 |
| B3 | B2 的 CSV 在新进程里再跑一次 | 同上 | 0 | 两次导入都 0 新增、跳过 2 |
| C | 只读直查数据库（Medusa query graph） | `npm exec -- medusa exec ./.b2xlsx-accept/check-b2x-db.ts` | 0 | 4 个商品 / 8 个不同 SKU / 库内商品总数 14 |
| D | 独立解析导出文件并断言往返 | `node .\\.b2xlsx-accept\\check-roundtrip.cjs` | 0 | 4 行、2 handle、每商品 M/L、2 个类目 ID、4 个 metadata 键；`failures: []` |

证据：`01-repo-state.txt`、`02-csv-independent-runs.txt`、`02b-exit-codes.txt`、`03-xlsx-direct-run.txt`、`04-native-parser-probe.txt`、`05-roundtrip-check.txt`、`05b-export-from-csv.csv`、`06-db-final.txt`、`06b-db-final.json`。

## 数据核对

数据库直查（`06b-db-final.json`），全部为本次造的虚构商品：

| handle | SKU | 类目 | metadata 键 |
| --- | --- | --- | --- |
| `maikede-b2x-kite-jacket` | MKD-B2X-KJT-M / -L | Jackets（子）→ Workwear（父） | title_en, title_zh, description_en, description_zh |
| `maikede-b2x-lantern-overshirt` | MKD-B2X-OVS-M / -L | 同上 | 同上 |
| `maikede-b2x-ember-coat` | MKD-B2X-EMB-M / -L | 同上 | 同上 |
| `maikede-b2x-slate-shirt` | MKD-B2X-SLT-M / -L | 同上 | 同上 |

- 8 个 SKU 互不重复；每个商品恰好 2 个类目，子类目 `parent_category_id` 指回 Workwear。
- 导出文件独立解析：4 行、2 个 handle、每商品 2 个 SKU、2 个不同类目 ID、`title_zh`/`description_zh` 完好（如"风筝野外夹克"）。
- B1 失败后直查：上面 ember / slate 两个商品都不存在，库内商品数未增加 —— 失败运行确实零写入。

## 缺口：`.xlsx` 直接导入（可复现）

复现（`maikede-backend/apps/backend`，PowerShell）：

```powershell
$env:B2_CSV_FILE   = 'C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\evidence\b2x\fixtures\b2x-fresh.xlsx'
$env:B2_CSV_EXPORT = 'C:\Users\USER\Desktop\MaikeDe\.agent-tmp\b2xlsx\export-from-xlsx.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
echo "exit=$LASTEXITCODE"
```

- **预期**：读入该工作簿 4 行，创建 2 个商品（4 个 SKU），写出导出文件。
- **实际**：`exit=1`，`Product handle is required when importing products`（`type: invalid_data`），无任何写入。
- **根因**（`04-native-parser-probe.txt`）：`.xlsx` 前 4 字节是 `50 4b 03 04`（zip 容器）。脚本按 UTF-8 文本读入后交给 CSV 解析器，解析器把它切成 21 行 zip/XML 碎片，表头里没有 `Product Handle`，管线下游直接报缺 handle。同一批数据存成 CSV 则正常解析为 4 行、12 列齐全 —— 差异在文件容器，不在数据内容。

参考修法（建议，未改代码）：在导入入口按扩展名/MIME 判别，`.xlsx` 先用表格库（如 `exceljs`）取第一个工作表转成与原生模板同列名的 CSV 文本，再交给现有 `parseProductCsvStep` 管线；导出侧提供 `.xlsx` 输出（同样保留补回的 `Product Metadata` 列）；重复导入沿用现有按 handle 跳过。

## 后端交付后需要重跑的判据

1. `.xlsx` 首个工作表直接作为输入，退出码 0，无"缺 handle"类错误。
2. 工作簿里的双语 metadata 落库后 `title_en`/`title_zh`/`description_en`/`description_zh` 齐全。
3. 两级类目正确挂到父类目下，每商品 2 个类目。
4. 每个商品 M/L 两个 SKU，SKU 唯一。
5. 导出 `.xlsx`（或 CSV）再导入一次，0 新增、按 handle 跳过。
6. 导出文件独立解析后行数、类目、SKU、双语字段与库内一致。

## 边界与遗留

- 未验证：属性模板（R-3 后半）、真实商品数据、Excel 导出格式、B2 其他内容服务（评价/问答、认证、询价、运营位）。本记录只覆盖 R-3 的批量导入导出段。
- 开发库遗留 4 个测试商品（handle 前缀 `maikede-b2x-`），可用 `deleteProductsWorkflow` 按 handle 清理；未删除是因为它们是数据核对的证据。
- 未跟踪临时目录按 PM 要求保留：`.agent-tmp/b2xlsx/`（样例、运行日志、脚本）、`maikede-backend/apps/backend/.b2xlsx-accept/`（只读核对脚本）。后端原有的 `.b2-scratch/` 未改动。
- 本记录只提交文档与证据，未改任何后端、前端或测试代码。
