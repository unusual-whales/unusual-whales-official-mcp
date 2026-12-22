import { z } from "zod"
import type { ToolCatalog } from "../engine.js"

const pair = z.string().min(1).max(20).describe("Crypto pair (e.g., BTC-USD, ETH-USD)")

const cryptoCandle = z.enum(["1m", "5m", "10m", "15m", "30m", "1h", "4h", "1d", "1w"])

const blockchain = z.enum([
  "arbitrum", "avalanche", "binance_smart_chain", "bitcoin", "cardano",
  "dogecoin", "ethereum", "fantom", "optimism", "polkadot",
  "polygon", "ripple", "solana", "tron",
])

const tokenAddress = z.string().min(1).describe("Solana token address (e.g., So11111111111111111111111111111111111111112)")
const walletAddress = z.string().min(1).describe("Solana wallet address")
const poolId = z.string().min(1).describe("Solana liquidity pool id")
const window = z.enum(["1h", "6h", "24h", "7d"]).describe("Trailing window (default 24h)")
const rfc3339 = z.string().describe("RFC 3339 timestamp (e.g., 2024-01-25T18:30:00Z)")

/** Cursor / range paging shared by every Solana trade feed. */
const tradePaging = {
  next_token: z.string().describe("next_token of the previous page. Cannot be combined with from, to, before or before_tx").optional(),
  from: rfc3339.describe("Start of the range (RFC 3339). Requires 'to'").optional(),
  to: rfc3339.describe("End of the range (RFC 3339). Requires 'from'").optional(),
  before: rfc3339.describe("Return trades at or before this time, walking back from it. Use instead of from/to").optional(),
  before_tx: z.string().describe("With 'before', start after this transaction hash (the one the previous page ended on)").optional(),
  order: z.enum(["desc", "asc"]).describe("Order by block time (default desc, latest first)").optional(),
}

const tradeLimit = z.number().int().min(1).max(1000).describe("Maximum number of results (max 1000)")
const rankLimit = z.number().int().min(1).max(500).describe("Maximum number of results (default 100, max 500)")
const minUsd = z.number().min(0).describe("Only trades worth at least this many USD")
const excludeRoundTrips = z.boolean().describe("Leave out round trips: one wallet buying and selling the same amount of a token within 1%")
const tokenRange = (field: string, label: string): Record<string, z.ZodType> => ({
  [`min_${field}`]: z.number().describe(`Minimum ${label} (inclusive)`).optional(),
  [`max_${field}`]: z.number().describe(`Maximum ${label} (inclusive)`).optional(),
})

