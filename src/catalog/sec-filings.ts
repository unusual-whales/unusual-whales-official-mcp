import { z } from "zod"
import { ticker, dateStr, resultLimit } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

export const secFilingsCatalog: ToolCatalog = {
  id: "uw_sec_filings",
  summary: `Access SEC EDGAR filings, newest first.

Available commands:
- filings: Get SEC filings sorted by filing_date descending (ticker, form, start_date, end_date, limit, cursor optional)

When more rows match, the response holds a next_cursor: pass it as 'cursor' with the same filters to continue.`,
  commands: [
    {
      name: "filings",
      route: "/api/sec-filings",
      params: z.object({
        ticker: ticker.optional(),
        form: z.string().describe("Only filings of this SEC form type, matched exactly (e.g., '8-K', '10-Q/A', 'SC 13D')").optional(),
        start_date: dateStr.describe("Only filings with a filing_date on or after this date (YYYY-MM-DD)").optional(),
        end_date: dateStr.describe("Only filings with a filing_date on or before this date (YYYY-MM-DD)").optional(),
        limit: resultLimit.optional(),
        cursor: z.string().describe("The next_cursor value of the previous response, unchanged").optional(),
      }),
    },
  ],
}
