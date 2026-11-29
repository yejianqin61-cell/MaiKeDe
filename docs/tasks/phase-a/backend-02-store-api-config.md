# Task: 开放购物车与订单的 Store API

## 1. 这个任务在哪里

- **Phase A 选型骨架打通**，目标是一个商品能建好、前台展示、下单、支付成功。
- **这个任务推进 R-1 多商家数据骨架、R-7 订单全流程（打通骨架部分）**：让前台能通过
  Medusa 自带的 Store API 完成加购、下单。
- **开始前提**：`搭建 Medusa 后端骨架` 已完成。**等待它的任务**：`接 PayPal Sandbox`、前
  端的购物车与结算页联调。

## 2. 开发者需要知道的

**先读**

- `docs/plan.md` 的 R-7、Phase A 段 — 这个任务要证明什么。
- Medusa 官方文档的 Store API 一节（Cart、Line Item、Order） — Store API 已经内置，不用
  自己写加购和下单的接口，只需要正确配置。

**已定的事**

- 不新写购物车/下单接口，只用 Medusa 自带的 Store API（`/store/carts`、
  `/store/carts/:id/line-items`、`/store/carts/:id/complete`）。
- 需要生成一个 Publishable API Key 并配置给 storefront 用，这是 Medusa Store API 的标准
  要求，不是本项目自定义的东西。

**边界与验证点**

- 只做"能用" 的配置（CORS、Publishable Key、至少一个 Sales Channel），不做自动拆单逻
  辑，那是三期的事。
- 验证点：用 curl 或 Postman 走一遍"建购物车→加一个商品→下单完成"，拿到一个真实订单 ID。

**运行**

- `cd maikede-backend && yarn dev`，确认服务起来后用 curl 依次调用上面三个 Store API。

**不确定的地方**

- 如果 `/store/carts/:id/complete` 在没有支付会话的情况下直接报错（Medusa 通常要求先有
  一个 payment session），先按"先建支付会话再 complete"的顺序走，如果走不通，停下来在
  群里说明，不要绕过支付会话去改订单状态。

## 3. 工作步骤

1. 读完第 2 部分，用一句话复述这个任务要做什么。
2. 生成 Publishable API Key，绑定到一个 Sales Channel，记录下 key 的值。
3. 用 curl 跑一遍建购物车、加购 `backend-01` 的测试商品、建支付会话、complete 订单。
4. 把 Publishable API Key 和 Sales Channel 的配置步骤写进 `maikede-backend/README.md`，
   方便前端配置时抄。
5. 提交代码与配置说明。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证点 |
|---|---|---|---|
| 1 | 用 Publishable Key 建一个购物车 | 返回一个 cart id | `/store/carts` |
| 2 | 往这个购物车加一件测试商品 | 购物车里 line item 数量变 1 | `/store/carts/:id/line-items` |
| 3 | 建支付会话后 complete 这个购物车 | 返回一个订单 id，状态是已完成 | `/store/carts/:id/complete` |
