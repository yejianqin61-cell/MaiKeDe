# B2 / R-5 界面复验（2026-12-01）

状态：前台与后台界面可用；同一条询价从提交到报价再到顾客查看的连续浏览器复验仍缺最终证据，R-5 暂不签收。

## 发现与修复

前台服务端使用 `MEDUSA_BACKEND_URL=http://localhost:9100`，浏览器端无法读取这个非公开环境变量，SDK 因而退回 `localhost:9000`。真实浏览器填写表单后显示 `Failed to fetch`。在 SDK 配置中加入 `NEXT_PUBLIC_MEDUSA_BACKEND_URL`，并在环境模板注明该变量。本地开发环境设为 `http://localhost:9100` 后重启前台，原表单成功提交。生产配置仍需设置面向顾客浏览器可访问的后端地址，并与 Store CORS 匹配。

## 实跑结果

开发前台 `http://localhost:8000`，开发后端 `http://localhost:9100`，虚构邮箱 `r5ui.%@example.invalid`。

| 检查 | 实值 |
| --- | --- |
| 商品详情页数量 0 | 浏览器原生校验“值必须大于或等于 1”；未提交 |
| 顾客表单提交 | 页面出现 `Inquiry 01M8QQBRJVXYAN9B4Q2VXJS55M sent`，本页出现 `Awaiting quote`；访问凭据只在当前页的 `sessionStorage`，未出现在 URL 或页面正文 |
| 管理后台 | 登录开发管理员后，Inquiries 列表显示该询价、数量 12、`Awaiting quote`；页面报价填写 12345 最小货币单位、USD 与说明后提示 `Quote sent to the customer`，列表显示 `USD 123.45` |
| 顾客报价读取 | 另一条此前创建的虚构询价 `01M8QPPQJW56CRAS482ZS96JGV`，使用它原有的访问凭据恢复到当前浏览器会话后刷新，页面显示 `Quote ready`、`USD 120.00` 和报价说明；访问凭据未出现在 URL 或页面正文。这一项验证了显示与读取，但不构成上述新询价的连续复验 |
| 无凭据、错凭据 | 带 Store publishable key 请求 `GET /store/inquiries/01M8QPPQJW56CRAS482ZS96JGV`，两者均为 HTTP 404 |
| 数据库直查 | 新询价 `status=quoted`、`quantity=12`、`quote_amount=12345`、`quote_currency=USD`、访问凭据摘要长度 64；旧样例报价为 USD 12000 最小货币单位 |
| 样例清理 | 仅删除 `r5ui.%@example.invalid` 对应的两条虚构询价；删除前总数 2，删除后总数 0 |

内置浏览器在切换页面时曾意外回到后端根页面，导致新询价所在标签页的会话凭据丢失。未借此推断顾客刷新能看到该新询价；连续流程需补验。测试过程未改生产数据。
