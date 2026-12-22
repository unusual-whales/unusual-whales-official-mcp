# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - 2026-12-22

### Added

- `uw_crypto` — Solana on-chain commands: `tokens`, `token`, `token_stats`, `token_traders`, `token_candles`, `trades`, `large_trades`, `pools_active`, `pool_stats`, `pool_trades`, `wallets_active`, `wallet_stats`, `wallet_trades`
- `uw_crypto_options` — new tool for Deribit BTC/ETH/SOL options: chain, per-strike history, volume/OI/IV time series, volatility surface, term structure and volatility indexes
- `uw_account_option_volumes` — new tool for option volume split by customer, firm and market maker
- `uw_flex_options` — new tool for FLEX option contracts, per-ticker and per-contract history, and the market-wide overview
- `uw_sec_filings` — new tool for SEC EDGAR filings
- `uw_portfolio` — new tool for the token owner's Trading Journal: accounts, holdings, performance, trades, edge, per-ticker view, catalysts and rank
- `uw_watchlists` — new read-only tool listing the token owner's stock and option watchlists
- Opt-in write tools, hidden unless `UW_ENABLE_WRITE_TOOLS` is set and annotated as non-read-only:
  - `uw_watchlists_manage` — `create_stock_watchlist`, `create_option_watchlist`, `add_tickers`, `remove_tickers`
  - `uw_alerts_manage.create` — create a custom alert from a structured `config` or a query language `input`
- `method: "POST"` on catalog commands: non-path params are sent as a JSON body. POST requests are never retried, and a POST command outside a catalog marked `write` fails at startup
- `uw_politics` — new premium tool for company-linked FEC contributions, candidates, lobbying, people around a company, and congress trades with the politician linked
- `uw_stock` — `volatility_context`, `volatility_option_sentiment`, `volatility_realized_windows`, `volatility_variance_risk_premium_windows`, `volatility_term_structure_distribution`, `interpolated_iv_distribution`, `option_structure` and `unusualness`
- `uw_options.structure_price` — live price and greeks of a custom structure of up to 8 legs
- `uw_market` — `daily_report`, `risk_free_rates` and `option_sentiment_top`
- `uw_institutions.option_holders`, `uw_predictions.ticker`, `uw_screener.stocks_dsl`
- `uw_futures` — `display_factors`, `display_factor` and `display_factor_history`
- Missing optional parameters:
  - `uw_flow.flow_alerts`, `uw_flow.option_trades` and `uw_screener.option_contracts`: underlying-level liquidity filters (`min_`/`max_` `ticker_open_int`, `ticker_avg_7_day_volume`, `ticker_avg_30_day_volume` and the volume/size ratio filters); the two flow commands also take `spread_perc` and `size_ticker_oi_ratio`
  - `uw_flow.option_trades`: `order`, `order_direction`, `query`
  - `uw_flow.multi_leg_trades`: `min_`/`max_` `profit`, `loss`, `capped_pnl`, and `all_opening_legs`
  - `uw_screener.stocks`: `query`, `industry`, `limit`, `offset`, trailing price-change filters and distance-to-SMA/EMA/Bollinger filters
  - `uw_screener.option_contracts`: `is_itm`, `exclude_itm`, `close_greater_avg`
  - `uw_stock.ohlc`: `market_time`; `uw_stock.option_chains`: `limit`, `page`; `uw_stock.option_contracts`: `date`, `min_expiry`, `max_expiry`, `order`, `direction`; `uw_stock.gex_levels`: `source`; `uw_stock.volatility_realized` and `uw_stock.volatility_variance_risk_premium`: `days`
  - `period` on every `fundamental_breakdown` command and `get_fundamental_breakdown`
  - `uw_darkpool.recent` and `uw_darkpool.ticker`: `cancellation_status`
  - `uw_congress.recent_trades` and `uw_congress.late_reports`: `page`
  - `uw_insider.transactions`: `form_types`, `reporter_cik`, `cursor`; `uw_insider.sector_flow`: `order`, `order_direction`
  - `uw_futures.contracts`: `q`; `uw_futures.flow` and `uw_futures.trades`: `min_notional`, `skip_blocks`, `blocks_only` (`flow` also `sweeps_only`)

