export function deriveCustomerTags(input?: {
  existingTags?: string[]
  metadata?: Record<string, unknown>
}): string[] {
  const existingTags = input?.existingTags || []
  const metadata = input?.metadata || {}

  const tags = new Set<string>(existingTags)

  const accountType = metadata.account_type
  const companyName = metadata.company_name
  const countryCode = metadata.country_code

  const isEnterprise =
    accountType === "enterprise" ||
    (typeof companyName === "string" && companyName.trim().length > 0)

  if (isEnterprise) {
    tags.add("enterprise_buyer")
  } else {
    tags.add("individual_buyer")
  }

  if (typeof countryCode === "string" && countryCode.trim().length > 0) {
    tags.add(`region:${countryCode.trim().toLowerCase()}`)
  }

  return Array.from(tags).sort()
}
