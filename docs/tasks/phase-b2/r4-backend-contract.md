# R-4 后端接口（待独立验收）

基线：`bb18036`。本轮代码只表示可测试的后端候选实现，R-4 尚未签收。

| 方法与路径 | 用途 | 主要约束 |
| --- | --- | --- |
| `POST /store/products/:id/reviews` | 创建评价 | 顾客 session/bearer；body 为 `product_id`、1–5 整数 `rating`、`title`、`content`、最多三张 `images`；商品 ID 必须与路径相同；作者只取登录态；须有该商品订单；同一顾客同商品只评一次 |
| `GET /store/products/:id/reviews` | 公开评价、均分与差评标记数 | 只读 `published`、`flagged`；`limit` 最大 50；作者显示为 `Verified buyer` |
| `POST /store/questions` | 提交商品问题 | body 为 `product_id`、`question`；可匿名；不接受伪造作者字段 |
| `GET /store/questions?product_id=:id` | 公开问答 | 只读公开状态；不返回提问者身份 |
| `POST /store/products/:id/reviews/images` | 取公开评价图片地址 | body 为 `review_id`、`image_ids`、`image_token`；校验签名、有效期、评价公开状态和商品归属 |

所有 Store API 请求仍需 Medusa 的 publishable API key。图片输入只接受 jpeg/png/webp 的 base64 data URL，单张最多 5 MiB，按声明类型检查文件头；不接受远程 URL。评分 1–2 的评价写入 `flagged` 状态和原因。

本轮检查：`npx medusa db:generate review` 成功生成迁移；隔离库 `medusa_r4_pm_20261201` 已建成两张数据表和三张链接表；R-4 相关 TypeScript 错误为零，ESLint 零错误；单测 69/69 通过。隔离库整库迁移最后在原有 `catalog-sample.ts` 脚本中止，原因是新库无销售渠道。后端在 9611 端口启动成功，未带 publishable key 的两个公开路由返回 400；这只证明路由挂载，尚未证明业务行为。

待独立验收：有效 key 下问答写入/读取；真实顾客订单下已购、未购、冒用、重复评价；图片读取；并发重复提交；商品页接入。重复评价目前靠写前查询，尚无数据库级并发唯一约束。以上未测项不能按通过处理。
