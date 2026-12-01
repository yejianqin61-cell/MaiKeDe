import { createHash, timingSafeEqual } from "node:crypto"

// R-4 (评价与问答) public-read rules, kept as plain functions.
//
// Store reads of reviews and Q&A list only records whose `status` is one of
// PUBLIC_STATUSES. A review's `images` hold file-module keys; the store
// response never returns a key, only short-lived links minted for the exact
// (review, image set) pair the client was shown, so a review that stops being
// public, or has its images changed, no longer resolves new links.

export const PUBLIC_STATUSES = ["published", "flagged"]

const LINK_TTL_MS = 5 * 60 * 1000
const linkSecret = () => process.env.REVIEW_IMAGE_SECRET || process.env.JWT_SECRET || ""
const digest = (parts: unknown[]) =>
  createHash("sha256")
    .update(JSON.stringify([linkSecret(), ...parts]))
    .digest("hex")

export function signImageIds(reviewId: string, imageIds: string[], expiresAt: number): string {
  return `${expiresAt}.${digest([reviewId, imageIds, expiresAt])}`
}

export function mintImageToken(reviewId: string, imageIds: string[], now = Date.now()): string {
  return signImageIds(reviewId, imageIds, now + LINK_TTL_MS)
}

export function verifyImageToken(
  reviewId: string,
  imageIds: string[],
  token: string,
  now = Date.now()
): boolean {
  const [expiresRaw, signature] = token.split(".")
  const expiresAt = Number(expiresRaw)
  if (!signature || !Number.isFinite(expiresAt) || expiresAt < now) {
    return false
  }
  const expected = signImageIds(reviewId, imageIds, expiresAt).split(".")[1]
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** A small in-memory per-key counter; bounds accidental guest-question floods. */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return function allow(key: string, now = Date.now()): boolean {
    const entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k)
      }
      hits.set(key, { count: 1, resetAt: now + windowMs })
      return true
    }
    entry.count += 1
    return entry.count <= limit
  }
}
