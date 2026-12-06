export interface OrderRecord {
  status?: string
  total?: number
  refunded_total?: number
}

export interface SalesReport {
  gross_sales: number
  order_count: number
  average_order_value: number
  refunded_total: number
  refund_rate: number
}

export function aggregateSalesReport(orders: OrderRecord[]): SalesReport {
  let gross_sales = 0
  let order_count = 0
  let refunded_total = 0

  for (const order of orders) {
    if (order.status === "canceled") {
      continue
    }
    order_count++
    gross_sales += order.total ?? 0
    refunded_total += order.refunded_total ?? 0
  }

  const average_order_value =
    order_count > 0 ? Math.round((gross_sales / order_count) * 100) / 100 : 0
  const refund_rate =
    gross_sales > 0 ? Math.round((refunded_total / gross_sales) * 10000) / 10000 : 0

  return {
    gross_sales,
    order_count,
    average_order_value,
    refunded_total,
    refund_rate,
  }
}
