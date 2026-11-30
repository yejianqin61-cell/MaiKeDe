# B2 / R-3 CSV 批量导入导出：开发库实跑

2026-11-30，新加坡时间。本轮只使用虚构商品和本地开发库，未连接生产环境。输入见 `fixtures/b2-products-import.csv`，导出见 `artifacts/b2-products-export.csv`；执行脚本为 `maikede-backend/apps/backend/src/scripts/b2-csv-import-export.ts`。

## 已验证

从 `maikede-backend/apps/backend` 执行 `npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts`，退出码 **0**。该默认样例已存在，脚本读到 2 个商品、4 个 SKU、每个商品 2 个类目，并导出 4 行。重复导入创建数为 0，跳过 2 个现有 handle。导出的每行均有 `description_en` 和 `description_zh`。

为了确认创建路径，另把同一 CSV 的 handle 前缀改为 `maikede-b2-verify-`、SKU 前缀改为 `MKD-B2-V-`，保存为 `.b2-scratch/verify-import.csv`，并执行：

```powershell
$env:B2_CSV_FILE = '.b2-scratch/verify-import.csv'
$env:B2_CSV_EXPORT = '.b2-scratch/verify-export.csv'
npm exec -- medusa exec ./src/scripts/b2-csv-import-export.ts
```

退出码 **0**。首次导入解析 2 个商品、创建 2 个、跳过 0 个；同一次运行内的第二次导入创建 0 个、跳过 2 个。数据库最终读到 2 个商品、4 个不同 SKU（`MKD-B2-V-JKT-M/L`、`MKD-B2-V-OVS-M/L`），导出 4 行，双语 metadata 和两个类目均通过断言。原始运行记录位于本机 `.b2-scratch/verify-run.log`；该临时目录不入库。

脚本调用 Medusa 2.23.1 原生 `parseProductCsvStep` 和 `batchProductsWorkflow`。此前离线 `CSVNormalizer` 检查误判了实际导入路径的 metadata 行为；真实 workflow 可以保留双语 metadata。原生 `normalizeForExport` 会删去 `Product Metadata`，脚本在序列化前从数据库记录补回该列。Windows UTF-8 BOM 在导入入口剥离；带 BOM 的创建样例已实跑通过。

`npx eslint src/scripts/b2-csv-import-export.ts` 退出码 **0**，有 4 条规则警告、无错误。`npx tsc --noEmit --pretty false` 仍因现有测试类型声明、PayPal 服务及其他文件的错误退出 **2**；输出中没有本脚本的错误。

## 本段边界

这是 CSV 与本地虚构样例的验证。脚本遇到已有 handle 会跳过，不同步修改；未验证 `.xlsx` 直接导入、真实商品数据、属性模板及 B2 其他内容服务。因此它只证明 B2 的 CSV 导入导出第一段，不能作为完整 B2 签收。
