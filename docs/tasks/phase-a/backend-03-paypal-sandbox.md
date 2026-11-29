# Task: 接 PayPal Sandbox 支付

## 1. 这个任务在哪里

- **Phase A 选型骨架打通**，目标是一个商品能建好、前台展示、下单、支付成功。
- **这个任务推进 R-16 支付中心**：第一个真正的支付渠道接上，验证"支付中心统一封装"这个
  架构决策可行。
- **开始前提**：`开放购物车与订单的 Store API` 已完成。**等待它的任务**：
  `端到端测试骨架`（需要支付这一步能跑通才能写完整的 tracer 测试）。

## 2. 开发者需要知道的

**先读**

- `proposal/跨境零售电商平台建设方案.pdf` §06 — 为什么不存卡号、以异步通知为准、退款原
  路返回这几条硬性要求。
- Medusa 官方的 `@medusajs/payment-paypal` 插件文档 — 不自己写 PayPal 对接代码。

**已定的事**

- 用 Medusa 官方的 PayPal 支付插件，不自己调 PayPal 的原始 API。
- 用 PayPal 的 Sandbox 环境和测试账号，不接真实账号（真实信用卡/Apple Pay 留到 Phase C，
  视开户进度）。
- 不在平台数据库里存任何卡号或 PayPal 账号密码，这条线方案书 §06 写明了，不能破例。

**边界与验证点**

- 只接 PayPal 一个渠道，不做信用卡、Apple Pay。
- 验证点：在结算页用 PayPal Sandbox 测试账号完成一笔支付，订单状态变为已支付；再对这笔
  订单发起退款，状态变为已退款。

**运行**

- `cd maikede-backend`，安装 `@medusajs/payment-paypal`，在 `medusa-config` 里注册。
- 用 PayPal 开发者后台的 Sandbox 账号测试，不需要真实资金。

**不确定的地方**

- PayPal Sandbox 账号的申请需要一个 PayPal 开发者账号，如果手头没有可用的开发者账号，
  停下来在群里说明，这是需要人工申请的外部依赖，不要用虚构的凭证硬编。

## 3. 工作步骤

1. 读完第 2 部分，用一句话复述这个任务要做什么。
2. 申请或确认已有 PayPal 开发者账号与 Sandbox 测试账号。
3. 安装并注册 `@medusajs/payment-paypal`，配置 Sandbox 的 client id / secret。
4. 在结算页把支付方式从 `manual` 切到 PayPal，用 Sandbox 测试账号走一遍支付。
5. 对这笔订单发起一次退款，确认状态变化。
6. 把 Sandbox 凭证的获取方式写进 `maikede-backend/README.md`（不要把凭证本身提交进代
   码库），提交代码。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证点 |
|---|---|---|---|
| 1 | 用 PayPal Sandbox 测试账号支付一笔测试订单 | 订单支付状态变为已支付 | Medusa Admin 订单详情 |
| 2 | 对这笔已支付订单发起全额退款 | 订单支付状态变为已退款 | Medusa Admin 订单详情 |
