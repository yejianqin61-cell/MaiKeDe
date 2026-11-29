import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { PayPalPaymentProviderService } from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [PayPalPaymentProviderService],
})

export { PayPalPaymentProviderService }
export { PayPalApiError, PayPalRestClient } from "./paypal-client"
export type { PayPalEnvironment, PayPalProviderOptions } from "./types"
