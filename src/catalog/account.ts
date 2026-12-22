import { z } from "zod"
import { ticker, dateStr } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

const account = z.string().describe("Only this account, by the id or exact name from the 'accounts' command. All accounts are used when omitted")
const closedFrom = dateStr.describe("Include trades closed on or after this date (YYYY-MM-DD, ET). Defaults to January 1 of the current year")
const closedTo = dateStr.describe("Include trades closed on or before this date (YYYY-MM-DD, ET). Defaults to today")
const rows = z.number().int().min(1).max(100).describe("Number of rows to return (default 25, max 100)")

export const portfolioCatalog: ToolCatalog = {
  id: "uw_portfolio",
  summary: `Access the Trading Journal portfolio of the user that owns the API token: linked brokerage accounts, open positions, closed trades, performance, edge analysis and upcoming catalysts.

Returns only the token owner's own accounts. That user needs a Basic, Advanced, Max or professional plan on unusualwhales.com with a Trading Journal account connected, otherwise the endpoints return 403.

Available commands:
- accounts: List the user's Trading Journal accounts with broker, sync status and latest total value
- holdings: Get open stock, option, crypto and bond positions sorted by absolute exposure, with summary, top sectors/underlyings and options risk totals (account, limit optional)
- performance: Get time-weighted returns, P&L, monthly returns and risk metrics such as Sharpe ratio and drawdown (account, range optional)
- trades: Get closed stock and option trades with totals such as win rate, profit factor and expectancy (account, from, to, ticker, kind, sort, limit optional)
- edge: Get closed-trade results broken down by calls/puts/stocks, long/short, ticker, strategy, holding period, entry conditions and hour opened (account, from, to, ticker optional)
- ticker: Get open positions, closed-trade results and recent trades in one ticker and its options, with next earnings and dividend dates (ticker required; from, to, limit optional)
- catalysts: Get earnings reports and ex-dividend dates in the next 30 days for the user's holdings (account optional)
- rank: Get how the user's return and Sharpe ratio rank against other broker-verified traders over 3 months, YTD and 1 year

Returns are fractions (0.12 = 12%). Amounts are in USD.`,
  commands: [
    { name: "accounts", route: "/api/portfolio/accounts", params: z.object({}) },
    { name: "holdings", route: "/api/portfolio/holdings", params: z.object({ account: account.optional(), limit: rows.optional() }) },
    { name: "performance", route: "/api/portfolio/performance", params: z.object({ account: account.optional(), range: z.enum(["1d", "7d", "30d", "60d", "90d", "ytd", "1y", "all"]).describe("Period for P&L, months and metrics (default ytd)").optional() }) },
    {
      name: "trades",
      route: "/api/portfolio/trades",
      params: z.object({
        account: account.optional(),
        from: closedFrom.optional(),
        to: closedTo.optional(),
        ticker: ticker.describe("Only trades in this ticker or in options on it").optional(),
        kind: z.enum(["stock", "option"]).describe("Only stock or only option trades").optional(),
        sort: z.enum(["recent", "best", "worst"]).describe("Order by close date, newest first (default), or by realized P&L").optional(),
        limit: rows.optional(),
      }),
    },
    { name: "edge", route: "/api/portfolio/edge", params: z.object({ account: account.optional(), from: closedFrom.optional(), to: closedTo.optional(), ticker: ticker.describe("Only trades in this ticker or in options on it").optional() }) },
    { name: "ticker", route: "/api/portfolio/ticker/{ticker}", params: z.object({ ticker, from: closedFrom.optional(), to: closedTo.optional(), limit: rows.optional() }) },
    { name: "catalysts", route: "/api/portfolio/catalysts", params: z.object({ account: account.optional() }) },
    { name: "rank", route: "/api/portfolio/rank", params: z.object({}) },
  ],
}

export const watchlistsCatalog: ToolCatalog = {
  id: "uw_watchlists",
  summary: `Read the watchlists of the user that owns the API token.

Available commands:
- stocks: List the user's stock watchlists, newest first, with the tickers on each
- options: List the user's option watchlists, newest first, with the option symbols on each

Read-only. Creating watchlists and adding or removing tickers is done with uw_watchlists_manage, which the operator must enable with UW_ENABLE_WRITE_TOOLS.`,
  commands: [
    { name: "stocks", route: "/api/watchlists/stocks", params: z.object({}) },
    { name: "options", route: "/api/watchlists/options", params: z.object({}) },
  ],
}

const watchlistId = z.uuid().describe("Watchlist id, from uw_watchlists")
const watchlistName = z.string().min(1).max(100).describe("Watchlist name, at most 100 characters. Names are unique per user and watchlist type")
const watchlistColor = z.enum(["green", "red", "yellow", "blue", "purple", "pink", "orange", "gray"]).describe("Watchlist color shown on unusualwhales.com")
const watchlistTickers = z.array(ticker).min(1).describe("Ticker symbols (e.g., ['NVDA', 'AMD'])")

export const watchlistsManageCatalog: ToolCatalog = {
  id: "uw_watchlists_manage",
  write: true,
  summary: `WRITE TOOL — changes the watchlists of the user that owns the API token. Only call it when the user has asked for the change.

Available commands:
- create_stock_watchlist: Create a stock watchlist (name, tickers required; color optional). Unknown tickers are left out; fails when none remain
- create_option_watchlist: Create an option watchlist (name, chains required; color optional). Each option symbol must be unexpired and have data for the last trading day
- add_tickers: Add tickers to a stock watchlist, keeping the ones already on it (id, tickers required)
- remove_tickers: Remove tickers from a stock watchlist, keeping all others (id, tickers required)

Use uw_watchlists to list existing watchlists and their ids. Watchlist counts and sizes are limited by the user's plan. Default views provided by Unusual Whales cannot be changed.
A failed request is not retried: if one fails, check uw_watchlists before sending it again.`,
  commands: [
    {
      name: "create_stock_watchlist",
      method: "POST",
      route: "/api/watchlists/stocks",
      params: z.object({ name: watchlistName, tickers: watchlistTickers, color: watchlistColor.optional() }),
    },
    {
      name: "create_option_watchlist",
      method: "POST",
      route: "/api/watchlists/options",
      params: z.object({
        name: watchlistName,
        chains: z.array(z.string().min(1)).min(1).describe("Option symbols (e.g., ['AAPL261218C00250000'])"),
        color: watchlistColor.optional(),
      }),
    },
    {
      name: "add_tickers",
      method: "POST",
      route: "/api/watchlists/stocks/{id}/add-tickers",
      params: z.object({ id: watchlistId, tickers: watchlistTickers }),
    },
    {
      name: "remove_tickers",
      method: "POST",
      route: "/api/watchlists/stocks/{id}/remove-tickers",
      params: z.object({ id: watchlistId, tickers: watchlistTickers }),
    },
  ],
}
