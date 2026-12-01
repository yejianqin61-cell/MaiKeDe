# B2 / R-5 连续浏览器补验（2026-12-01，PM）

结论：**仍未通过连续流程验收，R-5 暂不签收。** 本轮顾客页成功提交一条新询价，但内置浏览器在打开 Admin 询价页时重置，原顾客标签页与会话丢失；没有完成同一条询价的后台报价及原页查看。

## 本轮实值

- 起始提交：`2a734c5`；本地 PostgreSQL 容器 `maikede-pg` 启动后，开发库询价总数为 0；前台 `localhost:8000` 和后端 `localhost:9100` 均启动。
- 顾客在真实浏览器打开 `/us/products/maikede-catalog-sample`，填写虚构姓名 `R5 UI Acceptance`、邮箱 `r5ui.continuous.20261201@example.invalid`、数量 12 和虚构需求。页面显示 `Inquiry 01M8R37KSA55CV4CBB3P816YVA sent`，下方显示 `Awaiting quote`。
- 新开 Admin 标签页访问 `/app/inquiries`，页面请求 `/admin/modules` 与 `/admin/users/me` 返回 401，动态模块请求返回 504；随后浏览器连接超时。再次列出标签页时只剩后端根页面 `/`，原顾客标签页已不存在。本轮没有报价，也没有顾客刷新查看的结果。
- 开发库直查该行：`status=submitted`、`quantity=12`、`quote_amount=null`、`quote_currency=null`、`hash_len=64`。这只证明提交写库，不证明报价流程。
- 定向删除上述虚构邮箱对应的 1 条询价，复查开发库询价总数为 0；未触碰生产库。
- 另检查了这台电脑上已有的 Edge 窗口；读取浏览器页面需要该用户会话的授权，当前环境拒绝后台接入。未改用前台鼠标操作，也未在该浏览器新建测试数据。

复现关口：需在稳定的同一浏览器会话中，新建询价、登录 Admin 对同一 ID 报价，并回原顾客页刷新读取同一 ID 的报价。本轮浏览器重置使这项证据仍缺失。
