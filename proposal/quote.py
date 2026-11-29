"""报价单生成：改下面的金额与条款，运行 python quote.py 重新生成 PDF。"""
import re, subprocess, pathlib

HERE = pathlib.Path(__file__).parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
OUT_HTML = HERE / "quote.html"
OUT_PDF = HERE / "跨境零售电商平台报价单.pdf"

VALID_DAYS = 30

TOTAL_FEE = 30000        # 一期建设费 · 亲情价（元，不含税）
MARKET_FEE = 38000       # 市场参考价（元）
HOURS_PER_DAY = 6        # 每个开发日的有效开发时长

# ---------- 一期工时明细：(工作项, 内容, 工时 小时) ----------
ITEMS = [
    ("需求确认与系统选型", "确认功能清单与会员注册字段；开源系统选型验证；搭建测试环境", 12),
    ("界面设计与前台定制", "首页、分类、搜索、商品详情、购物车、结算、会员中心；英文站，电脑与手机适配", 32),
    ("商品体系与数据导入", "类目与属性模板（灯具、电器、雨伞等）、多规格商品、合规字段、首批商品导入", 16),
    ("会员注册资料与用户画像", "自定义注册字段（公司、行业 / 销售领域、购买用途等）、画像标签、按画像推荐、会员筛选导出", 22),
    ("定制询价", "询价表单、后台询价管理与跟进记录", 8),
    ("支付接入", "信用卡、Apple Pay、PayPal 接入与真实交易测试；退款流程", 18),
    ("运费、销售税与物流", "运费模板、美国销售税计算、物流单号与轨迹", 12),
    ("后台、优惠券与报表", "后台权限、订单与售后流程、基础优惠券、销售报表", 12),
    ("测试、上线与培训", "功能与兼容测试、正式环境部署、域名证书、操作手册与培训", 18),
]

PAYMENT = [
    ("签订协议", 0.30),
    ("测试站演示确认", 0.40),
    ("正式上线验收", 0.30),
]

PAID_BY_CLIENT = [
    ("云服务器与 CDN", "按配置与流量计费，上线初期选用入门配置，选型时给出明细"),
    ("域名与 SSL 证书", "按年计费"),
    ("开源系统 / 插件授权", "部分系统或插件商业使用需购买授权，选型时列明"),
    ("支付手续费", "按交易金额比例，以各支付服务商签约费率为准"),
    ("邮件 / 短信 / 税费计算服务", "按量或按年订阅"),
    ("资质与合规", "ICP 备案、产品认证、商标、法律文本等"),
]


def money(n):
    return f"¥{n:,.0f}"


