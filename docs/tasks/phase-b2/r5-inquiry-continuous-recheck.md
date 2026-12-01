# B2 / R-5 连续浏览器补验（2026-12-01）

结论：**未通过连续流程验收，R-5 暂不签收。** 内置浏览器在后台报价表单填写时自行重启，顾客原标签页与 `sessionStorage` 会话丢失。没有同一条询价「顾客提交 → 后台报价 → 原顾客页刷新看到报价」的完整证据。

## 本轮实值

- 仓库 HEAD `d8b1164`；开始与结束时均无已跟踪文件改动。开发前台 `localhost:8000`、后端 `localhost:9100` 均在监听。
- 在真实浏览器的商品详情页 `/us/products/maikede-catalog-sample`，以虚构邮箱 `r5ui.e2e@example.invalid` 提交数量 12、需求 `Fictional quote request for browser acceptance.`。页面显示 `Inquiry 01M8QT3VTY7KTAYDAE9357G4XF sent` 和 `Awaiting quote`；地址栏仍为商品 URL，`sessionStorage` 仅有 `maikede.inquiries` 键。本轮没有输出访问凭据。
- 新开 Medusa Admin 标签页 `/app/inquiries`，已登录的开发管理员列表显示该条询价、数量 12、`Awaiting quote`。点 `Reply quote` 后出现报价表单及 `12000 = USD 120.00` 提示。
- 填写金额 12345 和报价说明时，浏览器工具返回 `The browser had stopped and was started again ... pages, refs and form input from before are gone`；后续引用均失效。本轮未保存报价，也未回原顾客页读取。此处停止 UI 测试，不能用此前分段 API/UI 结果代替连续流程。
- 开发库直查此条：`status=submitted`、`quantity=12`、`quote_amount=null`、`quote_currency=null`、`hash_len=64`。另有失败测试留下的 5 条 `r5ui.e2e%@example.invalid` 虚构询价，其中 3 条已报价、2 条待报价；这些记录不证明连续流程。

## 定向清理与复现

- `node .b2r5ui-accept/db-check.cjs list`：退出码 0，清理前 `TOTAL 6`。
- `node .b2r5ui-accept/db-check.cjs delete 'r5ui.e2e%@example.invalid'`：退出码 0，只删除上述 6 条虚构样例；输出 `REMAINING 0`。未改生产数据。
- 最短复现：保持顾客商品页标签，提交询价；新开 Admin 标签进入报价表单；浏览器在填写时重启并丢失原标签。需要稳定的同一浏览器会话后，重新完成整段流程，不能沿用本轮已删除的询价。

工作区其他未跟踪目录保持原状。
