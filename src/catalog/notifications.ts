import { z } from "zod"
import { resultLimit } from "../validation.js"
import type { ToolCatalog } from "../engine.js"

export const notificationsCatalog: ToolCatalog = {
  id: "uw_alerts",
  summary: `Access UnusualWhales user alerts and configurations.

Available commands:
- alerts: Get triggered alerts for the user
- configurations: Get alert configurations
- filters: Get the filter fields and accepted values available per alert type, plus which types this account may create
- query_grammar: Get the alert query language grammar — targets, syntax, fields, functions, operators, scopes and examples (target optional)

Call 'filters' and 'query_grammar' before constructing an alert configuration: they describe exactly which fields, values and expressions are valid.`,
  commands: [
    {
      name: "alerts",
      route: "/api/alerts",
      params: z.object({
        limit: resultLimit.default(1).optional(),
        ticker_symbols: z.string().describe("Comma-separated tickers. Prefix with '-' to exclude (e.g., 'AAPL,INTC' or '-TSLA,NVDA')").optional(),
        intraday_only: z.boolean().describe("Only show intraday alerts").default(true).optional(),
        config_ids: z.string().describe("Filter by configuration IDs").optional(),
        noti_types: z.string().describe("Filter by notification types").optional(),
        newer_than: z.string().datetime().describe("Filter alerts newer than timestamp (ISO format)").optional(),
        older_than: z.string().datetime().describe("Filter alerts older than timestamp (ISO format)").optional(),
      }),
      queryRenames: { config_ids: "config_ids[]", noti_types: "noti_types[]" },
    },
    { name: "configurations", route: "/api/alerts/configuration", params: z.object({}) },
    { name: "filters", route: "/api/alerts/filters", params: z.object({}) },
    {
      name: "query_grammar",
      route: "/api/alerts/query/grammar",
      params: z.object({
        target: z.enum([
          "flow_alert", "option_trade", "option_contract", "ticker_interval_flow",
          "news", "trading_state", "multi_leg_trade",
        ]).describe("Restrict the grammar to a single alert target").optional(),
      }),
    },
  ],
}

export const alertsManageCatalog: ToolCatalog = {
  id: "uw_alerts_manage",
  write: true,
  hints: { readOnlyHint: false, idempotentHint: false, openWorldHint: true, destructiveHint: false },
  summary: `WRITE TOOL — creates custom alerts for the user that owns the API token. Only call it when the user has asked for an alert.

Available commands:
- create: Create a new alert configuration (name, noti_type and exactly one of config or input required; status optional)

Give the filters in one of two ways, never both:
- config: a structured filter object for the noti_type, e.g. {"symbols": "all", "contains": ["FED"]} for noti_type "news"
- input: a query language expression, e.g. "add @energy where calls and volume > 100" for noti_type "flow_alerts"

Before creating an alert, call uw_alerts 'filters' (valid noti_types, their config fields, and which types this account may create) and 'query_grammar' (the query language). Created alerts are delivered like those made on unusualwhales.com/custom-alerts, and their triggers show up in uw_alerts 'alerts'.
This tool only creates: it cannot update or delete an existing configuration. A failed request is not retried: if one fails, check uw_alerts 'configurations' before sending it again.`,
  commands: [
    {
      name: "create",
      method: "POST",
      route: "/api/alerts/configuration",
      params: z.object({
        name: z.string().min(1).describe("Name of the alert"),
        noti_type: z.string().min(1).describe("Alert type, e.g. flow_alerts, news, chain_oi_change. See uw_alerts 'filters' for the valid types"),
        config: z.record(z.string(), z.unknown()).describe("Structured filter object for the noti_type. Use instead of input").optional(),
        input: z.string().min(1).describe("Query language expression describing the filters. Use instead of config").optional(),
        status: z.enum(["active", "paused"]).describe("Status of the new alert (default active)").optional(),
      }),
    },
  ],
}
