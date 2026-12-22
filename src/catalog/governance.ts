import { z } from "zod"
import { ticker, dateStr, resultLimit, boolFlag } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

export const congressCatalog: ToolCatalog = {
  id: "uw_congress",
  summary: `Access UnusualWhales congress trading data including trades by congress members.

Available commands:
- recent_trades: Get recent trades by congress members
- late_reports: Get recent late reports by congress members
- congress_trader: Get trades by a specific congress member (name required)
- politicians: List politicians with trade data (trade count, first/last trade date, party, chamber, gender). Optional last_traded_within_months filter.`,
  commands: [
    { name: "recent_trades", route: "/api/congress/recent-trades", params: z.object({ ticker: ticker.optional(), date: dateStr.optional(), page: z.number().int().min(1).describe("Page number, starting at 1 (use with limit)").optional(), limit: resultLimit.min(1).max(200).default(100).describe("Maximum number of results (default 100, max 200)").optional() }) },
    { name: "late_reports", route: "/api/congress/late-reports", params: z.object({ ticker: ticker.optional(), date: dateStr.optional(), page: z.number().int().min(1).describe("Page number, starting at 1 (use with limit)").optional(), limit: resultLimit.min(1).max(200).default(100).describe("Maximum number of results (default 100, max 200)").optional() }) },
    { name: "congress_trader", route: "/api/congress/congress-trader", params: z.object({ name: z.string().describe("Congress member name").default("Nancy Pelosi").optional(), ticker: ticker.optional(), date: dateStr.optional(), date_from: dateStr.describe("Earliest trade date (YYYY-MM-DD)").optional(), page: z.number().int().min(1).describe("Page number for paginated results").optional(), limit: resultLimit.min(1).max(200).default(100).describe("Maximum number of results (default 100, max 200)").optional() }) },
    { name: "politicians", route: "/api/congress/politicians", params: z.object({ last_traded_within_months: z.number().int().min(1).max(240).describe("Filter to politicians who traded within the last N months").optional() }) },
  ],
}

export const politiciansCatalog: ToolCatalog = {
  id: "uw_politicians",
  premium: true,
  summary: `PREMIUM TOOL. Requires the "politician-ports" scope on your API token. Contact dev@unusualwhales.com to upgrade your access.

Access UnusualWhales politician portfolio and trading data.

Available commands:
- people: List all politicians
- portfolio: Get a politician's portfolio (politician_id required; optional: aggregate_all_portfolios)
- recent_trades: Get recent politician trades (optional: date, ticker, politician_id, filter_late_reports, disclosure_newer_than, disclosure_older_than, transaction_newer_than, transaction_older_than)
- holders: Get politicians holding a ticker (ticker required; optional: aggregate_all_portfolios)
- disclosures: Get annual disclosure file records (optional: politician_id, latest_only, year)`,
  commands: [
    { name: "people", route: "/api/politician-portfolios/people", params: z.object({}) },
    { name: "portfolio", route: "/api/politician-portfolios/{politician_id}", params: z.object({ politician_id: z.uuid().describe("Politician ID"), aggregate_all_portfolios: z.boolean().describe("Aggregate all portfolios").optional() }) },
    {
      name: "recent_trades",
      route: "/api/politician-portfolios/recent_trades",
      params: z.object({
        politician_id: z.uuid().describe("Politician ID").optional(),
        ticker: ticker.describe("Ticker symbol").optional(),
        limit: z.number().int().min(1).max(500).default(500).describe("Maximum number of results").optional(),
        page: z.number().describe("Page number for pagination").optional(),
        date: dateStr.describe("Filter by date").optional(),
        filter_late_reports: z.boolean().default(false).describe("Filter out late reports").optional(),
        disclosure_newer_than: dateStr.describe("Disclosures newer than date").optional(),
        disclosure_older_than: dateStr.describe("Disclosures older than date").optional(),
        transaction_newer_than: dateStr.describe("Transactions newer than date").optional(),
        transaction_older_than: dateStr.describe("Transactions older than date").optional(),
      }),
    },
    { name: "holders", route: "/api/politician-portfolios/holders/{ticker}", params: z.object({ ticker: ticker.describe("Ticker symbol (required)"), aggregate_all_portfolios: z.boolean().describe("Aggregate all portfolios").optional() }) },
    { name: "disclosures", route: "/api/politician-portfolios/disclosures", params: z.object({ politician_id: z.uuid().describe("Politician ID").optional(), latest_only: z.boolean().describe("Return only most recent disclosure").optional(), year: z.number().describe("Filter by disclosure year").optional() }) },
  ],
}

const cycle = z.number().int().describe("Two-year election cycle, e.g. 2026 (defaults to the current cycle)")
const fecPage = z.number().int().min(1).describe("Page number (default 1)")
const fecLimit = z.number().int().min(1).max(200).describe("Rows per page (default 50, max 200)")

