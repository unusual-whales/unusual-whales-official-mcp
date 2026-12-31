import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Mock the gateway before any catalog imports
vi.mock("../../src/gateway.js", () => ({
  request: vi.fn().mockResolvedValue({ payload: { mocked: true } }),
  sanitizeSegment: vi.fn((value: unknown) => {
    if (value === undefined || value === null) throw new Error("Path segment is required")
    const s = String(value)
    if (s.includes("/") || s.includes("\\") || s.includes("..")) throw new Error("Invalid path segment")
    return encodeURIComponent(s)
  }),
  log: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  faultJson: vi.fn((msg: string) => JSON.stringify({ error: msg })),
  breakerSnapshot: vi.fn(() => ({ phase: "closed", faults: 0 })),
}))

import { allTools } from "../../src/catalog/index.js"
import { request } from "../../src/gateway.js"

const mockRequest = request as ReturnType<typeof vi.fn>

describe("Tool Registry", () => {
  it("exports a non-empty array of compiled tools", () => {
    expect(Array.isArray(allTools)).toBe(true)
    expect(allTools.length).toBeGreaterThan(0)
  })

  it("all tools have required properties", () => {
    for (const tool of allTools) {
      expect(tool.name).toBeDefined()
      expect(typeof tool.name).toBe("string")
      expect(tool.name.length).toBeGreaterThan(0)

      expect(tool.description).toBeDefined()
      expect(typeof tool.description).toBe("string")
      expect(tool.description.length).toBeGreaterThan(0)

      expect(tool.inputSchema).toBeDefined()
      expect(typeof tool.handler).toBe("function")
    }
  })

  it("all tools have unique names", () => {
    const names = allTools.map((t) => t.name)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe("Tool Names", () => {
  const expectedTools = [
    "uw_stock",
    "uw_options",
    "uw_market",
    "uw_flow",
    "uw_darkpool",
    "uw_congress",
    "uw_insider",
    "uw_institutions",
    "uw_earnings",
    "uw_etf",
    "uw_screener",
    "uw_shorts",
    "uw_seasonality",
    "uw_news",
    "uw_alerts",
    "uw_fundamentals",
    "uw_technicals",
    "get_fundamental_breakdown",
    "get_stock_financials",
    "get_income_statements",
    "get_balance_sheets",
    "get_cash_flows",
    "get_earnings_history",
    "get_technical_indicator",
  ]

  it("contains all expected tools", () => {
    const toolNames = allTools.map((t) => t.name)
    for (const expected of expectedTools) {
      expect(toolNames).toContain(expected)
    }
  })
})

describe("Tool Annotations", () => {
  it("all tools have readOnlyHint annotation", () => {
    for (const tool of allTools) {
      expect(tool.annotations?.readOnlyHint).toBe(true)
    }
  })

  it("all tools have idempotentHint annotation", () => {
    for (const tool of allTools) {
      expect(tool.annotations?.idempotentHint).toBe(true)
    }
  })
})

describe("Handler Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequest.mockResolvedValue({ payload: { test: "response" } })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("catalog tool handlers return structured responses", async () => {
    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    const result = await stockTool.handler({ command: "ticker_exchanges" })

    expect(typeof result).toBe("object")
    expect(result).toHaveProperty("text")
    expect(typeof (result as any).text).toBe("string")
    expect(() => JSON.parse((result as any).text)).not.toThrow()
  })

  it("catalog tool handlers return error for invalid command", async () => {
    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    const result = await stockTool.handler({ command: "invalid_command_xyz" })

    expect(typeof result).toBe("object")
    expect(result).toHaveProperty("text")
    const parsed = JSON.parse((result as any).text)
    expect(parsed.error).toBeDefined()
  })

  it("catalog tool handlers make API calls via request()", async () => {
    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    await stockTool.handler({ command: "info", ticker: "AAPL" })

    expect(mockRequest).toHaveBeenCalled()
  })

  it("standalone tool handlers work correctly", async () => {
    const fundamentalTool = allTools.find((t) => t.name === "get_fundamental_breakdown")!
    const result = await fundamentalTool.handler({ ticker: "AAPL" })

    expect(typeof result).toBe("object")
    expect(result).toHaveProperty("text")
    expect(mockRequest).toHaveBeenCalled()
  })

  it("multiple handlers can be called sequentially", async () => {
    const stock = allTools.find((t) => t.name === "uw_stock")!
    const flow = allTools.find((t) => t.name === "uw_flow")!
    const market = allTools.find((t) => t.name === "uw_market")!

    await stock.handler({ command: "ticker_exchanges" })
    await flow.handler({ command: "flow_alerts" })
    await market.handler({ command: "market_tide" })

    expect(mockRequest).toHaveBeenCalledTimes(3)
  })
})

describe("Request/Response Cycle", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("successful API response flows through correctly", async () => {
    const mockData = { ticker: "AAPL", price: 175.50, volume: 1000000 }
    mockRequest.mockResolvedValue({ payload: mockData })

    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    const result = await stockTool.handler({ command: "info", ticker: "AAPL" })
    expect(result).toHaveProperty("text")
    expect(result).toHaveProperty("structuredContent")
    const parsed = JSON.parse((result as any).text)

    expect(parsed).toEqual(mockData)
    expect((result as any).structuredContent).toEqual(mockData)
  })

  it("API fault flows through correctly", async () => {
    mockRequest.mockResolvedValue({ fault: "API rate limit exceeded" })

    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    const result = await stockTool.handler({ command: "info", ticker: "AAPL" })
    expect(result).toHaveProperty("text")
    const parsed = JSON.parse((result as any).text)

    expect(parsed.error).toBe("API rate limit exceeded")
  })

  it("validation errors are returned before API call", async () => {
    const stockTool = allTools.find((t) => t.name === "uw_stock")!
    const result = await stockTool.handler({ command: "ohlc", ticker: "AAPL" }) // missing candle_size

    expect(result).toHaveProperty("text")
    const parsed = JSON.parse((result as any).text)
    expect(parsed.error).toBeDefined()
    expect(mockRequest).not.toHaveBeenCalled()
  })
})

