import { z } from "zod"
import { dateStr, resultLimit, tradeSide } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

export const derivativesCatalog: ToolCatalog = {
  id: "uw_options",
  summary: `Access UnusualWhales option contract data including flow, historic prices, intraday data, and volume profiles.

Available commands:
- flow: Get option contract flow (id required; side, min_premium, limit, date optional)
- historic: Get historic option contract data (id required; limit optional)
- intraday: Get intraday option contract data (id required; date optional)
- volume_profile: Get volume profile for option contract (id required; date optional)
- structure_price: Get the live price and greeks of one unit of a custom structure of up to 8 legs, e.g. a vertical or ratio spread (legs required)

The 'id' parameter is the option contract symbol (e.g., AAPL240119C00150000).`,
  commands: [
    { name: "flow", route: "/api/option-contract/{id}/flow", params: z.object({ id: z.string().describe("Option contract ID/symbol (e.g., AAPL240119C00150000)"), side: tradeSide.describe("Trade side (ALL, ASK, BID, or MID)").default("ALL").optional(), min_premium: z.number().int().nonnegative().describe("Minimum premium filter").default(0).optional(), limit: resultLimit.optional(), date: dateStr.optional() }) },
    { name: "historic", route: "/api/option-contract/{id}/historic", params: z.object({ id: z.string().describe("Option contract ID/symbol (e.g., AAPL240119C00150000)"), limit: resultLimit.optional() }) },
    { name: "intraday", route: "/api/option-contract/{id}/intraday", params: z.object({ id: z.string().describe("Option contract ID/symbol (e.g., AAPL240119C00150000)"), date: dateStr.optional() }) },
    { name: "structure_price", route: "/api/option-structures/price", params: z.object({ legs: z.string().min(1).describe("Legs of one structure unit, comma-separated, each as OPTION_SYMBOL:RATIO. Positive ratio buys, negative sells (e.g., 'SPY261218C00715000:1,SPY261218C00730000:-1')") }) },
    { name: "volume_profile", route: "/api/option-contract/{id}/volume-profile", params: z.object({ id: z.string().describe("Option contract ID/symbol (e.g., AAPL240119C00150000)"), date: dateStr.optional() }) },
  ],
}
