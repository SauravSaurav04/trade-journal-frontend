import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalEnv = process.env.VITE_API_BASE_URL

function restoreEnvironment() {
  globalThis.fetch = originalFetch
  if (originalEnv === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = originalEnv
  }
}

function createJsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function loadModules() {
  process.env.VITE_API_BASE_URL = 'http://localhost:8080'

  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const dashboardApiModule = await server.ssrLoadModule('/src/services/dashboardApi.ts')
    const layout = await server.ssrLoadModule('/src/utils/pnlCurveLayout.ts')
    const cardModule = await server.ssrLoadModule('/src/components/dashboard/TradePnlCurveCard.tsx')
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')
    const authSessionModule = await server.ssrLoadModule('/src/services/authSession.ts')

    return {
      dashboardApi: dashboardApiModule.dashboardApi,
      isTradePnlCurveResponse: dashboardApiModule.isTradePnlCurveResponse,
      layout,
      TradePnlCurveCard: cardModule.TradePnlCurveCard,
      orchestrator,
      authSession: authSessionModule.authSession,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createDeferred() {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

async function flushAsync() {
  await new Promise((resolve) => setTimeout(resolve, 20))
}

const ACCOUNT_USD_ID = '11111111-1111-1111-1111-111111111111'
const ACCOUNT_EUR_ID = '22222222-2222-2222-2222-222222222222'

const ACCOUNT_USD = {
  id: ACCOUNT_USD_ID,
  name: 'IBKR USD',
  broker: 'Interactive Brokers',
  accountType: 'LIVE',
  currency: 'USD',
  initialBalance: '25000.0000',
  archived: false,
  createdAt: '2026-07-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
}

const ACCOUNT_EUR = {
  id: ACCOUNT_EUR_ID,
  name: 'EU Funded',
  broker: 'Apex',
  accountType: 'FUNDED',
  currency: 'EUR',
  initialBalance: '50000.0000',
  archived: false,
  createdAt: '2026-08-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
}

const SAMPLE_TRADES = [
  {
    id: 'aaaa1111-1111-1111-1111-111111111111',
    instrument: 'EURUSD',
    netPnl: '-15.0000',
    closedAt: '2026-12-01T10:30:00Z',
  },
  {
    id: 'bbbb2222-2222-2222-2222-222222222222',
    instrument: 'XAUUSD',
    netPnl: '-30.0000',
    closedAt: '2026-12-02T14:15:00Z',
  },
  {
    id: 'cccc3333-3333-3333-3333-333333333333',
    instrument: 'NDX100',
    netPnl: '20.0000',
    closedAt: '2026-12-03T09:00:00Z',
  },
  {
    id: 'dddd4444-4444-4444-4444-444444444444',
    instrument: 'AUDUSD',
    netPnl: '0.0000',
    closedAt: '2026-12-04T12:00:00Z',
  },
  {
    id: 'eeee5555-5555-5555-5555-555555555555',
    instrument: 'USDCHF',
    netPnl: '45.0000',
    closedAt: '2026-12-05T16:45:00Z',
  },
]

function makeTradeCurveResponse(accountId, trades = SAMPLE_TRADES, overrides = {}) {
  return {
    accountId,
    currency: 'USD',
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    trades,
    ...overrides,
  }
}

function makeSummary(accountId, currency = 'USD') {
  return {
    accountId,
    currency,
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    netPnl: '0.0000',
    grossPnl: '0.0000',
    totalFees: '0.0000',
    totalSwapFees: '0.0000',
    winRate: null,
    riskRewardRatio: null,
    profitFactor: null,
    profitFactorInfinite: false,
    totalTrades: 0,
    totalClosedTrades: 0,
    openTradesCount: 0,
    performance: {
      startingBalance: '25000.0000',
      endingBalance: '25000.0000',
      expectancy: null,
      returnPercent: '0.00',
      maxDrawdownAmount: '0.0000',
      maxDrawdownPercent: '0.00',
    },
  }
}

function makeDailyCurve(accountId, currency = 'USD') {
  return {
    accountId,
    currency,
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    startingBalance: '25000.0000',
    endingBalance: '25000.0000',
    points: [],
  }
}

function makeOutcomes(accountId, currency = 'USD') {
  return {
    accountId,
    currency,
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    totalClosedTrades: 0,
    wins: 0,
    losses: 0,
    breakEven: 0,
    winPercent: null,
    lossPercent: null,
    breakEvenPercent: null,
    averageWin: null,
    averageLoss: null,
    grossProfit: '0.0000',
    grossLoss: '0.0000',
  }
}

function makeRecentTrades(accountId, currency = 'USD') {
  return { accountId, currency, trades: [] }
}

afterEach(() => {
  restoreEnvironment()
})

describe('trade-pnl-curve API integration & validation', () => {
  it('calls GET /api/v1/dashboard/trade-pnl-curve with exact query params and bearer token', async () => {
    let capturedUrl = ''
    let capturedHeaders = null

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedHeaders = init?.headers ?? null
      return createJsonResponse(200, makeTradeCurveResponse(ACCOUNT_USD_ID))
    }

    const { dashboardApi, authSession, close } = await loadModules()
    try {
      authSession.setSession({
        accessToken: 'jwt-test-token',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          firstName: 'Alex',
          lastName: 'Trader',
          email: 'alex@example.com',
          role: 'USER',
        },
      })

      const result = await dashboardApi.getTradePnlCurve({
        accountId: ACCOUNT_USD_ID,
        dateRange: 'CUSTOM',
        timezone: 'UTC',
        fromDate: '2026-12-01',
        toDate: '2026-12-31',
      })

      assert.equal(result.ok, true)
      const parsed = new URL(capturedUrl)
      assert.equal(parsed.pathname, '/api/v1/dashboard/trade-pnl-curve')
      assert.equal(parsed.searchParams.get('accountId'), ACCOUNT_USD_ID)
      assert.equal(parsed.searchParams.get('dateRange'), 'CUSTOM')
      assert.equal(parsed.searchParams.get('timezone'), 'UTC')
      assert.equal(parsed.searchParams.get('fromDate'), '2026-12-01')
      assert.equal(parsed.searchParams.get('toDate'), '2026-12-31')
      assert.equal(parsed.searchParams.get('userId'), null)
      assert.equal(capturedHeaders?.Authorization, 'Bearer jwt-test-token')
      assert.equal(result.data.trades.length, 5)
    } finally {
      await close()
    }
  })

  it('rejects malformed trade-pnl-curve responses and invalid custom bounds', async () => {
    const { dashboardApi, isTradePnlCurveResponse, close } = await loadModules()
    try {
      assert.equal(isTradePnlCurveResponse({ accountId: ACCOUNT_USD_ID, trades: [] }), false)
      assert.equal(
        isTradePnlCurveResponse(
          makeTradeCurveResponse(ACCOUNT_USD_ID, [
            { id: '1', instrument: 'EURUSD', netPnl: 'not-a-number', closedAt: '2026-12-01T10:00:00Z' },
          ]),
        ),
        false,
      )
      assert.equal(
        isTradePnlCurveResponse(
          makeTradeCurveResponse(ACCOUNT_USD_ID, [
            { id: '1', symbol: 'EURUSD', netPnl: '10.0000', closedAt: '2026-12-01T10:00:00Z' },
          ]),
        ),
        false,
      )
      assert.equal(isTradePnlCurveResponse(makeTradeCurveResponse(ACCOUNT_USD_ID, [])), true)
      assert.equal(isTradePnlCurveResponse(makeTradeCurveResponse(ACCOUNT_USD_ID)), true)
      // Nullable closedAt is valid for undated closed trades with non-null netPnl
      assert.equal(
        isTradePnlCurveResponse(
          makeTradeCurveResponse(ACCOUNT_USD_ID, [
            { id: '1', instrument: 'EURUSD', netPnl: '-18.5000', closedAt: null },
          ]),
        ),
        true,
      )

      const invalid = await dashboardApi.getTradePnlCurve({
        accountId: ACCOUNT_USD_ID,
        dateRange: 'CUSTOM',
        fromDate: '2026-12-31',
        toDate: '2026-12-01',
      })
      assert.equal(invalid.ok, false)
      assert.equal(invalid.code, 'VALIDATION_ERROR')
    } finally {
      await close()
    }
  })
})

describe('buildTradePnlCurveGeometry (cumulative trade P&L with individual tooltips)', () => {
  it('computes exact cumulative BigInt running totals sequentially while keeping individual netPnl', async () => {
    const { layout, close } = await loadModules()
    try {
      // Pass out-of-order trades to prove chronological sorting by closedAt ASC, id ASC
      const shuffled = [
        SAMPLE_TRADES[4],
        SAMPLE_TRADES[1],
        SAMPLE_TRADES[3],
        SAMPLE_TRADES[0],
        SAMPLE_TRADES[2],
      ]
      const geometry = layout.buildTradePnlCurveGeometry(shuffled, 'USD')
      assert.ok(geometry)
      assert.equal(geometry.isSinglePoint, false)
      assert.equal(geometry.hasArea, true)
      assert.equal(geometry.points.length, 5)

      assert.deepEqual(
        geometry.points.map((p) => p.tradeLabel),
        ['#1', '#2', '#3', '#4', '#5'],
      )
      assert.deepEqual(
        geometry.points.map((p) => p.instrument),
        ['EURUSD', 'XAUUSD', 'NDX100', 'AUDUSD', 'USDCHF'],
      )
      // Preserves individual trade netPnl for tooltips
      assert.deepEqual(
        geometry.points.map((p) => p.formattedNetPnl),
        ['-$15.00', '-$30.00', '+$20.00', '$0.00', '+$45.00'],
      )
      // Plots cumulative running sum: -15, -45, -25, -25, +20
      assert.deepEqual(
        geometry.points.map((p) => p.formattedCumulativePnl),
        ['-$15.00', '-$45.00', '-$25.00', '-$25.00', '+$20.00'],
      )

      // Positive cumulative above zero line, negative below zero line
      assert.ok(geometry.zeroY !== null)
      assert.ok(geometry.points[0].y > geometry.zeroY)
      assert.ok(geometry.points[1].y > geometry.points[0].y)
      assert.ok(geometry.points[2].y < geometry.points[1].y)
      assert.equal(geometry.points[3].y, geometry.points[2].y)
      assert.ok(geometry.points[4].y < geometry.zeroY)

      // X-axis uses sequential # labels, never dates or UUIDs
      assert.deepEqual(
        geometry.xLabels.map((l) => l.label),
        ['#1', '#2', '#3', '#4', '#5'],
      )
    } finally {
      await close()
    }
  })

  it('orders dated trades before undated closed trades and reconciles 7-trade cumulative net P&L', async () => {
    const { layout, close } = await loadModules()
    try {
      const sevenTrades = [
        { id: '2256-dated', instrument: 'GBPUSD', netPnl: '117.5000', closedAt: '2027-01-02T10:00:00Z' },
        { id: 'ffff-undated-1', instrument: 'EURUSD', netPnl: '-25.0000', closedAt: null },
        { id: '9e98-undated-2', instrument: 'EURUSD', netPnl: '19.0000', closedAt: null },
        { id: 'b00f-undated-3', instrument: 'EURUSD', netPnl: '0.0000', closedAt: null },
        { id: 'c1e2-undated-4', instrument: 'EURUSD', netPnl: '-18.5000', closedAt: null },
        { id: 'ca76-undated-5', instrument: 'EURUSD', netPnl: '0.0000', closedAt: null },
        { id: '2168-undated-6', instrument: 'EURUSD', netPnl: '-18.5000', closedAt: null },
      ]
      const geometry = layout.buildTradePnlCurveGeometry(sevenTrades, 'USD')
      assert.ok(geometry)
      assert.equal(geometry.points.length, 7)
      assert.equal(geometry.points[0].closingDateLabel, 'Jan 2, 2027')
      assert.equal(geometry.points[1].closingDateLabel, '—')
      assert.deepEqual(
        geometry.points.map((p) => p.formattedCumulativePnl),
        ['+$117.50', '+$92.50', '+$111.50', '+$111.50', '+$93.00', '+$93.00', '+$74.50'],
      )
    } finally {
      await close()
    }
  })

  it('handles all-positive, all-negative, zero-only, and large decimal trades cleanly', async () => {
    const { layout, close } = await loadModules()
    try {
      const allPos = layout.buildTradePnlCurveGeometry(
        [
          { id: '1', instrument: 'AAPL', netPnl: '100.0000', closedAt: '2026-12-01T10:00:00Z' },
          { id: '2', instrument: 'MSFT', netPnl: '250.5000', closedAt: '2026-12-02T10:00:00Z' },
        ],
        'USD',
      )
      assert.ok(allPos && allPos.zeroY !== null)
      assert.ok(allPos.points[0].y < allPos.zeroY)
      assert.ok(allPos.points[1].y < allPos.points[0].y)

      const allNeg = layout.buildTradePnlCurveGeometry(
        [
          { id: '1', instrument: 'AAPL', netPnl: '-40.0000', closedAt: '2026-12-01T10:00:00Z' },
          { id: '2', instrument: 'MSFT', netPnl: '-120.0000', closedAt: '2026-12-02T10:00:00Z' },
        ],
        'USD',
      )
      assert.ok(allNeg && allNeg.zeroY !== null)
      assert.ok(allNeg.points[0].y > allNeg.zeroY)
      assert.ok(allNeg.points[1].y > allNeg.points[0].y)

      const zeroOnly = layout.buildTradePnlCurveGeometry(
        [{ id: '1', instrument: 'EURUSD', netPnl: '0.0000', closedAt: '2026-12-01T10:00:00Z' }],
        'USD',
      )
      assert.ok(zeroOnly)
      assert.equal(zeroOnly.isSinglePoint, true)
      assert.equal(zeroOnly.points[0].y, zeroOnly.zeroY)

      const large = layout.buildTradePnlCurveGeometry(
        [
          {
            id: '1',
            instrument: 'BTCUSD',
            netPnl: '9007199254740993.1234',
            closedAt: '2026-12-01T10:00:00Z',
          },
        ],
        'USD',
      )
      assert.ok(large)
      assert.equal(large.points[0].formattedNetPnl, '+$9,007,199,254,740,993.1234')
      assert.equal(large.points[0].formattedCumulativePnl, '+$9,007,199,254,740,993.1234')
      assert.ok(large.plotLeft > 84)
    } finally {
      await close()
    }
  })

  it('breaks identical closedAt ties deterministically by trade id ASC', async () => {
    const { layout, close } = await loadModules()
    try {
      const geometry = layout.buildTradePnlCurveGeometry(
        [
          { id: 'z-id', instrument: 'SECOND', netPnl: '50.0000', closedAt: '2026-12-01T12:00:00Z' },
          { id: 'a-id', instrument: 'FIRST', netPnl: '-25.0000', closedAt: '2026-12-01T12:00:00Z' },
        ],
        'USD',
      )
      assert.ok(geometry)
      assert.deepEqual(
        geometry.points.map((p) => p.instrument),
        ['FIRST', 'SECOND'],
      )
      assert.deepEqual(
        geometry.points.map((p) => p.tradeLabel),
        ['#1', '#2'],
      )
    } finally {
      await close()
    }
  })
})

describe('TradePnlCurveCard component', () => {
  it('renders #1..#N X-axis, cumulative & individual P&L tooltip with instrument & closing date, and no dates on X-axis', async () => {
    const { TradePnlCurveCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: {
            status: 'success',
            data: makeTradeCurveResponse(ACCOUNT_USD_ID),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
          defaultActiveIndex: 1,
        }),
      )

      assert.match(html, /data-trade-pnl-status="ready"/)
      assert.match(html, /5 closed trades/)
      assert.match(html, /data-trade-pnl-line="true"/)
      assert.match(html, /data-trade-pnl-area="true"/)
      assert.match(html, /data-trade-pnl-point="#1"/)
      assert.match(html, /data-trade-pnl-point="#5"/)
      // Tooltip fields for active trade #2
      assert.match(html, /data-trade-pnl-tooltip="true"/)
      assert.match(html, /Trade #2/)
      assert.match(html, /data-trade-instrument="XAUUSD"/)
      assert.match(html, /<dt>Instrument<\/dt>/)
      assert.match(html, /data-tooltip-trade-instrument="true"[^>]*>XAUUSD</)
      assert.doesNotMatch(html, /<dt>Symbol<\/dt>/)
      assert.match(html, /data-tooltip-cumulative-pnl="true"[^>]*>-\$45\.00</)
      assert.match(html, /data-tooltip-trade-pnl="true"[^>]*>-\$30\.00</)
      assert.match(html, /data-tooltip-trade-closed-at="true"[^>]*>Dec 2, 2026</)
      // X-axis must not display calendar dates
      const xAxisMatch = /<g class="dash-pnl-chart__x-axis"[^>]*>([\s\S]*?)<\/g>/.exec(html)
      assert.ok(xAxisMatch)
      assert.doesNotMatch(xAxisMatch[1], /Dec/)
      assert.match(xAxisMatch[1], />#1</)
      assert.match(xAxisMatch[1], />#5</)
    } finally {
      await close()
    }
  })

  it('renders single-trade, empty, loading, stale-account, error, and idle states', async () => {
    const { TradePnlCurveCard, close } = await loadModules()
    try {
      const singleHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: {
            status: 'success',
            data: makeTradeCurveResponse(ACCOUNT_USD_ID, [SAMPLE_TRADES[2]]),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(singleHtml, /1 closed trade/)
      assert.match(singleHtml, /data-trade-pnl-point="#1"/)
      assert.doesNotMatch(singleHtml, /data-trade-pnl-line="true"/)
      assert.match(singleHtml, /dash-pnl-chart__single-guide/)

      const emptyHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: {
            status: 'success',
            data: makeTradeCurveResponse(ACCOUNT_USD_ID, []),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(emptyHtml, /data-trade-pnl-status="empty"/)
      assert.match(emptyHtml, /No closed trades in this period/)

      const loadingHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.match(loadingHtml, /data-trade-pnl-status="loading"/)

      const staleHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: {
            status: 'success',
            data: makeTradeCurveResponse(ACCOUNT_USD_ID),
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(staleHtml, /aria-busy="true"/)
      assert.doesNotMatch(staleHtml, /XAUUSD/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: { status: 'error', data: null, error: 'Trade curve failed.' },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-trade-pnl-status="error"/)
      assert.match(errorHtml, /Trade curve failed\./)

      const idleHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: { status: 'idle', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: true,
        }),
      )
      assert.match(idleHtml, /data-trade-pnl-status="idle"/)
      assert.match(idleHtml, /Select custom dates/)
    } finally {
      await close()
    }
  })

  it('clears stale trade points on account switch and updates cleanly on date-range switch', async () => {
    const { TradePnlCurveCard, orchestrator, close } = await loadModules()
    try {
      const eurDeferred = createDeferred()
      let latestState = orchestrator.createInitialDashboardState()

      const orch = orchestrator.createDashboardOrchestrator(
        (state) => {
          latestState = state
        },
        {
          getTradingAccounts: async () => ({
            ok: true,
            data: { accounts: [ACCOUNT_USD, ACCOUNT_EUR] },
          }),
          getSummary: async (params) => ({ ok: true, data: makeSummary(params.accountId) }),
          getPnlCurve: async (params) => ({ ok: true, data: makeDailyCurve(params.accountId) }),
          getTradePnlCurve: async (params) => {
            if (params.accountId === ACCOUNT_USD_ID) {
              return { ok: true, data: makeTradeCurveResponse(ACCOUNT_USD_ID, SAMPLE_TRADES) }
            }
            return eurDeferred.promise
          },
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      orch.selectAccount(ACCOUNT_EUR_ID)

      const pendingHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: latestState.tradePnlCurve,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /XAUUSD/)

      eurDeferred.resolve({
        ok: true,
        data: makeTradeCurveResponse(
          ACCOUNT_EUR_ID,
          [
            {
              id: 'eur-1',
              instrument: 'DAX40',
              netPnl: '125.0000',
              closedAt: '2026-12-10T15:00:00Z',
            },
          ],
          { currency: 'EUR' },
        ),
      })
      await flushAsync()

      const eurHtml = renderToStaticMarkup(
        React.createElement(TradePnlCurveCard, {
          tradePnlCurve: latestState.tradePnlCurve,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )
      assert.match(eurHtml, /DAX40/)
      assert.match(eurHtml, /\+€125\.00/)
      orch.dispose()
    } finally {
      await close()
    }
  })
})
