"use server"

import { sdk } from "@lib/config"

export type SiteOpItem = {
  id: string
  type: "banner" | "category_rec" | "topic"
  title_en?: string | null
  title_zh?: string | null
  subtitle_en?: string | null
  subtitle_zh?: string | null
  image_url?: string | null
  link_url?: string | null
  category_handle?: string | null
  start_at?: string | null
  end_at?: string | null
  is_active: boolean
  sort_order: number
}

export const listSiteOps = async (): Promise<{ site_ops: SiteOpItem[]; count: number }> => {
  return sdk.client
    .fetch<{ site_ops: SiteOpItem[]; count: number }>("/store/site-ops", {
      cache: "no-store",
    })
    .catch(() => ({ site_ops: [], count: 0 }))
}
