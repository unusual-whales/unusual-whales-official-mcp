import { z } from "zod"
import { ticker, dateStr, optionKind } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

const sortDirection = z.enum(["desc", "asc"]).describe("Sort direction (default desc)")

export const accountOptionVolumesCatalog: ToolCatalog = {
  id: "uw_account_option_volumes",
  summary: `Access UnusualWhales option volume split by account type: customer, firm and market maker.

Option contracts are counted per underlying and per account type. The data has no opening/closing side and no trade direction, and a date's data is usually available the next morning.

Available commands:
- by_date: Get the account-type volume split of every ticker with option volume on one date (date, order, order_direction, limit, page optional)
- ticker: Get the daily account-type volume split of a ticker, newest first, with day-over-day changes (ticker required; start_date, end_date, limit optional)
- breakdown: Get a ticker's rows on one date split by account type, calls/puts, exchange and option root (ticker required; date optional)`,
  commands: [
    {
      name: "by_date",
      route: "/api/account-option-volumes",
      params: z.object({
        date: dateStr.describe("Trading date (YYYY-MM-DD). Defaults to the latest date with data").optional(),
        order: z.enum(["ticker", "customer_volume", "firm_volume", "market_maker_volume", "total_volume"]).describe("Field to sort by (default customer_volume). total_volume is the sum of the three account types").optional(),
        order_direction: sortDirection.optional(),
        limit: z.number().int().min(1).max(500).describe("Maximum number of results (default 500)").optional(),
        page: z.number().int().min(0).describe("Page to return, starting at 0").optional(),
      }),
    },
    {
      name: "ticker",
      route: "/api/account-option-volumes/{ticker}",
      params: z.object({
        ticker,
        start_date: dateStr.describe("Only rows on or after this date (YYYY-MM-DD)").optional(),
        end_date: dateStr.describe("Only rows on or before this date (YYYY-MM-DD)").optional(),
        limit: z.number().int().min(1).max(500).describe("Maximum number of results (default 500)").optional(),
      }),
    },
    {
      name: "breakdown",
      route: "/api/account-option-volumes/{ticker}/breakdown",
      params: z.object({
        ticker,
        date: dateStr.describe("Trading date (YYYY-MM-DD). Defaults to the latest date with data").optional(),
      }),
    },
  ],
}

export const flexOptionsCatalog: ToolCatalog = {
  id: "uw_flex_options",
  summary: `Access UnusualWhales FLEX option data: customizable exchange-listed contracts with non-standard strikes, expiries, settlement and exercise styles, used mostly by institutions.

FLEX data always lags by one trading day, so the latest date is the previous trading day.

Available commands:
- contracts: Get the FLEX option contracts of a date with open interest and mark, sorted by open interest by default (all params optional)
- market: Get the market-wide FLEX open interest per day over the last two years next to listed-option OI, plus every ticker with FLEX OI on the date (date optional)
- ticker: Get the daily FLEX open interest and contract count of a ticker over the last two years (ticker required)
- chain: Get the daily open interest and mark of one FLEX contract over the last two years (chain required)`,
  commands: [
    {
      name: "contracts",
      route: "/api/flex-options",
      params: z.object({
        date: dateStr.describe("Trading date (YYYY-MM-DD). Defaults to the latest date with FLEX data").optional(),
        ticker_symbol: z.string().describe("Comma-separated tickers. Prefix the first with '-' to exclude (e.g., 'SPX,NDX' or '-SPX')").optional(),
        min_dte: z.number().int().min(0).describe("Minimum days to expiry").optional(),
        max_dte: z.number().int().min(0).describe("Maximum days to expiry").optional(),
        option_type: optionKind.optional(),
        min_strike: z.number().min(0).describe("Minimum strike").optional(),
        max_strike: z.number().min(0).describe("Maximum strike").optional(),
        min_open_interest: z.number().int().min(0).describe("Minimum open interest").optional(),
        max_open_interest: z.number().int().min(0).describe("Maximum open interest").optional(),
        settlements: z.array(z.enum(["am", "pm", "asian", "cliquet"])).describe("Only contracts with one of these settlement types").optional(),
        exercise_styles: z.array(z.enum(["american", "european"])).describe("Only contracts with one of these exercise styles").optional(),
        deliveries: z.array(z.enum(["physical", "cash"])).describe("Only contracts with one of these delivery types").optional(),
        oi_changes_only: z.boolean().describe("Only contracts whose open interest differs from the previous trading day").optional(),
        order: z.enum(["open_interest", "premium", "oi_change", "oi_change_perc", "mark", "strike", "expiry", "ticker", "option_symbol"]).describe("Field to sort by (default open_interest). premium is mark x open_interest").optional(),
        order_direction: sortDirection.optional(),
        limit: z.number().int().min(1).max(1000).describe("Maximum number of results (default 100, max 1000)").optional(),
      }),
      queryRenames: { settlements: "settlements[]", exercise_styles: "exercise_styles[]", deliveries: "deliveries[]" },
    },
    { name: "market", route: "/api/flex-options/market", params: z.object({ date: dateStr.describe("Trading date (YYYY-MM-DD). Defaults to the latest date with FLEX data").optional() }) },
    { name: "ticker", route: "/api/flex-options/{ticker}", params: z.object({ ticker }) },
    { name: "chain", route: "/api/flex-options/chain/{chain}", params: z.object({ chain: z.string().min(1).describe("FLEX option symbol as returned in option_symbol (e.g., 4SPX261218P05000000)") }) },
  ],
}
