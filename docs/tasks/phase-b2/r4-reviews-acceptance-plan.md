# B2 / R-4 评价与问答：独立验收记录

日期：2026-12-01　执行：maikede-test（独立验收）　仓库：`C:\Users\USER\Desktop\MaikeDe`

结论先行：**R-4 未通过验收，按“未测”记录，不签收。** 原因不是测试失败，而是**功能不存在**：在当前 `HEAD`（`bdee22a`）上，后端没有评价/问答模块或路由，前台没有评价区。本轮把可复现的验收夹具、合同与只读探测跑通了，并为每一项给出证据。

## 1. 逐项结论

| 编号 | 验收项 | 结论 | 证据 |
| --- | --- | --- | --- |
| A1 | 已购顾客可评价对应商品 | **未测** | R-4 建评路由未注册：`evidence/b2r4/r4-discover-output.txt` 中 `R-4 keyword candidates (0): none` |
| A2 | 同一顾客同一商品重复评价被拒 | **未测** | 同上，无建评接口 |
| A3 | 已购顾客评价未购商品被拒 | **未测** | 同上 |
| A4 | 匿名不能提交评价 | **未测** | 同上 |
| A5 | 冒用身份不能提交评价 | **未测** | 同上；且后端未说明顾客身份方案（见 §5 阻塞 2） |
| A6 | 评价带图：合法图片可提交并读回 | **未测** | 同上 |
| A7 | 评价带图：伪装成图片的文件被拒 | **未测** | 同上 |
| A8 | 评价带图：超限体积被拒 | **未测** | 同上 |
| A9 | 评价公开读取且不泄露邮箱/凭据 | **未测** | 同上；读取路径为空，冻结模式停在前置（`create.path` 缺失） |
| A10 | 问答：顾客提交问题 | **未测** | 同上，无问答路由 |
| A11 | 问答：公开读取能看到问题 | **未测** | 同上 |
| A12 | 差评触发预警标记（字段级） | **未测** | 无评价模型，无预警字段 |
| A13 | 商品详情页评价区可见（浏览器实测） | **未测** | 前台无评价组件；浏览器到 localhost 的连接另见 §5 阻塞 3 |
| — | 代码筛查：模块/路由/表 | **失败（功能缺失）** | `src/modules` = `inquiry`、`paypal`；`src/api/store` = `custom`、`inquiries`；`git log` 最新为 R-5 文档提交 |
| — | 验收方法自检：只读路由探测 | **通过 3/3** | `evidence/b2r4/r4-reachable-output.txt`：`/store/inquiries` 400、`/admin/inquiries` 401、`/store/products` 400，均非 404 ⇒ 探测能区分“已挂载”和“不存在” |
| — | 发现模式（在真实运行的后端上） | **完成，0 候选** | `evidence/b2r4/r4-discover-output.txt` |
| — | 脚本语法 | **通过** | `node --check check-r4-reviews.mjs` 退出 0 |

## 2. 环境（本轮实跑的真实服务）

- 后端：`medusa develop`，端口 **9610**，隔离库 **`medusa_r4_acceptance`**（新建，未碰开发库 `medusa_maikede`）。`/health` 200，`/store/products` 400（缺 publishable key，说明路由已挂载）。
- 管理员：隔离库内用 `npx medusa user` 建的验收账号（凭据只在临时脚本里，未写入仓库）。
- 发现模式的路由表来源：Medusa 2.23.1 不对外暴露路由清单；`/admin/fulfillment-sets` 在本项目上返回 404（2.23.1 已移除该列表接口），`/admin/modules`、`/admin/registrations` 需管理令牌且本构建不存在。因此发现模式以“路由存在性探测”为准：任何非 404 响应即证明路由已挂载。这是**证据**，不是猜测。

## 3. 复现步骤

```powershell
# 0) 隔离库 + 后端起在 9610（不动开发库）
#    DB=medusa_r4_acceptance，DATABASE_URL 从 apps/backend/.env 派生
# 1) 只读路由存在性探测（先在已实现路由上自检方法有效）
$env:R4_BASE="http://127.0.0.1:9610"
node docs/tasks/phase-b2/evidence/b2r4/r4-reachable.mjs      # 期望 pass=3 fail=0
# 2) 发现模式：找 R-4 的已注册路由
$env:R4_MODE="discover"; $env:R4_SPEC=".../b2r4/r4-contract.json"; $env:R4_OUT=".../b2r4/r4-discover-output.txt"
node docs/tasks/phase-b2/evidence/b2r4/check-r4-reviews.mjs   # 本构建：0 候选
# 3) 后端 R-4 落地后：填 r4-contract.json，跑冻结模式
$env:R4_MODE="frozen"; $env:R4_CUSTOMER_TOKEN_FILE="..."; $env:R4_PRODUCT_ID="..."; $env:R4_OTHER_PRODUCT_ID="..."; $env:R4_IMAGE_DIR=".../fixtures"
node docs/tasks/phase-b2/evidence/b2r4/check-r4-reviews.mjs   # 0=无失败 2=有失败 3=脚本错误
```

密码不进环境、不进仓库：登录令牌由 OpenMausBot 的登录填充或操作人写入令牌文件，脚本只读该文件。

## 4. 验收项 ↔ 脚本断言对照

冻结模式对每项都有唯一断言，不靠人工解读：

- A1 `create` 带顾客令牌 → 2xx；A2 再发一次 → 400/409/422；A3 换成未购商品 → 4xx；A4 匿名 → 非 2xx；A5 带伪造 `x-customer-id` → 4xx。
- A6 真实 jpg 走 `multipart` → 2xx 且读回含 id；A7 假 MIME 文本 → 4xx；A8 26 MB 假 jpg → 4xx。
- A9 公开 GET → 200，且响应不含 `email`、`_hash`、`access_key`。
- A10 POST 问题 → 2xx；A11 公开 GET 能看到该问题。
- A12 差评（rating ≤ 2）提交后，读取响应带预警标记字段（字段名以设计为准）。
- A13 内置浏览器打开商品详情页，截图存 `evidence/b2r4/`。

## 5. 阻塞

1. **后端 R-4 未提交**：模块、路由、迁移都不存在。后端落地后直接从 §3 第 2 步接着跑。
2. **顾客身份方案未定**：后端未说明评价归属如何绑定（Medusa 顾客认证 / 订单号+邮箱 / 其他）。A3、A5 的断言依赖这一点，合同里的建评请求体需按实际方案填。**这是验收前必须由后端在文档里写明的一项。**
3. **浏览器 A13 暂不能跑**：内置浏览器访问 `localhost`/`127.0.0.1` 均报 `ERR_SOCKS_CONNECTION_FAILED`（`https://example.com` 正常），本轮未改用前台或外部脚本浏览器绕过。需在能访问 localhost 的浏览器中执行。
4. **`/admin/fulfillment-sets` 在本项目返回 404**：2.23.1 移除了该列表接口，项目自带 `initial-data-seed.ts` 直接调服务层。这只影响夹具搭建（真实订单），不影响 R-4 验收本身；在隔离库建真实订单需要绕开或补一条种子。**尚未解决，下次建订单夹具时优先处理。**

## 6. 本轮没有做的事（避免误报）

- 没有把任何单测当验收；没有对不存在的接口发请求后标“通过”；没有清理现有的未跟踪目录。
- 没有声称 R-4 通过任何一项。
