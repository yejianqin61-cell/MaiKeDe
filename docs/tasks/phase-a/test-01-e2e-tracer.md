# Task: 端到端测试骨架与 Phase A 验收记录

## 1. 这个任务在哪里

- **Phase A 选型骨架打通**，目标是一个商品能建好、前台展示、下单、支付成功。
- **这个任务推进整个 Phase A 的"验证"**：把"浏览→加购→下单→支付成功"这条链路写成一个
  可重复跑的端到端测试，并在通过后留下验收证据。
- **开始前提**：`打通购物车到结算页的下单链路`、`接 PayPal Sandbox` 都已完成。**等待它
  的任务**：无，这是 Phase A 的最后一个任务。

## 2. 开发者需要知道的

**先读**

- `docs/plan.md` 的 Phase A 段 — "验证"那一行就是这个任务的通过标准。
- `docs/tasks/phase-a/frontend-02-cart-checkout-ui.md` — 加购到结算的页面元素和文案。
- `docs/tasks/phase-a/backend-03-paypal-sandbox.md` — PayPal Sandbox 测试账号怎么用。

**已定的事**

- 用 Playwright 写端到端测试（浏览器自动化），不用纯 API 测试代替，因为这条链路要验证
  的是前台体验，不只是接口。
- 测试跑在 `maikede-storefront` 连着 `maikede-backend` 的本地开发环境上，不需要生产环
  境。

**边界与验证点**

- 只覆盖这一条 tracer 链路，不做其它页面的测试覆盖（后面每个 Phase 完成后再补）。
- 验证点：Playwright 测试报告，加上一段手动录屏或截图序列作为人工可读的验收证据。

**运行**

- `npx create-playwright@latest maikede-e2e`（独立项目，建在仓库根目录下）。
- `cd maikede-e2e && npx playwright test`。

**不确定的地方**

- PayPal Sandbox 支付页面是否能被 Playwright 稳定自动化（PayPal 页面可能有反自动化措
  施），如果三次重试都卡在 PayPal 页面，把这一步改成"自动化到跳转 PayPal 之前，剩下的
  支付步骤用人工截图代替"，并在验收记录里写清楚这一点，不要为了让测试通过而去掉断言。

## 3. 工作步骤

1. 读完第 2 部分，用一句话复述这个任务要做什么。
2. 建 `maikede-e2e` 项目，配置好指向本地 storefront 的 base URL。
3. 写一条测试：打开首页 → 进详情页 → 加购 → 结算页填地址 → 跳到 PayPal Sandbox 完成支
   付 → 回到"下单成功"页。
4. 跑测试到绿，处理好"不确定的地方"里提到的 PayPal 自动化风险。
5. 跑一次完整链路，截图保存"下单成功"页和 Medusa Admin 里对应的订单详情。
6. 把测试代码和截图提交；在 `docs/plan.md` 的 Phase A 段旁边（或新建一个
   `docs/tasks/phase-a/acceptance.md`）记录验收结果：测试是否通过、截图位置、遗留问题。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证点 |
|---|---|---|---|
| 1 | 跑一次完整的浏览→加购→下单→支付链路 | Playwright 测试全部通过 | `npx playwright test` 的输出 |
| 2 | 打开 Medusa Admin 订单列表 | 能看到这条测试生成的订单，状态已支付 | Medusa Admin 订单详情 |
