import fs from "node:fs"
import path from "node:path"
import type { Page } from "@playwright/test"

/** Where the storefront runs. Override with E2E_STORE_URL / PLAYWRIGHT_BASE_URL. */
export const STORE_URL =
  process.env.E2E_STORE_URL ??
  process.env.PLAYWRIGHT_BASE_URL ??
  "http://localhost:8000"

/** Medusa backend base (Store API + Admin UI). Override with E2E_BACKEND_URL. */
export const BACKEND_URL = process.env.E2E_BACKEND_URL ?? "http://localhost:9100"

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
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@maikede.local"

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

/**
 * 可直接调 Store API 的 publishable key。
 *
 * 优先读 E2E_PUBLISHABLE_KEY；否则读 `maikede-storefront/.env.local` 里的
 * NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY —— 那是发给浏览器的公开 key（不是密钥），
 * 这样本地验收不需要人工再导出一次。两者都没有时报错，不静默跳过类目核对。
 */
export const publishableKey = (): string => {
  const fromEnv = process.env.E2E_PUBLISHABLE_KEY
  if (fromEnv && fromEnv.trim() !== "") {
    return fromEnv.trim()
  }
  const envFile = path.resolve(__dirname, "../../../maikede-storefront/.env.local")
  try {
    const raw = fs.readFileSync(envFile, "utf8")
    const match = raw.match(/^\s*NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY\s*=\s*(\S+)\s*$/m)
    if (match?.[1]) {
      return match[1].trim()
    }
  } catch {
    // fall through to the explicit error below
  }
  throw new Error(
    "No publishable key available for the Store API checks. Set E2E_PUBLISHABLE_KEY " +
      "or keep NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY in maikede-storefront/.env.local " +
      "(see maikede-backend/apps/backend/README.md)."
  )
}

/** Region used for the checkout tracer (the EUR region is verified separately). */
export const COUNTRY_CODE = process.env.E2E_COUNTRY_CODE ?? "us"

export const PRODUCT_HANDLE = "maikede-test-product"
export const PRODUCT_TITLE = "Maikede Test Product EN/ZH"
export const PRODUCT_TITLE_ZH = "迈科德测试商品"
export const BUYER_EMAIL = "buyer@example.com"

/** Phase B1 catalog sample (docs/tasks/phase-b1/backend-01-catalog-sample.md). */
export const CATALOG_HANDLE = "maikede-catalog-sample"
export const CATALOG_TITLE = "Maikede Catalog Sample Jacket"
export const CATALOG_DESCRIPTION_EN = "Lightweight sample jacket."
export const CATALOG_DESCRIPTION_ZH = "轻量样品外套。"
export const CATALOG_PARENT_CATEGORY = "Workwear"
export const CATALOG_CHILD_CATEGORY = "Jackets"
export const CATALOG_SKU_M = "MKD-CAT-M"
export const CATALOG_SKU_L = "MKD-CAT-L"

/**
 * Acceptance screenshots land in the repo's docs folder so the review record
 * points at real files: docs/tasks/phase-a/evidence/ (Phase A) and
 * docs/tasks/phase-b1/evidence/ (Phase B1).
 * tests/support/env.ts → ../../../ = repo root (C:\Users\USER\Desktop\MaikeDe)
 */
export const EVIDENCE_DIR =
  process.env.E2E_EVIDENCE_DIR ??
  path.resolve(__dirname, "../../../docs/tasks/phase-a/evidence")

export const B1_EVIDENCE_DIR =
  process.env.E2E_B1_EVIDENCE_DIR ??
  path.resolve(__dirname, "../../../docs/tasks/phase-b1/evidence")

export const shot = async (page: Page, name: string) => {
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, name),
    fullPage: true,
  })
}

export const shotB1 = async (page: Page, name: string) => {
  await page.screenshot({
    path: path.join(B1_EVIDENCE_DIR, name),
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