export const politicsCatalog: ToolCatalog = {
  id: "uw_politics",
  premium: true,
  summary: `PREMIUM TOOL. Most commands are enterprise-only. Contact enterprise@unusualwhales.com for access.

Access UnusualWhales company-politics data: FEC contributions linked to public companies (corporate PACs and employee-tier estimates), lobbying spend, and congress trades with the politician linked.

Available commands:
- fec_companies: List public companies with tracked political activity — PAC counts and totals, employee-tier estimates, party split, lobbying spend (cycle, min_total, page, limit optional)
- fec_candidates: Rank federal candidates by company-linked money received in a cycle (cycle, office, state, party, page, limit optional)
- fec_contributions: Company-politics contribution feed. aggregated='true' (default) gives company x candidate x cycle x tier rows; aggregated='false' gives individual contributions paged by cursor (ticker, candidate_id, politician_id, party, cycle, tier and more optional)
- fec_company_lobbying: Get lobbying spend per quarter for a company from Senate LDA filings with top issue codes (ticker required; include_filings, page, limit optional)
- fec_company_people: Get the people around a company — candidates funded by its PAC and employees, politicians who traded the stock, and insiders (ticker required; cycle optional)
- politician_trades: Get trades reported by members of congress with the politician linked where known (date, ticker, politician_id, order_by and more optional)`,
  commands: [
    { name: "fec_companies", route: "/api/politics/fec/companies", params: z.object({ cycle: cycle.optional(), min_total: z.number().int().min(0).describe("Minimum combined total in USD").optional(), page: fecPage.optional(), limit: fecLimit.optional() }) },
    { name: "fec_candidates", route: "/api/politics/fec/candidates", params: z.object({ cycle: cycle.optional(), office: z.enum(["house", "senate", "president"]).describe("Office sought").optional(), state: z.string().length(2).describe("Two-letter state code").optional(), party: z.string().describe("Party code (e.g., DEM, REP)").optional(), page: fecPage.optional(), limit: fecLimit.optional() }) },
    {
      name: "fec_contributions",
      route: "/api/politics/fec/contributions",
      params: z.object({
        aggregated: boolFlag.describe("'true' (default) returns company x candidate x cycle x tier rows; 'false' returns individual contributions").optional(),
        ticker: ticker.describe("Company ticker — returns that company's candidates").optional(),
        candidate_id: z.number().int().describe("FEC candidate id — returns that candidate's companies").optional(),
        politician_id: z.string().describe("Politician UUID (aggregated only)").optional(),
        party: z.string().describe("Party code (e.g., DEM, REP)").optional(),
        cycle: cycle.optional(),
        tier: z.enum(["pac", "employee", "all"]).describe("Contribution tier (aggregated default all)").optional(),
        min_amount: z.number().int().describe("Minimum contribution amount (row-level only)").optional(),
        min_date: dateStr.describe("Earliest contribution date (row-level only, YYYY-MM-DD)").optional(),
        max_date: dateStr.describe("Latest contribution date (row-level only, YYYY-MM-DD)").optional(),
        include_totals: z.boolean().describe("Aggregated only: add a totals block").optional(),
        cursor: z.string().describe("Row-level keyset cursor: pass back next_cursor from the previous response").optional(),
        page: fecPage.optional(),
        limit: fecLimit.optional(),
      }),
    },
    { name: "fec_company_lobbying", route: "/api/politics/fec/company/{ticker}/lobbying", params: z.object({ ticker: ticker.describe("Company ticker"), include_filings: z.boolean().describe("Add the paginated filing list").optional(), page: fecPage.optional(), limit: fecLimit.optional() }) },
    { name: "fec_company_people", route: "/api/politics/fec/company/{ticker}/people", params: z.object({ ticker: ticker.describe("Company ticker"), cycle: cycle.optional() }) },
    {
      name: "politician_trades",
      route: "/api/politics/politician/trades",
      params: z.object({
        politician_id: z.uuid().describe("Politician ID").optional(),
        ticker: ticker.describe("Ticker symbol").optional(),
        date: dateStr.describe("Only trades with a transaction date on or before this date").optional(),
        filter_late_reports: z.boolean().describe("Filter out trades with a transaction date after the input date").optional(),
        disclosure_newer_than: z.string().describe("Only trades with a disclosure date on or after this date").optional(),
        disclosure_older_than: z.string().describe("Only trades with a disclosure date on or before this date").optional(),
        transaction_newer_than: z.string().describe("Only trades with a transaction date on or after this date").optional(),
        transaction_older_than: z.string().describe("Only trades with a transaction date on or before this date").optional(),
        order_by: z.enum(["filed_at_date", "transaction_date", "low_value", "mid_value", "high_value"]).describe("Field to order by (default filed_at_date)").optional(),
        order_direction: z.enum(["desc", "asc"]).describe("Sort direction (default desc)").optional(),
        limit: resultLimit.optional(),
        page: z.number().int().min(1).describe("Page number (default 1)").optional(),
      }),
    },
  ],
}
