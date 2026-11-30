# B2 / R-3 Excel 批量导入：后端实跑记录

2026-11-30，新加坡时间。只使用虚构样例与本机开发库（postgres `127.0.0.1:55435/medusa_maikede`），未连生产环境，未改 Phase A 商品、B1 验收文件、`.agent-tmp/`、`g1.txt`、`mcp-results/`。证据在本目录 `evidence/b2xl/`。

## 结论

**`.xlsx` 直接导入已在本机开发库实跑通过，且不新增依赖。** 原生 Medusa 2.23.1 只解析文本 CSV，仓库也没有表格库；按测试侧确认的缺口，新增一个用 Node 内置 `zlib` 解码 OpenXML 的小模块，把工作簿首张商品表转成与原生模板同列名的 CSV，再进原有 `parseProductCsvStep` → `batchProductsWorkflow` 管线。导出仍走原生 `normalizeForExport` + `convertJsonToCsv`，并补回被原生删掉的 `Product Metadata` 列。

- 样例工作簿由本机 Excel 另存为 `.xlsx`（`fixtures/b2-products-import.xlsx`，9,989 B，`50 4b 03 04`），不是改后缀的 CSV。
- 从零导入：退出码 **0**，创建 **2 个商品 / 4 个 SKU**；导出 **4 行**；同进程再导入、新进程再导入均 **0 新增 / 跳过 2**。
- 数据库直查：两级类目 `Workwear > Jackets`（`parent_category_id` 指回父类目）、M/L 各一个 SKU、双语 `title_zh`/`description_zh` 中文原样落库、认证预留字段保留；价格 `currency_code` 为 `usd`。
- 属性模板 `fixtures/b2-attribute-template.csv` 走同一脚本：退出码 **0**，创建 1 个商品 / 2 个 SKU，重复导入 0 新增。

**这一段只覆盖 R-3 的批量导入导出与属性模板；B2 其余内容服务（评价/问答、认证界面、询价、运营位）与真实商品数据仍未验收，不能据此签收完整 B2。**

## 改动

| 文件 | 说明 |
| --- | --- |
| `maikede-backend/apps/backend/src/scripts/lib/xlsx-to-csv.ts` | 新增。零依赖 `.xlsx` 读取：解析 zip 中央目录、`sharedStrings`、单元格，定位含 `Product Handle` 表头的工作表，输出同列名 CSV |
| `maikede-backend/apps/backend/src/scripts/b2-csv-import-export.ts` | 导入入口按扩展名/`PK` 文件头识别 `.xlsx` 并解码；新增 `B2_XLSX_DECODED`（保存解码结果作证据）；断言由输入推导，不再写死 2 商品/4 行，模板也可直接用 |
| `docs/tasks/phase-b2/fixtures/b2-products-import.xlsx` | Excel 生成的双语/两级类目/M-L 虚构样例 |
| `docs/tasks/phase-b2/fixtures/b2-attribute-template.csv` | 可编辑属性模板（含 1 个可直接导入的示例商品） |
| `docs/tasks/phase-b2/attribute-template.md` | 列定义、必填与格式规则、双语与认证预留字段、Excel 填写注意 |
| `docs/tasks/phase-b2/excel-import-run.md`（本文件）+ `evidence/b2xl/` | 实跑记录与证据 |

没有新增 npm 依赖，没有改 `node_modules`，没有新增模块或数据库迁移。

## 实跑记录

工作目录 `maikede-backend/apps/backend`，每条都记录进程退出码并回查数据库或导出文件。

```powershell
# A. 交叉校验：用测试侧自己做的、本仓库之外的工作簿
$env:B2_CSV_FILE   = 'C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\evidence\b2x\fixtures\b2x-fresh.xlsx'
$env:B2_CSV_EXPORT = '.b2-scratch\xlsx\crosscheck-export.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts

# B. 从零导入 Excel 样例
$env:B2_CSV_FILE   = 'C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\fixtures\b2-products-import.xlsx'
$env:B2_CSV_EXPORT = '.b2-scratch\xlsx\b2-excel-export.csv'
$env:B2_XLSX_DECODED = '.b2-scratch\xlsx\b2-excel-decoded.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts

# C. 新进程重复同一导入（应为 0 新增）
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts

# D. 模板文件实跑
$env:B2_CSV_FILE = 'C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\evidence\b2xl\b2-attribute-template-copy.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
```

