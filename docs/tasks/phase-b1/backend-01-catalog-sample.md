# Task: 本地商品目录样品

## 1. 这个任务在哪里

- **Phase B1 商品目录竖切**：先证明 Medusa 原生类目和变体能承载一期商品。
- 本任务推进 R-3 商品与类目的两级类目、两个 SKU 和双语描述数据。
- 前提是 Phase A 的 Medusa 与销售区已就绪；前台展示和端到端验证等待本任务。

## 2. 开发者需要知道的

**先读**

- `docs/plan.md` 的 Phase B — 本批范围和验收边界。
- `maikede-backend/apps/backend/src/migration-scripts/test-product-en-zh.ts` — 现有幂等测试商品与双语 metadata 做法。
- `maikede-backend/apps/backend/src/migration-scripts/initial-data-seed.ts` — 原生类目和变体 workflow 的调用方式。
- `maikede-backend/apps/backend/README.md` — 数据库迁移及本地运行命令。

**已定**

- 类目和 SKU 先复用 Medusa 原生 ProductCategory、ProductVariant，不新建数据模块（ADR-0001；`docs/plan.md` R-3）。
- 本地样品使用新 handle `maikede-catalog-sample`，不修改 Phase A 的 `maikede-test-product`，避免影响现有下单证据。
- 样品数据是虚构测试数据：父类 `Workwear`、子类 `Jackets`，SKU `MKD-CAT-M`/`MKD-CAT-L`，两个变体均为 USD 29.99；描述分别为 `Lightweight sample jacket.` / `轻量样品外套。`。
- 样品只用本地迁移脚本创建，脚本可重复运行；不用真实库存或生产商品。

**边界与验证入口**

- 在现有迁移脚本目录，用原生 workflow 建两级类目与两规格商品；描述放 `metadata.description_en` / `description_zh`，默认 `description` 用英文。
- 用 Medusa query 或 Store API 验证关系与变体；不开发后台表单或自定义商品模型。

**运行**

- `cd maikede-backend/apps/backend && npx medusa db:migrate`
- `cd maikede-backend/apps/backend && npm run test:integration:http`

**未知与停止条件**

- 如果迁移顺序无法确保默认区域、销售渠道和运费配置已存在，停止并报告实际缺口，不写死数据库 ID。
- 如果原生类目或变体 workflow 不支持这里的父子/规格关系，先拿出其实际类型或运行错误，停止并交回 PM。

## 3. 工作步骤

1. 读第 2 部分，用一句话复述样品范围和为什么不改 Phase A 商品。
2. 在现有迁移脚本模式下实现幂等父类、子类和样品商品创建。
3. 为 M、L 两个变体设置不同 SKU 与各 USD 29.99 的本地测试价格。
4. 执行迁移两次，确认不新增重复类目或商品。
5. 查询 Store API 或 Medusa query，记录父子关系、两个 SKU 和双语 metadata 的实际值。
6. 跑现有后端集成测试，用本机 Git 身份提交一个意图。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证入口 |
| --- | --- | --- | --- |
| 1 | 首次迁移 | `Workwear` 下有 `Jackets`，商品属于子类 | Medusa query |
| 2 | 样品商品 | 恰有 `MKD-CAT-M`、`MKD-CAT-L` 两个 SKU | Store API |
| 3 | 样品 metadata | 英文 `Lightweight sample jacket.`，中文 `轻量样品外套。` | Store API |
| 4 | 再次迁移 | 同 handle 商品仍只有一条，类目不重复 | Medusa query |
