# B2 / R-5 定制询价：后端竖切

状态：后端 API 已实现并在本地开发库实跑；前台表单和商家后台页面尚未接入，R-5 与 B2 均未整体验收。

## 行为

- `POST /store/inquiries`：提交已上架商品、联系人、邮箱、数量和需求；返回询价 ID 与一次性的 32 字节随机访问凭据。无效数量等输入返回 400。
- `GET /store/inquiries/:id`：顾客在 `x-inquiry-access-key` 中提供凭据，查看自己的询价和报价；没有凭据、凭据错误或不存在均返回 404。数据库只保存凭据的 SHA-256 摘要，API 不返回摘要。
- `GET /admin/inquiries`：管理员查看最新 50 条；`POST /admin/inquiries/:id/quote`：管理员填写整数最小货币单位金额、三位大写币种和报价说明。匿名管理请求返回 401。
- 询价存于独立模块，不创建购物车、订单或支付会话。

目前管理列表只返回最新 50 条；询价量增长时需加分页。顾客凭据仅在创建时返回，前端须安全保存；遗失凭据后的找回尚未设计。没有邮件通知、状态关闭、文件附件或报价有效期。报价不自动生成订单。

## 实跑

工作目录：`maikede-backend/apps/backend`，本地开发库，服务端口 9400，虚构联系人 `r5@example.invalid`；实际商品使用开发库中已有的 published 商品，未修改商品。

| 检查 | 命令 / 结果 |
| --- | --- |
| 迁移生成 | `npx medusa db:generate inquiry`，退出 0 |
| 开发库迁移 | `npx medusa db:migrate`，退出 0 |
| 目标文件 lint | `npx eslint src/modules/inquiry src/workflows/inquiry.ts src/api/store/inquiries src/api/admin/inquiries`，退出 0，零告警 |
| 既有单测 | `npm run test:unit -- --runInBand`，退出 0，55/55 |
| 真实 API | `node ../../../docs/tasks/phase-b2/evidence/b2r5/check-inquiry.mjs`（设置临时 `R5_ADMIN_PASSWORD`、`R5_ADMIN_EMAIL`，从后端目录运行），退出 0，13/13；原始去敏输出见 `evidence/b2r5/api-check-output.txt` |
| 数据库直查与样例清理 | 本地只读快照后，按虚构邮箱和需求定向删除本轮询价，退出 0；原始输出见 `evidence/b2r5/db-check-output.txt` |
| 开发账号清理 | 通过 User 模块定向删除 3 个本轮测试账号，退出 0；直查活动测试账号 0，见 `evidence/b2r5/cleanup-check-output.txt` |

关键 HTTP 实值：匿名管理员列表 401；数量 0 为 400；创建 201；无凭据与错误凭据均 404；管理员列表 200；报价 200；凭正确凭据读取 200，报价金额 12000（USD 最小货币单位）。匿名报价写入另查为 401。

数据库直查：本轮询价行 `status=quoted`、`quantity=12`、`quote_amount=12000`、`quote_currency=USD`、`quote_note=R5 sample quote`，凭据摘要长度 64；定向删除该虚构询价后剩余 0 行。为 API 验证建立的 3 个本地开发管理员账号已软删除，活动行 0；其口令为运行时随机值，未写入仓库或证据。

## 复验（2026-12-01，端口 9100）

对已提交的 `02d7aa1`，在常驻开发后端（9100，同一开发库）用同一脚本重跑：`R5_BASE=http://127.0.0.1:9100 node ../../../docs/tasks/phase-b2/evidence/b2r5/check-inquiry.mjs`，退出 0，**13/13**；原始输出见 `evidence/b2r5/api-check-9100-recheck.txt`。本轮新建询价 `01M8PS0P2ZMQC4BPYEP0PX7EWW`（quoted）已按虚构邮箱定向删除，`inquiry` 表回到 0 行。同一次检查里 README 的 `dev-admin@maikede.local` 登录返回 **200**（签发 token），说明 `922dab1` 的重建在当前库生效；02:03 Phase A 验收运行时观察到的 401 与之不一致，按时间先后如实记录，不作因果判断。

## 待验收

前台表单、后台询价列表和报价操作页面尚未接入；目前只能通过 API 完成流程。此轮未验证邮件通知、长期并发、报价币种和区域匹配、生产环境配置。
