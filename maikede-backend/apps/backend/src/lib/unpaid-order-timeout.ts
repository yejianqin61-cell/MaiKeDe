export function getUnpaidOrderCutoff(now: Date, timeoutMinutes: number): Date {
  return new Date(now.getTime() - timeoutMinutes * 60 * 1000)
}

export function shouldCancelUnpaidOrder(
  order: {
    status?: string
    payment_status?: string
    created_at?: string | Date
  },
  cutoffDate: Date
): boolean {
  if (!order) {
    return false
  }

  if (order.status !== "pending") {
    return false
  }

  // payment_status must NOT be captured and NOT authorized
  const paymentStatus = order.payment_status
  if (paymentStatus === "captured" || paymentStatus === "authorized") {
    return false
  }

  if (!order.created_at) {
    return false
  }

  const createdAt = new Date(order.created_at)
  if (isNaN(createdAt.getTime())) {
    return false
  }

  return createdAt < cutoffDate
}