### Changed

- `npm run check-api` now matches endpoints on method and route, and checks POST body properties as parameters. Previously a GET command could mask a missing POST on the same path
- `docs/endpoints.json` and `docs/endpoints-compact.json` now carry `method` per command and `write` per tool

### Fixed

- `uw_stock.spot_exposures_by_expiry_strike` and `uw_stock.spot_exposures_expiry_strike` treated `expirations` as required; it is optional upstream

## [1.2.0] - 2026-08-19

### Added

- `uw_flow.option_trades` — the full option trades tape, with the same filter set as the live options flow page
- `uw_flow.multi_leg_trades` and `uw_flow.multi_leg_legs` — detected multi-leg strategies (verticals, condors, butterflies, calendars, diagonals) with net price, premium and greeks, plus per-leg breakdown
- `uw_screener.unusual_activity` — option contracts flagged as unusual
- `uw_stock.quote` — latest trade, NBBO and per-session quote change statistics
- `uw_darkpool.price_levels` — darkpool and lit volume concentration by price level
- `uw_alerts.filters` and `uw_alerts.query_grammar` — the filter fields and query grammar needed to construct valid alert configurations
- `uw_futures` — new premium tool covering CME contracts, cross-contract flow, time & sales, OHLCV candles and session stats. Requires the Advanced API tier or the `futures` add-on
- Missing optional parameters: `min_dte`/`max_dte` (`uw_stock.option_contracts`), `greeks` (`uw_stock.option_chains`), `option_symbol` (`uw_stock.option_stance`), `newer_than`/`older_than` (`uw_screener.analysts`), `month` (`get_technical_indicator`)
- `src/catalog/registry.ts` — single source of truth for every catalog, read by both the server and the doc generators
- `npm run docs` and `npm run docs:check` to regenerate and verify the published endpoint schema
- CI now verifies the checked-in schema against the catalog, and checks the catalog against the live OpenAPI spec

### Fixed

- `uw_potus` was registered by the server but absent from `docs/endpoints.json` and `docs/endpoints-compact.json`, because the doc generators kept their own catalog list. Both now read the shared registry, so a tool can no longer be served while missing from the published schema
- `uw_stock.option_contracts` treated `expiry` as required; it is optional upstream, so valid calls were being rejected
- `scripts/check-api-sync.js` read `src/tools/`, a directory removed in the migration to `src/catalog/`, and reported every endpoint as missing. Replaced by `scripts/check-api-sync.mjs`, which also detects requiredness mismatches
- CI `push` trigger ran on `main` while the default branch is `master`, so push builds never ran

### Changed

- `uw_stock.option_contracts` `option_symbol` now takes an array and is sent as `option_symbol[]`, matching the API. Previously a single string, which the API did not accept
- `uw_stock.option_stance` `limit` now maxes at the documented 100 (was 500)
- Generated schema files carry `generated_for_version` instead of a `generated_at` timestamp, so regeneration is reproducible
- `tsx` is now a devDependency rather than resolved at runtime via `npx`

## [1.0.0] - 2026-03-02

### Added

- 17 tools covering options flow, dark pool, congress, insider, institutions, market, earnings, ETFs, screeners, shorts, seasonality, news, alerts, politicians, crypto, and more
- 30+ built-in analysis prompts (daily-summary, ticker-analysis, pre-earnings, greek-exposure, etc.)
- Zod schema validation on all tool inputs with discriminated unions
- Rate limiting with sliding window (120 req/min default)
- Circuit breaker pattern for API resilience
- Exponential backoff retries for transient failures
- API sync checker to validate tools against OpenAPI spec
- MCP resources for API documentation
- Remote (HTTP) and local (npx) installation options