def build():
    total = TOTAL_FEE
    hours = sum(i[2] for i in ITEMS)
    days = hours / HOURS_PER_DAY
    style = re.search(r"<style>(.*?)</style>", (HERE / "proposal.html").read_text(encoding="utf-8"), re.S).group(1)
    style = style.replace("跨境零售电商平台建设方案", "跨境零售电商平台报价单")
    style += """
  @page:first { @bottom-center { content: counter(page) "  ·  跨境零售电商平台报价单"; } }
  .qhead { display:flex; justify-content:space-between; align-items:flex-end; padding-bottom:12pt; margin-bottom:14pt; border-bottom:0.6pt solid #d8d5c8; }
  .qtitle { font-size: 24pt; font-weight: 500; line-height:1.2; }
  .qmeta { font-size: 9pt; color: var(--stone); text-align:right; line-height:1.7; }
  .qmeta strong { color: var(--dark-warm); font-weight:500; }
  td.r, th.r { text-align:right; font-variant-numeric: tabular-nums; white-space:nowrap; }
  tr.total td { font-weight:600; border-top:0.6pt solid #d8d5c8; border-bottom:none; }
  .sumgrid { display:grid; grid-template-columns: 1.2fr 1fr 1fr; gap:8pt; margin: 4pt 0 10pt 0; }
  .sumgrid .card { padding: 9pt 12pt; }
  .sumgrid .k { font-size:8.6pt; color:var(--stone); }
  .sumgrid .v { font-size:15pt; font-weight:500; margin-top:2pt; font-variant-numeric: tabular-nums; }
  .sumgrid .card.key .v { color: var(--brand); font-size:19pt; }
  h2 { margin-top: 14pt; }
  .page2 { break-before: page; }
"""
    h = [f"""<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
<title>跨境零售电商平台报价单</title>
<meta name="description" content="跨境零售电商平台一期建设报价：一期工时明细、建设费、付款节点、上线后运维与销售提成合作方式及甲方自付费用。">
<meta name="keywords" content="报价单, 电商平台, 建设费, 运维, 销售提成">
<meta name="generator" content="Kami"><style>{style}</style></head><body>
<div class="qhead">
  <div><div class="chapter-num">Quotation · V2.0</div><div class="qtitle">跨境零售电商平台<br>一期建设报价单</div></div>
  <div class="qmeta"><strong>致：厦门迪礼伞业 · 厦门迈科德信息科技有限公司</strong><br>
  报价方：项目负责人<br>报价日期：2026 年 11 月　·　有效期 {VALID_DAYS} 天<br>配套文件：《跨境零售电商平台建设方案》</div>
</div>

<div class="sumgrid">
  <div class="card key"><div class="k">一期建设费 · 亲情价</div><div class="v">{money(total)}</div><div class="k">市场参考价 <s>{money(MARKET_FEE)}</s> · 包干到上线</div></div>
  <div class="card"><div class="k">预计开发工时</div><div class="v">{hours} 小时</div><div class="k">{days:g} 个开发日 · 每日 {HOURS_PER_DAY} 小时</div></div>
  <div class="card"><div class="k">上线后运维</div><div class="v">销售提成</div><div class="k">按网站销售额比例，另行约定</div></div>
</div>

<h2 style="margin-top:6pt">一期工时明细</h2>
<table class="compact"><thead><tr><th style="width:23%">工作项</th><th>内容</th><th class="r" style="width:9%">工时</th><th class="r" style="width:14%">排期</th></tr></thead><tbody>"""]
    done = 0
    for name, desc, hrs in ITEMS:
        d1 = int(done // HOURS_PER_DAY) + 1
        done += hrs
        d2 = -(-done // HOURS_PER_DAY)
        when = f"第 {d1} 天" if d1 == d2 else f"第 {d1}–{d2} 天"
        h.append(f"<tr><td>{name}</td><td>{desc}</td><td class='r'>{hrs} 小时</td><td class='r'>{when}</td></tr>")
    h.append(f"<tr class='total'><td>合计</td><td></td><td class='r'>{hours} 小时</td><td class='r'>{days:g} 个开发日</td></tr></tbody></table>")
    h.append(f'<p class="muted">工时按每个开发日 {HOURS_PER_DAY} 小时有效开发时间计算。排期为纯开发时间，不含等待甲方提供商品资料、支付开户审核、域名与备案等外部时间；整体从启动到上线预计 6–8 周。建设费按市场参考价 {money(MARKET_FEE)} 给予亲情优惠，实收 {money(total)}，为一期整体包干价，人民币、不含税。</p>')

    h.append("<h2>付款节点</h2><table class='compact'><thead><tr><th>节点</th><th class='r'>比例</th><th class='r'>金额</th></tr></thead><tbody>")
    for n, r in PAYMENT:
        h.append(f"<tr><td>{n}</td><td class='r'>{int(r*100)}%</td><td class='r'>{money(total*r)}</td></tr>")
    h.append("</tbody></table>")

    h.append("""<h2>一期包含</h2><ul>
<li>建设方案中标注为“一期”的全部功能，含会员注册资料与用户画像、定制询价</li>
<li>首批商品导入（甲方提供图片与中英文资料），后台操作手册与培训</li>
<li>上线后 3 个月质保，期内修复系统缺陷不另收费</li>
</ul>""")

    h.append("""<section><h2>上线后的运维与销售提成</h2>
<p>一期上线验收后，乙方负责网站的长期运维，报酬以网站销售额提成的方式支付，不另收运维月费。</p>
<table class="compact"><thead><tr><th style="width:24%">条款</th><th>约定内容</th></tr></thead><tbody>
<tr><td>运维范围</td><td>服务器与网站运行监控、系统与插件安全更新、备份检查、故障处理；商品页面、活动、优惠券、注册字段等小调整</td></tr>
<tr><td>不含在运维内</td><td>新增功能模块（如二期、三期内容），届时另行商定</td></tr>
<tr><td>提成比例</td><td>双方另行约定</td></tr>
<tr><td>提成计算口径</td><td>建议以网站订单实收金额为基数，扣除退款，不含运费与税费</td></tr>
<tr><td>结算方式</td><td>按月结算，以网站后台销售报表为准，次月上旬支付</td></tr>
<tr><td>起算时间</td><td>正式上线验收次日起</td></tr>
</tbody></table>""")

    h.append("<h2>由甲方承担的第三方费用（不含在建设费内）</h2><table class='compact'><thead><tr><th style='width:28%'>项目</th><th>说明</th></tr></thead><tbody>")
    h += [f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in PAID_BY_CLIENT]
    h.append("</tbody></table><p class='muted'>以上账户（服务器、域名、支付、PayPal 等）均以甲方名义开设，费用由甲方直接支付，乙方获授权进行管理。</p>")

    h.append(f"""<h2>其他说明</h2><ul>
<li>一期范围以双方确认的功能清单为准；确认后新增的功能另行商定</li>
<li>周期取决于甲方商品资料、支付开户与备案等外部条件，外部审核时间不计入开发周期</li>
<li>二次开发部分的源代码在建设费付清后交付甲方</li>
<li>本报价自报价日期起 {VALID_DAYS} 天内有效</li>
</ul></section></body></html>""")
    return "".join(h), total


doc, total = build()
OUT_HTML.write_text(doc, encoding="utf-8")
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                "--allow-file-access-from-files", "--virtual-time-budget=8000",
                f"--print-to-pdf={OUT_PDF}", OUT_HTML.as_uri()], check=True,
               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print("一期建设费", money(total))