describe("Tool Input Schema", () => {
  it("catalog tools use command discriminator", () => {
    for (const tool of allTools) {
      if (tool.name.startsWith("get_")) continue

      const schema = tool.inputSchema
      // Discriminated unions produce oneOf or anyOf in JSON Schema
      if (schema.oneOf) {
        for (const variant of schema.oneOf as any[]) {
          expect(variant.properties?.command).toBeDefined()
        }
      } else if (schema.anyOf) {
        for (const variant of schema.anyOf as any[]) {
          expect(variant.properties?.command).toBeDefined()
        }
      }
    }
  })

  it("standalone tools have a flat params schema", () => {
    for (const tool of allTools) {
      if (!tool.name.startsWith("get_")) continue
      expect(tool.inputSchema.properties).toBeDefined()
      expect(tool.inputSchema.properties.ticker || tool.inputSchema.properties.indicator).toBeDefined()
    }
  })
})

describe("Write tools", () => {
  const WRITE_TOOLS = ["uw_watchlists_manage", "uw_alerts_manage"]
  const original = process.env.UW_ENABLE_WRITE_TOOLS

  afterEach(() => {
    if (original === undefined) delete process.env.UW_ENABLE_WRITE_TOOLS
    else process.env.UW_ENABLE_WRITE_TOOLS = original
    vi.resetModules()
  })

  it("are hidden by default", () => {
    const names = allTools.map((t) => t.name)
    for (const name of WRITE_TOOLS) expect(names).not.toContain(name)
    expect(allTools.some((t) => t.write)).toBe(false)
  })

  it("are registered, and not read-only, when UW_ENABLE_WRITE_TOOLS is set", async () => {
    process.env.UW_ENABLE_WRITE_TOOLS = "1"
    vi.resetModules()
    const { allTools: enabled } = await import("../../src/catalog/index.js")

    for (const name of WRITE_TOOLS) {
      const tool = enabled.find((t) => t.name === name)
      expect(tool).toBeDefined()
      expect(tool?.annotations?.readOnlyHint).toBe(false)
    }
    // Enabling writes never changes the annotations of the read tools.
    for (const tool of enabled.filter((t) => !t.write)) {
      expect(tool.annotations?.readOnlyHint).toBe(true)
    }
  })

  it("post the validated params as a JSON body", async () => {
    process.env.UW_ENABLE_WRITE_TOOLS = "1"
    vi.resetModules()
    const { allTools: enabled } = await import("../../src/catalog/index.js")
    const { request: req } = await import("../../src/gateway.js")
    const mock = req as ReturnType<typeof vi.fn>
    mock.mockClear()

    const tool = enabled.find((t) => t.name === "uw_watchlists_manage")
    await tool?.handler({ command: "add_tickers", id: "3f2b8c1e-6a4d-4e7b-9c1a-2d5e8f0a7b3c", tickers: ["NVDA", "AMD"] })

    expect(mock).toHaveBeenCalledWith(
      "/api/watchlists/stocks/3f2b8c1e-6a4d-4e7b-9c1a-2d5e8f0a7b3c/add-tickers",
      undefined,
      { method: "POST", body: { tickers: ["NVDA", "AMD"] } },
    )
  })
})

import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"

describe("Issue #20: McpServer tools/list registration & command transmission", () => {
  it("preserves command and parameters through McpServer.registerTool for single- and multi-command catalogs", async () => {
    const mcp = new McpServer({ name: "uw-test", version: "1.0.0" })
    for (const tool of allTools) {
      mcp.registerTool(
        tool.name,
        { description: tool.description, inputSchema: tool.zodInputSchema },
        async (args: Record<string, unknown>) => {
          const out = await tool.handler(args)
          const text = typeof out === "string" ? out : out.text
          return { content: [{ type: "text" as const, text }] }
        },
      )
    }

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const client = new Client({ name: "test-client", version: "1.0.0" })
    await Promise.all([mcp.connect(serverTransport), client.connect(clientTransport)])

    const listed = await client.listTools()
    expect(listed.tools.length).toBe(allTools.length)
    for (const t of listed.tools) {
      expect(t.inputSchema.type).toBe("object")
      expect(Object.keys(t.inputSchema.properties ?? {}).length).toBeGreaterThan(0)
    }

    mockRequest.mockResolvedValueOnce({ payload: [{ title: "Headline 1" }] })
    const newsRes = await client.callTool({ name: "uw_news", arguments: { command: "headlines" } })
    const newsText = ((newsRes.content as Array<{ text: string }>)[0]?.text) ?? ""
    expect(newsText).not.toContain("Invalid discriminator")
    expect(newsText).toContain("Headline 1")

    await client.close()
    await mcp.close()
  })
})
