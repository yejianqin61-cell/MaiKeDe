# Phase B1 商品目录竖切验收

- 日期：2026-11-30（新加坡时间）
- 结论：**B1 范围通过**。父子类目、两个 SKU、双语描述、两规格分别加购和 Manual Payment 下单已实跑。
- 范围：B1 是 Phase B 的第一批；Excel 导入、认证、评价、询价和运营位仍在 B2。
- 样品说明：`Workwear/Jackets`、`Maikede Catalog Sample Jacket`、USD 29.99 均为本地虚构测试数据，不是真实待售商品。

## 运行与结果

本地使用 Medusa `http://localhost:9100`、storefront `http://localhost:8001`。

| 检查 | 实际结果 |
| --- | --- |
| `npx medusa exec ./src/migration-scripts/catalog-sample.ts` | 再次执行成功，已有类目、商品及库存记录均跳过；未创建重复数据 |
| `npx medusa exec ./src/scripts/check-catalog-sample.ts` | 父子类目、唯一商品、M/L 两 SKU 和双语描述断言通过 |
| `npm run test:integration:http` | 后端原有 Store API 下单测试 1/1 通过 |
| `E2E_STORE_URL=http://localhost:8001 npx playwright test tests/catalog-b1.spec.ts tests/order-regression.spec.ts --workers=1` | 真实 Chromium 5/5 通过，42.1 秒 |
| `maikede-storefront/e2e/storefront.spec.ts` | 前端原有商品测试及新增双语描述测试 4/4 通过 |

上述浏览器测试实测：`Workwear > Jackets`，商品归属子类；`MKD-CAT-M` 与 `MKD-CAT-L` 分别加入同一购物车；英文描述 `Lightweight sample jacket.`、中文描述 `轻量样品外套。`；一笔 M 规格订单进入确认页（`order_01M8NKXJHHV22DVP35Z962R7VJ`）。

## 截图

| 文件 | 内容 |
| --- | --- |
| [b1-01-detail-en-m.png](evidence/b1-01-detail-en-m.png) | 英文详情页，M 规格 |
| [b1-02-cart-m.png](evidence/b1-02-cart-m.png) | 购物车中的 M 规格 |
| [b1-03-detail-en-l.png](evidence/b1-03-detail-en-l.png) | 英文详情页，L 规格 |
| [b1-04-cart-m-l.png](evidence/b1-04-cart-m-l.png) | 同一购物车中的 M、L 两行 |
| [b1-05-detail-zh.png](evidence/b1-05-detail-zh.png) | 中文描述及父子类目导航 |
| [b1-06-order-confirmed.png](evidence/b1-06-order-confirmed.png) | M 规格订单确认页 |

## 未覆盖

- 本轮订单回归止于确认页，没有重新登录 Admin 核对订单；Phase A 原有 Admin 订单证据见 `docs/tasks/phase-a/acceptance.md`。
- PayPal Sandbox 实付和退款仍待外部凭证，不能由 Manual Payment 结果推定。
- 前台独立 TypeScript 检查仍有本批改动之外的旧错误；生产构建通过，但构建配置跳过类型检查。
