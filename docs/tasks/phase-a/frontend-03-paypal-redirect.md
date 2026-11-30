# Task: PayPal 审批跳转与返回后下单

## 1. 这个任务在哪里

- **Phase A 选型骨架打通**：顾客应能从结算页走到 PayPal 审批，返回后完成订单。
- 本任务补齐 `docs/plan.md` 中 PayPal 下单链路的前台部分；只做可在无真实凭证时编码和模拟验证的内容。
- 前提是 `backend-03-paypal-sandbox.md` 已提交；真实 Sandbox 支付和退款仍须凭证，且不由本任务宣称完成。

## 2. 开发者需要知道的

**先读**

- `maikede-storefront/src/modules/checkout/components/payment-button/index.tsx` — 当前仅支持 Stripe 和 Manual 的提交分支。
- `maikede-storefront/src/lib/data/cart.ts` — `placeOrder()` 调 Medusa complete，成功后清购物车并跳确认页。
- `maikede-storefront/src/modules/checkout/components/payment/index.tsx` — 付款方式如何初始化并显示错误。
- `maikede-backend/apps/backend/src/modules/paypal/service.ts` — 新支付会话在 `data.approve_url`、`data.id` 中返回审批地址与 PayPal 订单号。
- `docs/tasks/phase-a/acceptance.md` — 已验证范围与尚未完成的真实支付步骤。

**已定**

- 复用 Medusa 的 `pp_paypal_sandbox` 会话与现有 `placeOrder()`；不另造支付或订单接口（ADR-0001、`backend-03-paypal-sandbox.md`）。
- 用户只有在 PayPal 返回审批后才触发 complete；取消返回结算页，不创建订单（`docs/plan.md` 的 Phase A 目标）。
- 后端现有 `PAYPAL_RETURN_URL` / `PAYPAL_CANCEL_URL` 是环境配置；本地示例可用 `http://localhost:8001/us/checkout?paypal=return|cancel`，本任务不得硬编码本地地址进产品代码。
- 不提交凭证；无凭证时保留后端原有清晰报错和 Manual Payment 的既有路径（`docs/tasks/phase-a/acceptance.md`）。

**边界与验证入口**

- 在既有 checkout 页面及 payment button 接入跳转、返回与取消；保持其他支付方式行为不变。
- 用前台现有 Playwright checkout 测试入口验证模拟的 PayPal 返回；不把模拟通过写成真实 Sandbox 成功。
- 审批地址只允许 `https://www.paypal.com` 或 `https://www.sandbox.paypal.com`；缺失或不合法时留在结算页报错。

**运行**

- `cd maikede-storefront && yarn build`
- `cd maikede-storefront && yarn playwright test e2e/checkout.spec.ts`（本地服务可用时；超时或环境不可用须如实记录）

**未知与停止条件**

- 若 Medusa 的会话数据在现有 checkout 无法取得，先核对 SDK 返回字段；仍无字段则停止并报告，不能绕过后端校验。
- 若 PayPal 返回时购物车 cookie 丢失或 `complete` 不能从服务端确认审批状态，停止并报告实际响应，不把返回 URL 当支付证明。
- webhook 关联、真实付款与退款留到凭证到位后的单独验收，不在本任务猜测实现。

## 3. 工作步骤

1. 读第 2 部分并用一句话复述任务与边界。
2. 在现有 Playwright checkout 测试入口写失败用例：模拟 PayPal 会话和返回，不调用真实 PayPal。
3. 在 payment button 增加 PayPal 分支，从已选会话读取并校验审批地址，再跳转。
4. 在 checkout 返回路径处理 `paypal=return`：确认会话与返回订单号一致后调用 `placeOrder()`；失败留页显示错误，重试不得重复创建订单。
5. 处理 `paypal=cancel`：继续显示结算页和购物车，不提交订单；删除一次性返回参数。
6. 跑构建与目标用例，核对 Manual Payment 回归；记录模拟验证与真实 Sandbox 待验证的边界。
7. 用本机 Git 身份提交本任务的代码和测试，一个意图一个提交。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证入口 |
| --- | --- | --- | --- |
| 1 | 选 `pp_paypal_sandbox`，会话有合法 `approve_url` | 点击支付后打开该 PayPal HTTPS 地址，尚未创建本地订单 | checkout Playwright |
| 2 | `paypal=return`，返回 token 等于会话 `data.id`，后端模拟 APPROVED | `placeOrder()` 成功后进入 `/order/{id}/confirmed` | checkout Playwright |
| 3 | `paypal=cancel`，原购物车仍在 | 回到结算页，不调用 complete，不出现成功页 | checkout Playwright |
| 4 | 缺失或伪造 `approve_url`；返回 token 不匹配 | 留在结算页显示错误，不调用 complete | checkout Playwright |
| 5 | 既有 Manual Payment | 仍可下单并进入确认页 | 现有 checkout Playwright |

> `ponytail:` 本批只验证浏览器分支与模拟审批响应；真实 PayPal 支付、退款和多地区动态返回地址需凭证及后续集成验收。
