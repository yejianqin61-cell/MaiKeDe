/**
 * R-4 (评价与问答) input boundary and image-link checks.
 *
 * These cover what decides whether a review's image, a review body or a
 * question is accepted, and whether an image link may be minted. The
 * store-side identity and purchase checks run inside a workflow against real
 * modules; they are covered by the HTTP acceptance check
 * (docs/tasks/phase-b2/r4-reviews-backend.md).
 */
import { createHash } from "node:crypto"
import {
  MAX_IMAGE_BYTES,
  decodeImageDataUrl,
  needsFlag,
  sanitizeQuestion,
  validateQuestionBody,
  validateReviewBody,
} from "../review-input"
import { mintImageToken, verifyImageToken } from "../review-public"

const png = (extra = 0) =>
  `data:image/png;base64,${Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(extra, 7),
  ]).toString("base64")}`

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16, 3)]).toString("base64")
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]).toString("base64")

const validReview = (overrides: Record<string, unknown> = {}) => ({
  product_id: "prod_123",
  rating: 5,
  title: "Great tent",
  content: "Held up in wind and rain.",
  images: [png()],
  ...overrides,
})

describe("decodeImageDataUrl", () => {
  it("accepts well-formed jpeg, png and webp data URLs", () => {
    expect(Buffer.isBuffer(decodeImageDataUrl(png()))).toBe(true)
    expect(Buffer.isBuffer(decodeImageDataUrl(`data:image/jpeg;base64,${jpeg}`))).toBe(true)
    expect(Buffer.isBuffer(decodeImageDataUrl(`data:image/webp;base64,${webp}`))).toBe(true)
  })

  it("rejects an arbitrary URL, a non-image data URL and a text payload", () => {
    for (const value of [
      "https://evil.example.com/track.gif",
      "javascript:alert(1)",
      "file:///C:/Windows/System32/win.ini",
      "data:text/html;base64,PHNjcmlwdD4=",
      "data:image/png;base64,",
      "",
    ]) {
      expect(typeof decodeImageDataUrl(value)).toBe("string")
    }
    expect(typeof decodeImageDataUrl(undefined)).toBe("string")
  })

  it("rejects bytes that do not match the declared image type", () => {
    const fake = Buffer.from("not an image at all, pretend jpeg").toString("base64")
    expect(decodeImageDataUrl(`data:image/jpeg;base64,${fake}`)).toMatch(/not a valid image\/jpeg/)
    // A real PNG presented as a JPEG is still a mismatch.
    const pngAsJpeg = /^data:image\/png;base64,(.+)$/.exec(png())![1]
    expect(decodeImageDataUrl(`data:image/jpeg;base64,${pngAsJpeg}`)).toMatch(/not a valid image\/jpeg/)
  })

  it("rejects an image over the size cap", () => {
    const oversize = png(MAX_IMAGE_BYTES)
    expect(decodeImageDataUrl(oversize)).toMatch(/exceeds/)
  })
})

describe("validateReviewBody", () => {
  it("accepts a bounded review and normalises its text", () => {
    const parsed = validateReviewBody(validReview({ title: "  Great   tent ", images: [] }))
    expect("value" in parsed).toBe(true)
    if ("value" in parsed) {
      expect(parsed.value.title).toBe("Great tent")
      expect(parsed.value.images).toEqual([])
    }
  })

  it("refuses fields that would try to set the author, order or status", () => {
    for (const extra of [{ customer_id: "cus_fake" }, { order_id: "order_1" }, { status: "published" }]) {
      const parsed = validateReviewBody(validReview(extra))
      expect("issues" in parsed).toBe(true)
    }
  })

  it("refuses a rating outside 1-5, a missing product and too many images", () => {
    for (const body of [
      validReview({ rating: 0 }),
      validReview({ rating: 6 }),
      validReview({ rating: 3.5 }),
      validReview({ rating: "5" }),
      validReview({ product_id: "" }),
      validReview({ title: "" }),
      validReview({ images: [png(), png(), png(), png()] }),
      validReview({ images: ["https://evil.example.com/x.png"] }),
    ]) {
      expect("issues" in validateReviewBody(body)).toBe(true)
    }
  })

  it("treats a body that is not an object as invalid", () => {
    expect("issues" in validateReviewBody(null)).toBe(true)
    expect("issues" in validateReviewBody([])).toBe(true)
  })
})

describe("needsFlag", () => {
  it("flags ratings of 2 or below only", () => {
    expect([1, 2, 3, 4, 5].map(needsFlag)).toEqual([true, true, false, false, false])
  })
})

describe("question input", () => {
  it("trims and bounds a question", () => {
    expect(sanitizeQuestion("  How   waterproof is it? ")).toEqual({ text: "How waterproof is it?" })
    expect(typeof sanitizeQuestion("hi")).toBe("string")
    expect(typeof sanitizeQuestion("x".repeat(2001))).toBe("string")
    expect(typeof sanitizeQuestion(42)).toBe("string")
  })

  it("refuses an author or status smuggled into the question body", () => {
    expect("issues" in validateQuestionBody({ product_id: "prod_1", question: "Is it red?", asker_id: "cus_1" })).toBe(true)
    expect("issues" in validateQuestionBody({ product_id: "", question: "Is it red?" })).toBe(true)
    expect(validateQuestionBody({ product_id: "prod_1", question: "Is it red?" })).toEqual({
      value: { product_id: "prod_1", question: "Is it red?" },
    })
  })
})

describe("image link token", () => {
  const before = process.env.REVIEW_IMAGE_SECRET
  before
    ? (process.env.REVIEW_IMAGE_SECRET = before)
    : (process.env.REVIEW_IMAGE_SECRET = "unit-test-secret")

  afterAll(() => {
    if (before === undefined) delete process.env.REVIEW_IMAGE_SECRET
    else process.env.REVIEW_IMAGE_SECRET = before
  })

  it("verifies only for the exact review and image set it was minted for", () => {
    const token = mintImageToken("rev_1", ["a", "b"])
    expect(verifyImageToken("rev_1", ["a", "b"], token)).toBe(true)
    expect(verifyImageToken("rev_1", ["a"], token)).toBe(false)
    expect(verifyImageToken("rev_1", ["a", "b", "c"], token)).toBe(false)
    expect(verifyImageToken("rev_2", ["a", "b"], token)).toBe(false)
  })

  it("expires and refuses a tampered token", () => {
    const token = mintImageToken("rev_1", ["a"])
    expect(verifyImageToken("rev_1", ["a"], token, Date.now() + 6 * 60 * 1000)).toBe(false)
    expect(verifyImageToken("rev_1", ["a"], token.replace(/\.[0-9a-f]{8}/, ".deadbeef"))).toBe(false)
    expect(verifyImageToken("rev_1", ["a"], "not-a-token")).toBe(false)
  })

  it("is a keyed hash, not a bare digest of public parts", () => {
    const [expiry, signature] = mintImageToken("rev_1", ["a"]).split(".")
    const unkeyed = createHash("sha256")
      .update(JSON.stringify(["rev_1", ["a"], Number(expiry)]))
      .digest("hex")
    expect(signature).not.toBe(unkeyed)
  })
})
