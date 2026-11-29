# maikede-e2e

Phase A 端到端验收项目（独立 Playwright 工程，`docs/tasks/phase-a/test-01-e2e-tracer.md`）。
跑真实浏览器，覆盖 `maikede-storefront` + `maikede-backend` 的本地开发环境。
验收结果记录在 [`../docs/tasks/phase-a/acceptance.md`](../docs/tasks/phase-a/acceptance.md)。

## 前置条件

两个服务都已在本地跑起来（本项目不负责启动它们）：

| 服务 | 地址 | 启动方式 |
| --- | --- | --- |
| Storefront | http://localhost:8000（可用 `E2E_STORE_URL` 覆盖） | `cd maikede-storefront`，本机 yarn 不在 PATH，用 `node .yarn/releases/yarn-4.12.0.cjs dev` |
| Medusa backend + Admin | http://localhost:9100（Admin：http://localhost:9100/app） | `cd maikede-backend/apps/backend && npm run dev` |

本机 8000 端口常被另一个项目（Bug Rojak，Python/uvicorn）占用，这时 storefront 会落在 8001：

```bat
set E2E_STORE_URL=http://localhost:8001
npx playwright test
```

### Admin 账号与密码

Admin 账号的创建 / 验证 / 重置流程见 `maikede-backend/apps/backend/README.md`（`npx medusa user`）。
默认登录邮箱是 `e2e-admin@maikede.local`（可用 `E2E_ADMIN_EMAIL` 覆盖）：2026-11-30 02:03 验收运行时，
后端 README 当时记录的 `dev-admin@maikede.local` 登录返回 401，所以用的是本机另建并实测可登录的账号。

**密码不由仓库提供**：`E2E_ADMIN_PASSWORD` 必须由运行者在环境变量里给出，源码里没有默认值，
缺失时主链路用例会直接抛错并说明要设哪个变量（不会静默跳过 Admin 核对，也不会用空密码去试）。
本机自己的密码可以放在 `maikede-e2e/.env.local` 之类被 `.gitignore` 忽略的文件里自行取用，**不要提交**。

```bat
:: cmd
set E2E_ADMIN_EMAIL=e2e-admin@maikede.local
set E2E_ADMIN_PASSWORD=<本机该 Admin 账号的密码>
npx playwright test
```

```powershell
# PowerShell
$env:E2E_ADMIN_EMAIL="e2e-admin@maikede.local"
$env:E2E_ADMIN_PASSWORD="<本机该 Admin 账号的密码>"
npx playwright test
```

如果还没有可用的本地 Admin 账号，先在 `maikede-backend/apps/backend` 用
`npx medusa user -e e2e-admin@maikede.local -p <自定密码>` 创建（该命令只创建、不改已有账号的密码），
再用同一密码设置 `E2E_ADMIN_PASSWORD`。

## 运行

```bash
cd maikede-e2e
npm install            # 首次
npx playwright test    # 跑全部 4 条用例
npx playwright test tests/home-i18n.spec.ts   # 只跑双语渲染（不需要 Admin 密码）
npx playwright show-report
```

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `E2E_STORE_URL` / `PLAYWRIGHT_BASE_URL` | `http://localhost:8000` | storefront 地址 |
| `E2E_ADMIN_URL` | `http://localhost:9100/app` | Medusa Admin 地址 |
| `E2E_ADMIN_EMAIL` | `e2e-admin@maikede.local` | Admin 登录邮箱 |
| `E2E_ADMIN_PASSWORD` | **无默认值（必填）** | Admin 登录密码，只从环境变量读取；缺失时主链路用例报错退出 |
| `E2E_COUNTRY_CODE` | `us` | 主链路的站点区（EUR 区另有单独用例） |
| `E2E_EVIDENCE_DIR` | `../docs/tasks/phase-a/evidence` | 验收截图输出目录 |

## 用例（4 条）

| 文件 | 覆盖 |
| --- | --- |
| `tests/home-i18n.spec.ts` | ① 首页英文渲染 + 语言切换（Menu → Language → Chinese）文案变中文并切回；② 详情页中英切换，双语商品标题 `Maikede Test Product EN/ZH` 正常展示 |
| `tests/checkout-admin.spec.ts` | ③ 主链路：详情页加购 → 购物车 → 结算填地址/选配送 → `Manual Payment` 下单 → `/order/.../confirmed` 成功页 → 登录 Medusa Admin 核对订单列表与订单详情（买家邮箱、商品）；④ `/dk` 欧洲区 EUR 价格 + 加购可用 |
| `tests/support/env.ts` | 地址、Admin 邮箱与密码读取（`requireAdminPassword()`）、截图与语言切换的工具函数 |

截图直接写入 `docs/tasks/phase-a/evidence/`，文件名按链路顺序编号，方便和 `acceptance.md` 对照。

## 已知边界（Phase A）

- PayPal Sandbox 尚无真实凭证：后端已注册 `pp_paypal_sandbox` 并挂到两个区，结算页会列出它，选中会返回明确的 “not configured” 报错。因此 tracer 用 `Manual Payment` 走通下单，**不伪造 PayPal 支付成功**；真实 PayPal 支付与退款在凭证到位后补跑。
- Medusa Admin 是 Vite 开发服务器渲染的 SPA。后端刚重启时首次加载可能引用失效的 deps chunk（Vite 504），`loginToAdmin` 会在登录表单未出现时刷新一次页面再继续。
- 只覆盖这一条 tracer 链路，不做其它页面的测试覆盖。