| # | 做什么 | 退出码 | 关键数据 | 证据 |
| --- | --- | --- | --- | --- |
| A | 外部工作簿（测试侧 `b2x-fresh.xlsx`）解码 | 0 | 解码 4 行 / 12 列；两商品已存在，0 新增、跳过 2 | `02-crosscheck-foreign-xlsx.txt` |
| B | Excel 样例从零导入 | 0 | 解码 4 行 / 27 列；创建 2 / 跳过 0；同进程再导入 0 新增；导出 4 行 | `03-import-excel-sample.txt`、`b2-excel-decoded.csv`、`b2-excel-export.csv` |
| B' | 数据库直查 | 0 | 2 个商品、4 个不同 SKU、每商品 2 个类目、双语 metadata、`usd` | `04-db-after-import.json` |
| C | 新进程重复导入 | 0 | 两次都是 0 新增、跳过 2 | `05-repeat-new-process.txt`、`06-db-after-repeat.json`（库内商品总数 16 不变） |
| D | 属性模板文件 | 0 | 创建 1 / 2 SKU；重复导入 0 新增；导出 2 行；认证预留字段空值也保留 | `07-template-import.txt`、`07-template-db.json` |
| E | lint | 0 | 0 error、10 warning（4 条为原有告警） | `01-lint.txt` |

补充：`.xlsx` 由 Excel 生成的过程见 `00-build-xlsx-with-excel.txt`（TSV 逐格写入 → `SaveAs 51` → 校验 `50 4b 03 04`）。

## 实跑中发现并修掉的问题

1. **CRLF 导致价格币种被污染。** 首版解码输出 `\r\n` 行尾，原生解析器把尾格 `usd` 读成 `"usd\r"` 落库（导入不报错，静默错误）。时间线：CSV 样例（LF）落库为 `usd`，经 `.xlsx`（CRLF）落库为 `usd\r`。改为 LF 输出后重跑，`.xlsx` 路径落库恢复 `usd`（`04-db-after-import.json`）。`b2x-` 前缀商品是否受影响见下方遗留。
2. **断言写死样例规模。** 模板只有 1 个商品时脚本在断言处退 1（数据已落库）。改为按解析结果推导期望值，模板与样例都可直接用。
3. 证据核对时发现终端编码会把中文日志显示成乱码；数据库内容本身正确，全部改由 Node 直接写 UTF-8 JSON 作为证据。

## 本段边界与未验证

- 未验证：`.xlsx` 里多工作表时按“首个含 `Product Handle` 的表”取用（只验证了首表即商品表）；公式单元格取缓存值、日期单元格按序列号读入，未专门验证；不带 `.xlsx` 后缀但为 zip 容器的文件按文件头识别，已有逻辑但未单测。
- 未验证：真实商品数据、图片/SKU 级条码列、`Product Tag` 列（样例中为空）、Excel 导出（本段仍导出 CSV）。
- 已存在商品只跳过，不更新；更新合并策略未做。
- 未运行全项目类型检查（`tsc` 仍被其他现有文件错误阻断）；新增文件经 eslint 0 error。
- 开发库遗留虚构商品：`maikede-b2xe-*`（2）、`b2-template-example`（1）、测试侧 `maikede-b2x-*`（4）、更早的 `maikede-b2-*`（4）。库内商品总数 17。均可按 handle 用 `deleteProductsWorkflow` 清理，未删除以免破坏他人验收证据。
- 临时目录按 PM 要求保留且不入库：`maikede-backend/apps/backend/.b2-scratch/xlsx/`（生成 TSV、PowerShell 驱动、只读核对与清理脚本、运行日志）。
