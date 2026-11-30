# B2 / R-3 商品属性模板（可编辑）

2026-11-30，新加坡时间。面向运营的填写模板。列名与实跑通过的两份样例完全一致：
[模板 CSV](fixtures/b2-attribute-template.csv)、[Excel 样例](fixtures/b2-products-import.xlsx)（由本机 Excel 另存为 .xlsx）。

导入入口一个：把填好的文件（`.csv` 或 `.xlsx`）交给同一个脚本，列名不变。

```powershell
cd C:\Users\USER\Desktop\MaikeDe\maikede-backend\apps\backend
$env:B2_CSV_FILE = 'C:\Users\USER\Desktop\MaikeDe\docs\tasks\phase-b2\fixtures\b2-attribute-template.csv'
$env:B2_CSV_EXPORT = 'C:\Users\USER\Desktop\MaikeDe\maikede-backend\apps\backend\.b2-scratch\xlsx\template-export.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
```

`.xlsx` 与 `.csv` 走同一列定义：`.xlsx` 只是先解码成同样列的 CSV 再进入原生管线。

## 列定义（27 列，顺序不影响导入）

| 列名 | 必填 | 格式 / 取值 | 说明 |
| --- | --- | --- | --- |
| `Product Handle` | 必填 | 小写字母、数字、连字符，3 字符以上，全局唯一 | 同一商品的多行（M/L）必须写同一个 handle。改 handle 等于新商品 |
| `Product Title` | 必填 | 文本 | 前台商品名（默认语言） |
| `Product Subtitle` | 选填 | 文本 | 副标题 |
| `Product Description` | 选填 | 纯文本，单元格内不换行 | 默认语言描述；双语描述放 `Product Metadata` |
| `Product Status` | 选填 | `draft` / `published` / `rejected`，缺省 `draft` | 批量上架写 `published` |
| `Product Thumbnail` | 选填 | 图片 URL | 主图 |
| `Product Weight` / `Length` / `Width` / `Height` | 选填 | 非负数字 | 本段样例把这几列留空，未验证带数值时的单位换算 |
| `Product HS Code` | 选填 | 文本 | 报关编码 |
| `Product Origin Country` | 选填 | 两位国家码，如 `CN` | 原产国 |
| `Product MID Code` | 选填 | 文本 | 报关 MID |
| `Product Material` | 选填 | 文本 | 材质 |
| `Product Discountable` | 选填 | `true` / `false` | 是否参与折扣 |
| `Product Metadata` | 必填（本模板要求） | 单行合法 JSON，单元格内不换行 | 双语字段与认证预留字段的唯一位置，见下 |
| `Product Category 1` / `2` | 必填 | `{{category:<类目名>}}` 或类目 id | 两级：第 1 列父类目 `Workwear`，第 2 列子类目 `Jackets`；可继续加 `Product Category 3…` |
| `Product Tag 1` | 选填 | 必须是库里已存在的标签值 | 不存在的标签会让整次导入报错 |
| `Variant Title` | 必填 | 文本 | 变体名，如 `Drift Field Jacket M` |
| `Variant SKU` | 必填 | 大写字母、数字、连字符，全局唯一 | 建议 `品牌-款号-尺码`，如 `MKD-B2XE-DRF-M` |
| `Variant Barcode` / `EAN` / `UPC` | 选填 | 数字字符串，按文本保存 | Excel 里要把该列设成文本，否则会变成科学计数法 |
| `Variant Manage Inventory` / `Allow Backorder` | 选填 | `true` / `false` | 库存与缺货策略 |
| `Variant Weight` | 选填 | 非负数字 | 变体级重量 |
| `Variant Option 1 Name` / `Value` | 必填 | 名称 `Size`，取值 `M` / `L` | 需要多规格就加 `Variant Option 2 Name/Value`，`N` 从 1 递增且不跳号 |
| `Variant Price USD` | 选填 | 数字，不带 `$` 或千分位 | 列名模式是 `Variant Price <区域名>`，区域名必须是库里已有的区域 |

## 双语字段（`Product Metadata`）

一个商品的多行写同一份 JSON：

```json
{"title_en":"Drift Field Jacket","title_zh":"漂移野外夹克","description_en":"Lightweight sample trail jacket.","description_zh":"轻量样品越野外套。"}
```

- 四个键 `title_en`、`title_zh`、`description_en`、`description_zh` 是本段实跑核对过的双语载体，导入后原样落库。
- 原生导出会删掉 `Product Metadata` 列，本脚本导出时从库里补回该列，所以导出文件可以直接再导入。

## 认证预留字段（同样放在 `Product Metadata`）

尚未有前台/后台界面，只占位，导入导出现在会原样保留：

| 键 | 格式 | 用途 |
| --- | --- | --- |
| `certification_type` | 文本，如 `OEKO-TEX` | 认证类型 |
| `certification_number` | 文本 | 证书编号 |
| `certification_issuer` | 文本 | 发证机构 |
| `certification_valid_until` | `YYYY-MM-DD` | 有效期 |
| `certification_file_url` | URL | 证书附件 |

不填就留空字符串或整键省略；不要放换行。

**这些字段现在参与上架校验（R-6）**：类目 `metadata.required_certifications` 里列出要求后，商品缺少 `certification_type` / `certification_number`（规则要求附件时还要 `certification_file_url`）就无法从 `draft` 变成 `published`，后台会返回带类目路径和缺失字段的 `[publication-blocked]` 报错。规则写法、报错文案与实跑证据见 [认证上架校验](certification-publish-gate.md)。

## Excel 填写注意

- 第一张工作表，或用含 `Product Handle` 表头的那一张；表头上方可以有标题行，解码时会自动定位表头。
- 不要合并单元格，不要用公式（只取缓存值），日期单元格会按序列号读入，所以日期类字段写成文本。
- 空行会被丢弃；同一 handle 的变体行必须连续出现或至少同时出现在同一文件里。
- 导入按 `handle` 判重：文件里已存在的商品会被跳过，不会更新，也不会生成重复商品。

## 本模板还没覆盖的校验

模板给出了必填与格式规则，但当前脚本只对 fixture 做断言（2 个商品、4 个 SKU、两级类目、双语 metadata、重复导入 0 新增）；没有逐行校验 handle/SKU 唯一性、必填缺失或列名拼写。列名写错时原生解析会报缺 `Product Handle` 之类的错误，不会静默跳过。 批量导入时 `Product Status` 写 `published` 的商品同样要过上架校验，缺认证会让整批导入报错。
