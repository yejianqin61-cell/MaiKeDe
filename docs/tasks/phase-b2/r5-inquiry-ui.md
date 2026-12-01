# B2 / R-5 询价界面交付记录

状态：前台与管理后台界面代码已接入；真实浏览器流程仍待独立验收，R-5 尚未签收。

## 本次接入

- 商品详情页有询价表单（姓名、邮箱、数量、需求）及本浏览器的询价列表。创建后只在 `sessionStorage` 保存访问凭据；读取报价时通过 `x-inquiry-access-key` 请求头发送。关闭标签页后无法找回，跨设备找回需后续账号方案。
- Medusa 管理后台新增 Inquiries 页，列出询价并回复金额、币种和说明。金额输入使用最小货币单位；展示按币种的小数位换算。询价不进入购物车或订单。
- 关闭前台 SDK 的开发调试输出，避免询价访问凭据出现在请求日志。

## 检查（2026-12-01）

| 检查 | 结果 |
| --- | --- |
| `npx tsc --noEmit --pretty false -p src/admin/tsconfig.json`（`maikede-backend/apps/backend`） | 退出 0 |
| `npx eslint src/admin/routes/inquiries/page.tsx`（同目录） | 退出 0 |
| `npx tsc --noEmit --pretty false`（`maikede-storefront`） | 退出 1；报错均在既有商品页、结算价格、配送和国家选择文件，新增询价文件无报错 |
| 前台 `npx eslint` 定向检查 | 退出 1；现有 ESLint 8.10 与 Next 插件规则加载时报错（`no-html-link-for-pages`、`no-page-custom-font`、`no-duplicate-head`），未得到有效 lint 结论 |
| `git diff --check` | 退出 0 |
| 本地浏览器 `http://127.0.0.1:8000` | 浏览器连接失败；当时前台 8000 与后端 9100 均未运行，未取得 UI 实测证据 |

## 待验收

在开发环境启动服务后，用真实浏览器验证：无效输入提示、顾客提交、后台登录后列表与报价、顾客刷新查看报价、无凭据或错误凭据读取被拒；随后直查开发库并清理虚构样例。该流程完成前不得将 API 既有 13/13 结果替代为界面验收。
