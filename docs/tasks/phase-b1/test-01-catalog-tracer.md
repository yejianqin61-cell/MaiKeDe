# Task: 商品目录端到端证据

## 1. 这个任务在哪里

- **Phase B1 商品目录竖切**：证明后台数据能到前台，规格可选且可加购。
- 本任务验证 R-3 商品与类目的本批成果，留下可重复检查和简短验收记录。
- 等待 `backend-01-catalog-sample.md` 与 `frontend-01-localized-description.md`；B1 签收等待本任务。

## 2. 开发者需要知道的

**先读**

- `docs/plan.md` 的 Phase B — B1 验证项与 B2 边界。
- `maikede-e2e/playwright.config.ts` — 独立真实浏览器项目及 URL 设置。
- `maikede-e2e/tests/home-i18n.spec.ts` — 现有语言切换测试写法。
- `maikede-storefront/src/modules/products/components/product-actions/index.tsx` — 规格选择与加购入口。
- `docs/tasks/phase-a/acceptance.md` — 验收记录格式和真实支付边界。

**已定**

- 沿用独立 `maikede-e2e` 和现有本地 Medusa/Next 服务，不另建测试框架（Phase A `test-01`）。
- 测试对象是虚构的 `maikede-catalog-sample`，两个 SKU 是 `MKD-CAT-M` / `MKD-CAT-L`；不依赖 PayPal 凭证。
- B1 只签收类目、SKU、双语描述与加购；Excel、认证、评价、询价和运营位留 B2（`docs/plan.md`）。

**边界与验证入口**

- 用 Store API/Medusa query 核对父子类目和 SKU，用真实浏览器核对详情页及购物车。
- 截图与结果写在 `docs/tasks/phase-b1/acceptance.md`；不写入真实账号、密码或令牌。

**运行**

- `cd maikede-e2e && npx playwright test`
- `cd maikede-backend/apps/backend && npm run test:integration:http`

**未知与停止条件**

- 如果本地服务或样品缺失，先按 README 启动/迁移；仍不可用则报告具体失败，不把未运行写成通过。
- 如果已有 Phase A 测试因本批样品而退化，停止并交回负责实现者修复。

## 3. 工作步骤

1. 读第 2 部分，用一句话复述 B1 的验证范围。
2. 加一条真实浏览器用例：详情页切换 en/zh 描述，选择 M 与 L，分别检查可加购。
3. 用 Store API 或 Medusa query 核对父子类目、两个 SKU 和商品归属。
4. 跑独立项目的完整测试与后端集成测试，记录命令、退出码和用例数。
5. 保存一组足以说明双语、两规格和购物车的截图，并写 B1 验收记录。
6. 用本机 Git 身份提交测试与证据；不把 B1 结果扩大为整个 Phase B 已完成。

## 4. 测试用例

| 用例 | 输入 | 期望 | 验证入口 |
| --- | --- | --- | --- |
| 1 | `Workwear/Jackets` | 样品在子类中，父子关系可查 | Store API/Medusa query |
| 2 | 样品切换 en/zh | 分别显示 `Lightweight sample jacket.` / `轻量样品外套。` | Playwright |
| 3 | 选择 M 与 L | 两个 SKU 可分别加入购物车，商品规格正确 | Playwright |
| 4 | 重跑 Phase A 用例 | 原双语和下单链路仍通过 | Playwright |
