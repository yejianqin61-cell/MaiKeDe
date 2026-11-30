# B2 / R-3 原生 CSV 导入导出核查

> 后续实测修正（2026-11-30）：下文只验证了 `CSVNormalizer` 的离线解析路径，不能代表 Medusa 实际的 `parseProductCsvStep`。开发库实跑证明后者能保留双语 `Product Metadata`；导出辅助函数仍会删除该列，需在导出时补回。见 [B2 实跑记录](csv-import-export-check.md)。

2026-11-30，本地安装的 Medusa 2.23.1。检查使用虚构 `maikede-b2-fixture`、`MKD-B2-M/L` 和占位类目 ID；没有写数据库，也没有接触生产商品。

## 结论

原生商品 CSV 对类目 ID、M/L 变体与 SKU 的解析可用，但当前不能保证双语描述 `Product Metadata` 往返保留，因此还不能签收 B2 的批量导入导出。原生模板是 CSV；Excel 可编辑该文件，但尚未验证 `.xlsx` 直接导入。

## 复现

从 `maikede-backend/apps/backend` 运行：

```powershell
node src/scripts/check-native-csv-gap.cjs
```

脚本采用原生导入所用的 `json-2-csv` 解析和 `CSVNormalizer`，两行样品归并为一个商品，保留一个类目 ID 与两个 SKU。`json-2-csv` 把 CSV 中的 JSON metadata 转为对象，而 `CSVNormalizer` 的 `processAsJson` 只处理字符串，规范化结果中的 `metadata` 为 `undefined`。原生导出辅助函数 `normalizeForExport` 明确删除 `Product Metadata`，导出的两行也没有该列。这个检查断言的是当前缺口；成功退出不表示批量导入已完成。

## 最小后续方案

在真实导入前先对每行做预处理：将已解析成对象的 `Product Metadata` 转回 JSON 字符串，再交给 Medusa 原生规范化器和批量商品 workflow。导出时在原生结果上补回 `Product Metadata` 列。用真实的子类目 ID 和本地虚构商品实跑创建、导出、重复执行；重复执行应按 handle/SKU 核对并更新或跳过，不能再次创建。这里需要项目内的薄适配脚本；不要改 `node_modules` 或增加商品数据模块。
