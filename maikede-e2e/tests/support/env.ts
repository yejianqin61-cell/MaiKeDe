import path from "node:path"
import type { Page } from "@playwright/test"

/** Where the storefront runs. Override with E2E_STORE_URL / PLAYWRIGHT_BASE_URL. */
export const STORE_URL =
  process.env.E2E_STORE_URL ??
  process.env.PLAYWRIGHT_BASE_URL ??
  "http://localhost:8000"

/** Medusa Admin base (same backend, /app). Override with E2E_ADMIN_URL. */
export const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:9100/app"

/**
 * Local development admin used by the acceptance run.
 *
 * 账号的创建 / 验证 / 重置流程见 `maikede-backend/apps/backend/README.md`（`npx medusa user`）。
 * 2026-11-30 02:03 验收运行时，该 README 记录的 `dev-admin@maikede.local` 登录返回
 * 401 "Invalid email or password"，所以默认邮箱用本机实测可登录的
 * `e2e-admin@maikede.local`；可用 E2E_ADMIN_EMAIL 覆盖。
 *
 * 密码**不保存在仓库里**：必须由环境变量 E2E_ADMIN_PASSWORD 提供，
 * 缺失时 requireAdminPassword() 会抛出明确错误。
 */
export const ADMIN_EMAIL =
  process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@maikede.local"

/**
 * Admin 登录密码：只从环境变量读取，源码里没有默认值。
 *
 * 用法（在 maikede-e2e 目录）：
 *   cmd        : set E2E_ADMIN_PASSWORD=<本机 Admin 密码>  &&  npx playwright test
 *   PowerShell : $env:E2E_ADMIN_PASSWORD="<本机 Admin 密码>"; npx playwright test
 */
export const requireAdminPassword = (): string => {
  const value = process.env.E2E_ADMIN_PASSWORD
  if (!value || value.trim() === "") {
    throw new Error(
      "E2E_ADMIN_PASSWORD is not set. The Admin verification step needs the password of " +
        `the local Medusa Admin account ${ADMIN_EMAIL}. Set it in the shell before running ` +
        'Playwright (cmd: `set E2E_ADMIN_PASSWORD=...`, PowerShell: `$env:E2E_ADMIN_PASSWORD="..."`). ' +
        "No default password is stored in this repository."
    )
  }
  return value
}

/** Region used for the checkout tracer (the EUR region is verified separately). */
export const COUNTRY_CODE = process.env.E2E_COUNTRY_CODE ?? "us"

export const PRODUCT_HANDLE = "maikede-test-product"
export const PRODUCT_TITLE = "Maikede Test Product EN/ZH"
export const PRODUCT_TITLE_ZH = "迈科德测试商品"
export const BUYER_EMAIL = "buyer@example.com"

/**
 * Acceptance screenshots land in the repo's docs folder so the review record
 * points at real files: docs/tasks/phase-a/evidence/
 * tests/support/env.ts → ../../../ = repo root (C:\Users\USER\Desktop\MaikeDe)
 */
export const EVIDENCE_DIR =
  process.env.E2E_EVIDENCE_DIR ??
  path.resolve(__dirname, "../../../docs/tasks/phase-a/evidence")

export const shot = async (page: Page, name: string) => {
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, name),
    fullPage: true,
  })
}

/**
 * Switch the storefront language through the real UI: Menu → Language → option.
 * The language list opens on hover, matching the side-menu implementation.
 */
export const switchLanguage = async (page: Page, optionName: RegExp | string) => {
  await page.getByTestId("nav-menu-button").click()
  const languageRow = page.getByText(/^Language:/).first()
  await languageRow.waitFor({ state: "visible" })
  await languageRow.hover()
  // 选项名由 Intl.DisplayNames 按当前语言本地化（中文界面下 English 显示为「英语」），
  // 传进来的正则同时接受中英两种写法。
  const option = page.getByRole("option", { name: optionName })
  await option.waitFor({ state: "visible" })
  await option.click()
  const closeButton = page.getByTestId("close-menu-button")
  if (await closeButton.isVisible().catch(() => false)) {
    await closeButton.click()
  }
}
