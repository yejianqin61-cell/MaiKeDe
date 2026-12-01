import { MedusaService } from "@medusajs/framework/utils"
import ProductQuestion from "./models/product-question"
import Review from "./models/review"

class ReviewModuleService extends MedusaService({ Review, ProductQuestion }) {}

export default ReviewModuleService
