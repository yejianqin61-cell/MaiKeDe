"use server"

import { sdk } from "@lib/config"
import { getCacheOptions } from "./cookies"

export type Locale = {
  code: string
  name: string
}

/**
 * Default locales for the language switcher while the backend doesn't yet
 * expose `/store/locales` (Phase A skeleton: cookie-based switch only, per
 * ADR-0001 / docs/tasks/phase-a/frontend-01-storefront-skeleton.md).
 */
const FALLBACK_LOCALES: Locale[] = [
  { code: "en", name: "English" },
  { code: "zh", name: "Chinese" },
]

/**
 * Fetches available locales from the backend.
 * Falls back to FALLBACK_LOCALES when the endpoint errors out (404, backend
 * not reachable) or answers with no usable locale (e.g. `{ "locales": [] }`
 * because the store has no `supported_locales` configured), so the language
 * switcher still renders.
 */
export const listLocales = async (): Promise<Locale[] | null> => {
  const next = {
    ...(await getCacheOptions("locales")),
  }

  return sdk.client
    .fetch<{ locales: Locale[] }>(`/store/locales`, {
      method: "GET",
      next,
      cache: "force-cache",
    })
    .then(({ locales }) => (locales?.length ? locales : FALLBACK_LOCALES))
    .catch(() => FALLBACK_LOCALES)
}
