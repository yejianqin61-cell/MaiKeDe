# B2/R-3：普通 CSV 换行修复

测试提交 `9f02d61` 发现：Medusa 2.23.1 的 CSV 解析器以 LF 切行，普通 CRLF 文件最后一列会带上 `\r`。属性模板最后一列为 `Variant Price USD`，开发库实值因而变成 `usd\r`（hex `7573640d`），全程不报错。备份记录见 [excel-import-acceptance.md](excel-import-acceptance.md) 的「CRLF 缺陷」一节；复现商品 `maikede-b2xc-crlf-coat` 仍留在开发库作证据。

## 修法

只改一个文件：`maikede-backend/apps/backend/src/scripts/b2-csv-import-export.ts`。

- 新增 `normalizeCsvLineEndings(text)`：把**引号外**的 `\r\n` 与独立 `\r` 规范成 `\n`；引号字段内的换行（含 CRLF、独立 CR）原样保留，并按 RFC4180 处理 `""` 转义引号，避免把多行描述里的换行当成行分隔符改写。
- `readSource` 的非 `.xlsx` 分支改为 `normalizeCsvLineEndings(buffer.toString("utf8"))`；`.xlsx` 解码路径不变（解码器本来固定用 LF）。
- 文件头注释补了行尾说明；解析、类目解析、导入、导出、断言逻辑一字未改。
- 没有做的：不给 `csv2json` 传 `delimiter.eol`（只能二选一，无法同时兼容 LF/CRLF），不改原生包，不加依赖。

## 开发库复验（20:00–20:04，新加坡时间）

工作目录 `maikede-backend/apps/backend`，全部为虚构商品，只用本机开发库（`127.0.0.1:55435/medusa_maikede`），未连生产库。每条都记进程退出码，并以数据库直查/导出文件核对，不以日志作唯一依据。

命令模板：

```powershell
$env:B2_CSV_FILE   = '<样例路径>'
$env:B2_CSV_EXPORT = '<导出路径>'
$env:B2_XLSX_DECODED = ''            # 仅 .xlsx 用例设值
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
```

| # | 做什么 | 退出码 | 结果 |
| --- | --- | ---: | --- |
| S | 基线只读直查 | 0 | 25 商品 / 61 SKU |
| A | **普通 CSV + CRLF**，新虚构 handle `maikede-b2crlf-crlf-*` | 0 | 创建 2 商品 / 4 SKU，导出 4 行；同进程第二次导入 0 新增、跳过 2 |
| A' | 同一 CRLF 文件新进程再跑 | 0 | **0 新增 / 跳过 2** |
| B | 普通 CSV + **独立 CR**（`maikede-b2crlf-cr-*`） | 0 | 创建 2 / 4；第二次 0 新增 |
| C | 普通 CSV + **LF**（对照，`maikede-b2crlf-lf-*`） | 0 | 创建 2 / 4；第二次 0 新增（修复没破坏原本正常的 LF 路径） |
| D | `.xlsx` 直接导入（`evidence/b2xc/fixtures/b2xc-own.xlsx`，27 列 / 4 行） | 0 | 解码 `xl/worksheets/sheet1.xml` 4 行 27 列；handle 已存在 → 0 新增 / 跳过 2；导出 4 行 |
| D' | 同一 `.xlsx` 新进程再跑 | 0 | 0 新增 / 跳过 2 |
| E | 把 A 的导出 CSV 当输入再导入 | 0 | 2 商品解析、**0 新增**、跳过 2，导出仍 4 行 |
| F | 收尾只读直查 | 0 | 31 商品 / 73 SKU（比基线 +6 商品 / +12 SKU，正好是 A/B/C 三次创建） |

辅助检查：

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 规范化函数单元检查（从源码抽取函数体跑 7 个用例：LF、CRLF、独立 CR、引号内 CRLF、引号内独立 CR、`""` 转义、尾列） | `node evidence/b2crlf/tools/unit-normalize.cjs` | 退出码 0，`failures: 0`（逐用例 hex 对比） |
| lint | `npx eslint src/scripts/b2-csv-import-export.ts` | 退出码 0，**0 error / 4 warning**（原有 workflow-id、MedusaError 类告警） |

首轮（19:58）还先跑过一次同修复的简化用例：一份新 handle 的 CRLF 文件从零导入 1 商品 / 2 SKU、新进程重复 0 新增、LF 与 `.xlsx` 各回归 0 新增，`db.json` 里 `maikede-b2crlf-fix-coat` 币种已是 `usd`（hex `757364`）。首跑时曾从仓库根目录执行只读直查脚本，因模块解析路径错误退出 1；把同一脚本放到后端目录重跑后退出 0。

## 数据库实值（只读直查，不是日志断言）

`evidence/b2crlf/03-currency-db.json`（2026-11-30T12:04:01Z，31 商品 / 73 SKU）：

