"use client"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { Button, Heading, Input, Label, Text, Textarea } from "@medusajs/ui"
import { FormEvent, useCallback, useEffect, useState } from "react"

type ReviewItem = {
  id: string
  product_id: string
  rating: number
  title: string
  content: string
  flagged: boolean
  author_name: string
  image_count: number
  created_at: string
}

type QuestionItem = {
  id: string
  product_id: string
  question: string
  answer: string | null
  answered_at: string | null
  verified_purchase: boolean
  created_at: string
}

type ProductReviewsQaProps = {
  product: HttpTypes.StoreProduct
}

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export default function ProductReviewsQa({ product }: ProductReviewsQaProps) {
  // Reviews state
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [averageRating, setAverageRating] = useState<number | null>(null)
  const [flaggedCount, setFlaggedCount] = useState(0)
  const [loadingReviews, setLoadingReviews] = useState(false)

  // Review form state
  const [reviewRating, setReviewRating] = useState("5")
  const [reviewTitle, setReviewTitle] = useState("")
  const [reviewContent, setReviewContent] = useState("")
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null)

  // Questions state
  const [questions, setQuestions] = useState<QuestionItem[]>([])
  const [loadingQuestions, setLoadingQuestions] = useState(false)

  // Question form state
  const [questionText, setQuestionText] = useState("")
  const [submittingQuestion, setSubmittingQuestion] = useState(false)
  const [questionError, setQuestionError] = useState<string | null>(null)
  const [questionSuccess, setQuestionSuccess] = useState<string | null>(null)

  const fetchReviews = useCallback(async () => {
    setLoadingReviews(true)
    try {
      const res = await sdk.client.fetch<{
        reviews: ReviewItem[]
        average_rating: number | null
        flagged_count: number
      }>(`/store/products/${product.id}/reviews`, {
        method: "GET",
        headers: { "x-publishable-api-key": PUBLISHABLE_KEY },
      })
      setReviews(res.reviews || [])
      setAverageRating(res.average_rating)
      setFlaggedCount(res.flagged_count || 0)
    } catch {
      // Ignore network/load errors quietly or handle gracefully
    } finally {
      setLoadingReviews(false)
    }
  }, [product.id])

  const fetchQuestions = useCallback(async () => {
    setLoadingQuestions(true)
    try {
      const res = await sdk.client.fetch<{
        questions: QuestionItem[]
      }>(`/store/questions?product_id=${product.id}`, {
        method: "GET",
        headers: { "x-publishable-api-key": PUBLISHABLE_KEY },
      })
      setQuestions(res.questions || [])
    } catch {
      // Ignore load errors quietly
    } finally {
      setLoadingQuestions(false)
    }
  }, [product.id])

  useEffect(() => {
    void fetchReviews()
    void fetchQuestions()
  }, [fetchReviews, fetchQuestions])

  const handleReviewSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setReviewError(null)
    setReviewSuccess(null)

    const ratingNum = Number(reviewRating)
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      setReviewError("Rating must be an integer between 1 and 5. / 评分必须是 1 到 5 之间的整数。")
      return
    }

    setSubmittingReview(true)
    try {
      await sdk.client.fetch(`/store/products/${product.id}/reviews`, {
        method: "POST",
        headers: { "x-publishable-api-key": PUBLISHABLE_KEY },
        body: {
          product_id: product.id,
          rating: ratingNum,
          title: reviewTitle.trim(),
          content: reviewContent.trim(),
        },
      })
      setReviewSuccess("Review submitted successfully. / 评价提交成功。")
      setReviewTitle("")
      setReviewContent("")
      setReviewRating("5")
      void fetchReviews()
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Could not submit review (authentication or purchase required). / 无法提交评价（需要登录或购买记录）。"
      setReviewError(msg)
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleQuestionSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setQuestionError(null)
    setQuestionSuccess(null)

    if (!questionText.trim()) {
      setQuestionError("Question cannot be empty. / 问题不能为空。")
      return
    }

    setSubmittingQuestion(true)
    try {
      await sdk.client.fetch(`/store/questions`, {
        method: "POST",
        headers: { "x-publishable-api-key": PUBLISHABLE_KEY },
        body: {
          product_id: product.id,
          question: questionText.trim(),
        },
      })
      setQuestionSuccess("Question submitted successfully. / 问题提交成功。")
      setQuestionText("")
      void fetchQuestions()
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Could not submit question. / 无法提交问题。"
      setQuestionError(msg)
    } finally {
      setSubmittingQuestion(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-16" data-testid="product-reviews-qa">
      {/* Reviews Section */}
      <div className="flex flex-col gap-y-8 small:flex-row small:gap-x-16">
        <div className="w-full small:max-w-[420px]">
          <Heading level="h2" className="text-xl mb-2">
            Customer Reviews / 客户评价
          </Heading>
          <div className="flex items-center gap-x-3 mb-4">
            <Text className="text-2xl font-bold" data-testid="average-rating">
              {averageRating !== null ? `${averageRating} / 5` : "No ratings / 暂无评分"}
            </Text>
            <Text className="text-ui-fg-subtle text-small-regular">
              ({reviews.length} reviews / 条评价)
            </Text>
          </div>
          <Text className="text-ui-fg-subtle mb-6">
            Share your experience with this product. Verified buyers only. / 分享您对该商品的体验。仅限已购买家。
          </Text>

          <form
            className="flex flex-col gap-y-4"
            onSubmit={handleReviewSubmit}
            data-testid="review-form"
          >
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="review-rating" className="text-small-regular">
                Rating (1-5) / 评分 (1-5)
              </Label>
              <Input
                id="review-rating"
                data-testid="review-rating-input"
                type="number"
                min={1}
                max={5}
                value={reviewRating}
                onChange={(e) => setReviewRating(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="review-title" className="text-small-regular">
                Title / 标题
              </Label>
              <Input
                id="review-title"
                data-testid="review-title-input"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                required
                maxLength={120}
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="review-content" className="text-small-regular">
                Review / 内容
              </Label>
              <Textarea
                id="review-content"
                data-testid="review-content-input"
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                required
                maxLength={5000}
                rows={4}
              />
            </div>
            {reviewError && (
              <Text className="text-ui-fg-error" data-testid="review-error">
                {reviewError}
              </Text>
            )}
            {reviewSuccess && (
              <Text className="text-ui-fg-interactive" data-testid="review-success">
                {reviewSuccess}
              </Text>
            )}
            <Button
              type="submit"
              variant="primary"
              className="w-full h-10"
              isLoading={submittingReview}
              data-testid="review-submit-button"
            >
              Submit Review / 提交评价
            </Button>
          </form>
        </div>

        <div className="w-full">
          <div className="flex items-center justify-between mb-4">
            <Heading level="h2" className="text-xl">
              Reviews List / 评价列表
            </Heading>
            <Button
              size="small"
              variant="transparent"
              onClick={() => void fetchReviews()}
              isLoading={loadingReviews}
              data-testid="reviews-refresh"
            >
              Refresh / 刷新
            </Button>
          </div>
          {reviews.length === 0 ? (
            <Text className="text-ui-fg-muted" data-testid="reviews-empty">
              No public reviews yet. / 暂无公开评价。
            </Text>
          ) : (
            <ul className="flex flex-col gap-y-4" data-testid="reviews-list">
              {reviews.map((rev) => (
                <li
                  key={rev.id}
                  className="border rounded-rounded p-4 flex flex-col gap-y-2"
                  data-testid={`review-item-${rev.id}`}
                >
                  <div className="flex items-center justify-between">
                    <Text className="font-semibold text-small-regular">
                      {rev.title}
                    </Text>
                    <Text className="text-small-regular text-ui-fg-subtle">
                      ★ {rev.rating} / 5
                    </Text>
                  </div>
                  <Text className="text-small-regular">{rev.content}</Text>
                  <div className="flex items-center justify-between text-xs text-ui-fg-muted">
                    <span>{rev.author_name}</span>
                    <span>{new Date(rev.created_at).toLocaleDateString()}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Q&A Section */}
      <div className="flex flex-col gap-y-8 small:flex-row small:gap-x-16 border-t border-ui-border-base pt-12">
        <div className="w-full small:max-w-[420px]">
          <Heading level="h2" className="text-xl mb-2">
            Customer Q&A / 顾客问答
          </Heading>
          <Text className="text-ui-fg-subtle mb-6">
            Have a question about this product? Ask below. / 对此商品有疑问？在下方提问。
          </Text>

          <form
            className="flex flex-col gap-y-4"
            onSubmit={handleQuestionSubmit}
            data-testid="question-form"
          >
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="question-text" className="text-small-regular">
                Your Question / 你的问题
              </Label>
              <Textarea
                id="question-text"
                data-testid="question-input"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                required
                maxLength={2000}
                rows={3}
              />
            </div>
            {questionError && (
              <Text className="text-ui-fg-error" data-testid="question-error">
                {questionError}
              </Text>
            )}
            {questionSuccess && (
              <Text className="text-ui-fg-interactive" data-testid="question-success">
                {questionSuccess}
              </Text>
            )}
            <Button
              type="submit"
              variant="primary"
              className="w-full h-10"
              isLoading={submittingQuestion}
              data-testid="question-submit-button"
            >
              Ask Question / 提交提问
            </Button>
          </form>
        </div>

        <div className="w-full">
          <div className="flex items-center justify-between mb-4">
            <Heading level="h2" className="text-xl">
              Questions & Answers / 问答列表
            </Heading>
            <Button
              size="small"
              variant="transparent"
              onClick={() => void fetchQuestions()}
              isLoading={loadingQuestions}
              data-testid="questions-refresh"
            >
              Refresh / 刷新
            </Button>
          </div>
          {questions.length === 0 ? (
            <Text className="text-ui-fg-muted" data-testid="questions-empty">
              No questions yet. / 暂无问答。
            </Text>
          ) : (
            <ul className="flex flex-col gap-y-4" data-testid="questions-list">
              {questions.map((q) => (
                <li
                  key={q.id}
                  className="border rounded-rounded p-4 flex flex-col gap-y-2"
                  data-testid={`question-item-${q.id}`}
                >
                  <div className="flex items-start justify-between gap-x-2">
                    <Text className="font-semibold text-small-regular">
                      Q: {q.question}
                    </Text>
                    {q.verified_purchase && (
                      <span className="text-xs px-2 py-0.5 bg-ui-tag-neutral-bg text-ui-tag-neutral-text rounded-full whitespace-nowrap">
                        Verified Buyer / 已购买家
                      </span>
                    )}
                  </div>
                  {q.answer ? (
                    <div className="bg-ui-bg-subtle p-3 rounded-rounded mt-1">
                      <Text className="text-small-regular text-ui-fg-subtle">
                        <strong className="text-ui-fg-base">Answer / 回复:</strong> {q.answer}
                      </Text>
                    </div>
                  ) : (
                    <Text className="text-small-regular text-ui-fg-muted italic">
                      Awaiting answer… / 等待商家回复…
                    </Text>
                  )}
                  <Text className="text-xs text-ui-fg-muted">
                    {new Date(q.created_at).toLocaleDateString()}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
