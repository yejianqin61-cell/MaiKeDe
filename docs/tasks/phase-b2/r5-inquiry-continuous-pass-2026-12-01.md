# R-5 连续浏览器补验（2026-12-01）

结论：**连续流程通过，R-5 可以签收；B2 整体仍需按其他任务分别验收。** 在当前 `857ff17` 上，使用本地开发库、内置浏览器的同一会话完成顾客提交、已登录 Medusa Admin 报价、返回原顾客标签页刷新查看同一条报价。此前记录中的连续证据缺口已补齐。

本地开发后台账号取自 `maikede-backend/apps/backend/README.md`，登录 API 与 `/admin/users/me` 均返回 200；无需用户提供账号或密码。测试只使用虚构邮箱 `r5ui.continuous.20261201b@example.invalid`。

| 步骤 | 实测 |
| --- | --- |
| 顾客提交 | 商品页提交数量 12，显示 `Inquiry 01M8R7SYKNJK0R9YZN67NV1HHC sent`、`Awaiting quote` |
| 后台报价 | 同一浏览器的 Admin 标签页显示上述虚构邮箱与数量 12；输入最小货币单位 `12345`、币种 `USD`、说明 `Sample quote valid for 30 days.`，保存后列表显示 `Quoted`、`USD 123.45` |
| 顾客查看 | 切回原商品页，点击 `Refresh`，同一 ID 显示 `Quote ready`、`USD 123.45` 和相同说明 |
| 开发库直查 | 该 ID 的 `status=quoted`、`quantity=12`、`quote_amount=12345`、`quote_currency=USD`、`quote_note=Sample quote valid for 30 days.`、`length(access_key_hash)=64` |
| 清理 | 只按上述邮箱及 ID 删除该测试行，复查该邮箱剩余 0 条 |

证据：[后台报价画面](evidence/r5-continuous-20261201/admin-quote.png)、[原顾客页报价画面](evidence/r5-continuous-20261201/customer-quote.png)。截图摄于开发库清理前；清理后页面可能仍显示本地会话中的旧内容。访问凭据没有出现在这两个页面的 URL 或可见内容中。此前的错误输入、404 访问控制和 API 检查见 `r5-inquiry-ui-recheck.md` 与 `r5-inquiry-backend.md`。

范围说明：这里只补此前因浏览器会话重置而缺失的连续流程，不重复执行 B2 其他功能验收。开发库内另有一条虚构邮箱 `r5ui.chrome.20261201@example.invalid` 的未报价询价，本轮没有创建或清理它。
