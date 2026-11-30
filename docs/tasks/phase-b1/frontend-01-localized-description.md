# Task: 商品详情双语描述

## 1. 这个任务在哪里

- **Phase B1 商品目录竖切**：同一商品在现有语言切换器下显示对应描述。
- 本任务推进 R-3 商品与类目的双语描述，复用 Phase A 的商品详情页。
- 等待 `backend-01-catalog-sample.md` 提供样品；端到端验证等待本任务。

## 2. 开发者需要知道的

**先读**

- `docs/plan.md` 的 Phase B — 双语描述在 B1 的范围。
- `maikede-storefront/src/modules/products/templates/product-info/index.tsx` — 当前直接显示 `product.description` 的位置。
- `maikede-storefront/src/lib/data/locale-actions.ts` — 现有语言状态来源。
- `maikede-storefront/src/lib/i18n/dictionary.ts` — `resolveLocale` 的现有 en/zh 约定。
- `maikede-backend/apps/backend/src/migration-scripts/test-product-en-zh.ts` — Phase A 商品标题与 metadata 的既有契约。

**已定**

- 继续使用现有语言选择，不加第二套路由或状态（Phase A 前端实现；ADR-0001）。
- `metadata.description_en` / `description_zh` 是 B1 样品的描述字段；字段缺失时回退 `product.description`，不显示空白。
- 商品名称保持既有显示行为，避免改变 Phase A 对商品标题的验收（`docs/tasks/phase-a/acceptance.md`）。

**边界与验证入口**

- 只改商品详情页描述选择及必要的类型边界；不改变体选择、加购、类目导航。
- 用本地浏览器或现有 Playwright 商品详情入口验证语言切换。

**运行**

- `cd maikede-storefront && corepack yarn build`
- `cd maikede-storefront && corepack yarn playwright test e2e/storefront.spec.ts`（服务就绪时）

**未知与停止条件**

- 如果 Store API 不返回 `metadata.description_*`，先核对现有 `listProducts` 字段选择；仍缺失则停止并报告，不复制描述到前端常量。
- 如果更改会使 Phase A 的商品标题或结算用例失败，停止并报告差异。

## 3. 工作步骤

1. 读第 2 部分，用一句话复述字段和回退规则。
2. 在现有详情页渲染处选择语言对应的描述，缺失时回退原描述。
3. 用 B1 样品验证 en/zh 切换，两种描述与任务值逐字一致。
4. 验证 Phase A 商品的标题和描述未退化。
5. 跑构建及目标浏览器测试；记录项目已有的类型错误与本任务新增错误的区别。
6. 用本机 Git 身份提交一个意图。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证入口 |
| --- | --- | --- | --- |
| 1 | 样品，英文语言 | `Lightweight sample jacket.` | 商品详情页 |
| 2 | 同一样品，中文语言 | `轻量样品外套。` | 商品详情页 |
| 3 | 无双语描述的 Phase A 商品 | 仍显示原 `product.description`，标题不变 | 商品详情页 |
