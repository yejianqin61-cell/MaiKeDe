# Task: 搭建 Medusa 后端骨架

## 1. 这个任务在哪里

- **Phase A 选型骨架打通**，目标是一个商品能建好、前台展示、下单、支付成功。
- **这个任务推进 R-1 多商家数据骨架**：把 Medusa 后端跑起来，建一个带双语字段的测试商品。
- **开始前提**：无。**等待它的任务**：打通购物车到结算页的下单链路、接 PayPal Sandbox。

## 2. 开发者需要知道的

**先读**

- `docs/decisions/0001-tech-stack.md` — 为什么是 Medusa，不是 WooCommerce。
- `docs/plan.md` 的 R-1、Phase A 段 — 这个任务要证明什么。
- `proposal/跨境零售电商平台建设方案.pdf` §5.1 — 商品需要哪些双语与认证字段。

**已定的事**

- 技术栈是 Medusa（Node.js/TypeScript），不重新讨论，见 ADR-0001。
- 数据库用 PostgreSQL（Medusa 默认依赖），本机或 Docker 容器均可。
- 商品的"商家"维度先用 Medusa 的自定义字段承载，不等多商家插件。

**边界与验证点**

- 只搭骨架、建一个测试商品，不做批量导入、不做评价模块（Phase B 的事）。
- 验证点：Medusa Admin API（`/admin/products`）能查到这个测试商品。

**运行**

- `npx create-medusa-app@latest maikede-backend`（项目名固定为 `maikede-backend`，建在仓库
  根目录下）。
- `cd maikede-backend && yarn test`（跑 Medusa 自带的集成测试，确认骨架本身没坏）。

**不确定的地方**

- Medusa 商品模型默认没有"中文标题/英文标题"两个字段，需要用 metadata 还是加自定义字段，
  如果 Medusa 的 Product 模块扩展方式比预期复杂，停下来在群里说明，不要自己改 Medusa 核
  心包代码。

## 3. 工作步骤

1. 读完第 2 部分，用一句话复述这个任务要做什么。
2. 用 `create-medusa-app` 建好 `maikede-backend` 项目，确认默认的 `yarn test` 能跑过。
3. 建一个测试商品，字段里带 `title_en`、`title_zh`（或等价的 metadata 字段）。
4. 用 Postman 或 curl 调 `/admin/products` 确认能查到这个商品，带着双语字段。
5. 把项目纳入 git（`maikede-backend/` 整个目录），提交。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证点 |
|---|---|---|---|
| 1 | 全新建好的 Medusa 项目 | `yarn test` 全部通过 | Medusa 自带测试套件 |
| 2 | 创建一个带中英文标题的测试商品 | `/admin/products` 返回的记录里两个标题字段都不为空 | `/admin/products` |