| handle | SKU | currency_code | hex | 说明 |
| --- | --- | --- | --- | --- |
| `maikede-b2crlf-crlf-jacket` | MKD-B2CRLF-CRLF-JKT-M / -L | `usd` | `757364` | 修好的 CRLF 路径，金额 29.99 |
| `maikede-b2crlf-crlf-overshirt` | MKD-B2CRLF-CRLF-OVS-M / -L | `usd` | `757364` | 金额 19.99 |
| `maikede-b2crlf-cr-jacket` | MKD-B2CRLF-CR-JKT-M / -L | `usd` | `757364` | 独立 CR 路径 |
| `maikede-b2crlf-lf-jacket` | MKD-B2CRLF-LF-JKT-M / -L | `usd` | `757364` | LF 对照 |
| `maikede-b2xc-crlf-coat`（修复前导入，**证据未清理**） | MKD-B2XC-CRL-M / -L | `usd\r` | `7573640d` | 缺陷仍可复现，留作对照 |

同一批商品的两级类目（`Jackets` 的 `parent_category_id` 指回 `Workwear`）、双语 metadata（`title_en/title_zh/description_en/description_zh`，中文为原文如「样品外套」「棉质样品衬衫。」，非乱码）都在 dump 里可核对。

导出复核：`04-export-after-crlf-import.csv` 4 行、2 个 handle、每商品 M/L 两个不同 SKU、价格 `29.99` / `19.99` 无单位漂移、`Product Metadata` 列双语键齐全、两个类目 id 都在；该文件再导入 0 新增（用例 E）。

## 证据

`C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\evidence\b2crlf\`

- `00-run-log.txt` — 本轮 S/A/A'/B/C/D/D'/E/F 的退出码、`B2 import:` 与 `B2_SUMMARY` 行、每次直查的币种实值
- `01-helper-unit.txt` — 7 个用例的 hex 对比
- `02-lint.txt` — eslint 输出
- `03-currency-db.json` — 上表的直查结果
- `04-export-after-crlf-import.csv` — CRLF 用例的导出
- `fixtures/b2crlf-crlf.csv` / `b2crlf-cr.csv` / `b2crlf-lf.csv` — 三份行尾变体；该目录的 `.gitattributes` 用 `-text` 保住原始字节，否则 git 会把 CRLF 规范成 LF，夹具就失去意义
- `tools/03-acceptance.ps1` — 一键复跑本记录全部步骤（生成夹具、复制并删除临时只读直查脚本）
- `tools/unit-normalize.cjs` — 上面的函数级检查
- 首轮（19:58）留下的原始文件：`fixture.csv`、`import.log`、`repeat.log`、`lf-regression.log`、`xlsx-regression.log`、`db.json`、`export.csv`

## 复现（PowerShell，在 `maikede-backend/apps/backend`）

```powershell
# 一键全部步骤
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\evidence\b2crlf\tools\03-acceptance.ps1

# 或只跑 CRLF 用例
$root = 'C:\Users\USER\Desktop\MaikeDe'
$env:B2_CSV_FILE = "$root\docs\tasks\phase-b2\evidence\b2crlf\fixtures\b2crlf-crlf.csv"
$env:B2_CSV_EXPORT = "$root\.b2crlf-fix\b2crlf-fix-export.csv"
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
# 新进程重复上一行，firstRun.created 应为 0。
```

只读直查脚本要用 `evidence/b2xc/tools/readback.ts`，并且必须复制到 `apps/backend/src/scripts/` 下执行（`medusa exec` 从仓库根目录跑一个相对路径脚本会因模块解析失败退出 1）；用完请删除，别提交。

## 已知边界 / 遗留

- 开发库里修复前产生的 `usd\r` 商品仍在（`maikede-b2xc-crlf-coat` 及更早的 `maikede-b2x-*`），**未清理**，因为它们是缺陷证据；要用它们做价格/多语言验收前，需按 handle 删除后重新导入。
- 本轮新增 7 个虚构商品（`maikede-b2crlf-fix-coat`、`maikede-b2crlf-crlf-*`、`-cr-*`、`-lf-*`），可按 handle 清理。
- `.xlsx` 用例这次是「已存在则跳过」（从零创建已在提交 `775c759` 的实跑记录里）；本轮只确认 `.xlsx` 路径仍能解码 27 列、导入、导出、重复导入 0 新增。
- 引号内换行只做了函数级验证（原样保留），没有再用含多行描述的普通 CSV 走完整落库（`.xlsx` 多行描述在测试侧 R8 已通过）。
- 导出仍是 CSV（不是 `.xlsx`）；已存在商品只跳过不更新，合并/更新策略未做。
- 这只修复 B2/R-3 的普通 CSV 入口；B2 其他内容服务、真实商品数据和 PayPal Sandbox 交易仍未验收。