export const digitalAssetsCatalog: ToolCatalog = {
  id: "uw_crypto",
  summary: `Access UnusualWhales crypto data including prices, OHLC candles, whale trades, whale transactions, and Solana on-chain tokens, pools, wallets and trades.

Available commands:
- state: Get current state for a crypto pair with 24h OHLCV data (pair required)
- ohlc: Get OHLC candles for a crypto pair (pair, candle_size required; limit, date optional)
- whales_recent: Get recent large crypto whale trades (limit optional)
- whale_transactions: Get whale transactions across blockchains (limit, blockchain, token_symbol optional)

Solana on-chain commands (tokens, pools and wallets are identified by address):
- tokens: Screen Solana tokens by liquidity, supply, market cap, holders, 24h volume, age, symbol or name (all params optional)
- token: Get metadata, price, volume and trade counts of a token (token required)
- token_stats: Get buy/sell swap counts, USD volume and unique wallets of a token over the trailing 5m, 1h, 6h and 24h (token required)
- token_traders: Get the wallets that traded a token the most since the top of the previous hour (token required; sort, direction, limit optional)
- token_candles: Get USD price candles of a token, for one pair or across every pair (interval required; token1 + from + to, or next_token)
- trades: Get the trades of a token — swaps plus liquidity adds/removes (token required unless next_token; owner, min_usd, exclude_round_trips, paging optional)
- large_trades: Get swaps worth at least min_usd (default and minimum $50,000) across all tokens (paging optional)
- pools_active: Get the liquidity pools with the most swaps or USD volume over a trailing window (window, token, sort, limit optional)
- pool_stats: Get swap trades, volume, tokens and top wallets of a pool (pool required; window optional)
- pool_trades: Get the trades in a pool (pool required; token, min_usd, paging optional)
- wallets_active: Get the wallets with the most swaps or USD volume over a trailing window (window, token, sort, limit optional)
- wallet_stats: Get realized/unrealized PnL and win rate of a wallet, overall and per token (wallet required; window, token optional)
- wallet_trades: Get the trades of a wallet (wallet required; token, min_usd, paging optional)

Trade feeds page with either next_token, or before (+ before_tx), or both from and to. Responses carry a next_token while more trades are available.

Supported candle sizes: 1m, 5m, 10m, 15m, 30m, 1h, 4h, 1d, 1w
Supported blockchains: ethereum, bitcoin, solana, polygon, arbitrum, avalanche, binance_smart_chain, cardano, dogecoin, fantom, optimism, polkadot, ripple, tron`,
  commands: [
    { name: "state", route: "/api/crypto/{pair}/state", params: z.object({ pair }) },
    { name: "ohlc", route: "/api/crypto/{pair}/ohlc/{candle_size}", params: z.object({ pair, candle_size: cryptoCandle, limit: z.number().int().min(1).max(500).default(100).optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Date in YYYY-MM-DD format").optional() }) },
    { name: "whales_recent", route: "/api/crypto/whales/recent", params: z.object({ limit: z.number().int().min(1).max(500).default(100).optional() }) },
    { name: "whale_transactions", route: "/api/crypto/whale-transactions", params: z.object({ limit: z.number().int().min(1).max(500).default(100).optional(), blockchain: blockchain.optional(), token_symbol: z.string().describe("Filter by token symbol (e.g., ETH, USDT)").optional() }) },
    {
      name: "tokens",
      route: "/api/crypto/list_tokens",
      params: z.object({
        ...tokenRange("liquidity", "liquidity"),
        ...tokenRange("total_supply", "total supply"),
        ...tokenRange("circulating_supply", "circulating supply"),
        ...tokenRange("market_cap", "market cap"),
        ...tokenRange("holders", "holder count"),
        ...tokenRange("volume_24h", "24h volume"),
        hide_low_quality: z.boolean().describe("Leave out likely fake/spam tokens: fewer than 50 holders, zero market cap, or market cap above $10M per holder").optional(),
        min_created_at: rfc3339.describe("Only tokens created at or after this RFC 3339 time").optional(),
        max_created_at: rfc3339.describe("Only tokens created at or before this RFC 3339 time").optional(),
        symbol: z.string().describe("Only tokens with exactly this symbol (e.g., BONK)").optional(),
        name: z.string().describe("Only tokens whose name contains this text, ignoring case").optional(),
        sort: z.enum(["market_cap", "liquidity", "volume_24h", "volume_1h", "volume_6h", "price_change_24h", "holder", "trades_1h", "trades_6h", "trades_24h"]).describe("Field to sort by (default market_cap)").optional(),
        order: z.enum(["desc", "asc"]).describe("Sort direction (default desc)").optional(),
        page: z.number().int().min(0).describe("Page of 'limit' tokens, starting at 0").optional(),
        limit: z.number().int().min(1).max(1000).describe("Maximum number of results (default 100, max 1000)").optional(),
      }),
    },
    { name: "token", route: "/api/crypto/token/{token}", params: z.object({ token: tokenAddress }) },
    { name: "token_stats", route: "/api/crypto/token/{token}/stats", params: z.object({ token: tokenAddress }) },
    {
      name: "token_traders",
      route: "/api/crypto/token/{token}/traders",
      params: z.object({
        token: tokenAddress,
        sort: z.enum(["volume_usd", "net_usd", "trades"]).describe("Value to rank wallets by (default volume_usd). trades is buys plus sells").optional(),
        direction: z.enum(["desc", "asc"]).describe("desc ranks the largest values first (default)").optional(),
        limit: rankLimit.optional(),
      }),
    },
    {
      name: "token_candles",
      route: "/api/crypto/candles/{interval}",
      params: z.object({
        interval: z.enum(["1min", "5min", "15min", "30min", "1hour", "2hour", "4hour", "1day", "1week", "1month"]).describe("Length of each candle"),
        token1: tokenAddress.describe("Address of the token to return candles for. Required without next_token").optional(),
        token2: z.string().describe("Address of the other token of the pair. Without it, candles cover every pair token1 trades in").optional(),
        from: rfc3339.describe("Start of the range (RFC 3339). Required without next_token").optional(),
        to: rfc3339.describe("End of the range (RFC 3339). Required without next_token").optional(),
        next_token: z.string().describe("next_token of the previous page; the other query params are ignored when set").optional(),
      }),
    },
    {
      name: "trades",
      route: "/api/crypto/trades",
      params: z.object({
        token: tokenAddress.describe("Address of the token to return trades for. Required without next_token").optional(),
        owner: z.string().describe("Only trades whose tokens this wallet owns").optional(),
        ...tradePaging,
        limit: tradeLimit.optional(),
        min_usd: minUsd.optional(),
        exclude_round_trips: excludeRoundTrips.optional(),
      }),
    },
    {
      name: "large_trades",
      route: "/api/crypto/trades/large",
      params: z.object({
        ...tradePaging,
        limit: tradeLimit.optional(),
        min_usd: z.number().min(50000).describe("Only swaps worth at least this many USD (default and minimum 50000)").optional(),
        exclude_round_trips: excludeRoundTrips.optional(),
      }),
    },
    {
      name: "pools_active",
      route: "/api/crypto/pools/active",
      params: z.object({
        window: window.optional(),
        token: z.string().describe("Rank only pools that swap this token address").optional(),
        sort: z.enum(["trades", "volume_usd"]).describe("Rank by number of trades (default) or USD volume").optional(),
        limit: rankLimit.optional(),
      }),
    },
    { name: "pool_stats", route: "/api/crypto/pool/{pool}/stats", params: z.object({ pool: poolId, window: window.optional() }) },
    {
      name: "pool_trades",
      route: "/api/crypto/pool/{pool}/trades",
      params: z.object({
        pool: poolId,
        token: z.string().describe("Only trades with this token address on either side").optional(),
        ...tradePaging,
        limit: tradeLimit.optional(),
        min_usd: minUsd.optional(),
      }),
    },
    {
      name: "wallets_active",
      route: "/api/crypto/wallets/active",
      params: z.object({
        window: window.optional(),
        token: z.string().describe("Count only swaps with this token address on either side").optional(),
        sort: z.enum(["trades", "volume_usd"]).describe("Rank by number of trades (default) or USD volume").optional(),
        limit: rankLimit.optional(),
      }),
    },
    {
      name: "wallet_stats",
      route: "/api/crypto/wallet/{wallet}/stats",
      params: z.object({
        wallet: walletAddress,
        window: window.optional(),
        token: z.string().describe("Count only this token address").optional(),
      }),
    },
    {
      name: "wallet_trades",
      route: "/api/crypto/wallet/{wallet}/trades",
      params: z.object({
        wallet: walletAddress,
        token: z.string().describe("Only trades with this token address on either side").optional(),
        ...tradePaging,
        limit: tradeLimit.optional(),
        min_usd: minUsd.optional(),
      }),
    },
  ],
}

const underlying = z.enum(["BTC", "ETH", "SOL"]).describe("Underlying of the options (BTC, ETH or SOL)")
const pageLimit = z.number().int().min(1).max(1000).describe("Maximum number of results (default 1000, max 1000)")
const pageOffset = z.number().int().min(0).describe("Number of rows to skip, latest first")

export const cryptoOptionsCatalog: ToolCatalog = {
  id: "uw_crypto_options",
  summary: `Access UnusualWhales crypto options data from Deribit for BTC, ETH and SOL: chains, per-strike history, volume/OI/IV time series, volatility surface, term structure and volatility indexes.

Available commands:
- instruments: List the underlyings with listed options, ordered by 24h volume, with spot price
- chain: Get the unexpired options of an underlying, one row per strike and expiry with the call and the put (symbol required; expiry optional)
- chain_history: Get the scraped states of the call and put at one strike and expiry, latest first (symbol, strike, expiry required; start, end, limit, offset optional)
- timeseries: Get volume, open interest and IV of all options of an underlying per time bucket (symbol, timeframe required; start, end, limit, offset optional)
- volatility_surface: Get the IV of each unexpired option of an underlying, ordered by strike and expiry (symbol required)
- volatility_term_structure: Get the average near-the-money IV of each unexpired expiry (symbol required)
- volatility_latest: Get the latest volatility indexes of each underlying
- volatility_today: Get the volatility indexes calculated in the last 24 hours, latest first
- volatility_metrics: Get volatility index history between start and end (symbol, start, end optional)

Timestamps are RFC 3339 (e.g., 2026-11-27T08:00:00Z). Option states are scraped every few minutes.`,
  commands: [
    { name: "instruments", route: "/api/crypto/options/instruments", params: z.object({}) },
    { name: "chain", route: "/api/crypto/options/chain", params: z.object({ symbol: underlying, expiry: rfc3339.describe("Only the options of this expiry (RFC 3339)").optional() }) },
    {
      name: "chain_history",
      route: "/api/crypto/options/chain/history",
      params: z.object({
        symbol: underlying,
        strike: z.number().positive().describe("Strike price in USD"),
        expiry: rfc3339.describe("Expiry of the options (RFC 3339, e.g., 2026-11-27T08:00:00Z)"),
        start: rfc3339.describe("Return scrapes at or after this time (default 30 days before end)").optional(),
        end: rfc3339.describe("Return scrapes at or before this time (default now)").optional(),
        limit: pageLimit.optional(),
        offset: pageOffset.optional(),
      }),
    },
    {
      name: "timeseries",
      route: "/api/crypto/options/timeseries",
      params: z.object({
        symbol: underlying,
        timeframe: z.enum(["5m", "30m", "1h", "4h"]).describe("Bucket size"),
        start: rfc3339.describe("Return buckets starting at or after this time (default 24 hours before end)").optional(),
        end: rfc3339.describe("Return buckets starting at or before this time (default now)").optional(),
        limit: pageLimit.optional(),
        offset: pageOffset.optional(),
      }),
    },
    { name: "volatility_surface", route: "/api/crypto/options/volatility/surface", params: z.object({ symbol: underlying }) },
    { name: "volatility_term_structure", route: "/api/crypto/options/volatility/term-structure", params: z.object({ symbol: underlying }) },
    { name: "volatility_latest", route: "/api/crypto/options/volatility/latest", params: z.object({}) },
    { name: "volatility_today", route: "/api/crypto/options/volatility/today", params: z.object({}) },
    {
      name: "volatility_metrics",
      route: "/api/crypto/options/volatility/metrics",
      params: z.object({
        symbol: underlying.describe("Return only this underlying. Without it, every underlying").optional(),
        start: rfc3339.describe("Return indexes calculated at or after this time (default 24 hours before end)").optional(),
        end: rfc3339.describe("Return indexes calculated at or before this time (default now)").optional(),
      }),
    },
  ],
}
