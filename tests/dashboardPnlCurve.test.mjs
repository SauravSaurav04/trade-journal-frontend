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

async function loadModules() {
  process.env.VITE_API_BASE_URL = 'http://localhost:8080'

  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const layout = await server.ssrLoadModule('/src/utils/pnlCurveLayout.ts')
    const pnlCard = await server.ssrLoadModule('/src/components/dashboard/PnlCurveCard.tsx')
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')

    return {
      layout,
      PnlCurveCard: pnlCard.PnlCurveCard,
      orchestrator,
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

const SAMPLE_POINTS = [
  {
    date: '2026-12-02',
    tradeCount: 2,
    dailyNetPnl: '320.0000',
    cumulativeNetPnl: '320.0000',
    equity: '25320.0000',
  },
  {
    date: '2026-12-03',
    tradeCount: 1,
    dailyNetPnl: '-180.5000',
    cumulativeNetPnl: '139.5000',
    equity: '25139.5000',
  },
  {
    date: '2026-12-05',
    tradeCount: 3,
    dailyNetPnl: '610.0000',
    cumulativeNetPnl: '749.5000',
    equity: '25749.5000',
  },
]

function makeCurve(accountId, points = SAMPLE_POINTS, overrides = {}) {
  return {
    accountId,
    currency: 'USD',
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    startingBalance: '25000.0000',
    endingBalance: '25749.5000',
    points,
    ...overrides,
  }
}

function makeTradePnlCurve(accountId, trades = [], currency = 'USD') {
  return {
    accountId,
    currency,
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    trades,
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

function extractPointDates(html) {
  return Array.from(html.matchAll(/data-pnl-point="([^"]+)"/g), (match) => match[1])
}

afterEach(() => {
  restoreEnvironment()
})

describe('P&L curve layout helpers (BigInt precision & zero float math)', () => {
  it('converts decimal strings to exact scaled BigInts and back without float loss', async () => {
    const { layout, close } = await loadModules()
    try {
      const largePositive = '9007199254740993.1234'
      const scaled = layout.decimalToScaledBigInt(largePositive, 4)
      assert.equal(scaled, 90071992547409931234n)
      assert.equal(layout.scaledBigIntToDecimalString(scaled, 4), largePositive)

      const smallNeg = '-0.0025'
      const scaledNeg = layout.decimalToScaledBigInt(smallNeg, 4)
      assert.equal(scaledNeg, -25n)
      assert.equal(layout.scaledBigIntToDecimalString(scaledNeg, 4), smallNeg)

      assert.equal(layout.decimalToScaledBigInt('-0.0000', 4), 0n)
      assert.equal(layout.formatCurrencyBalance('25320.0000', 'USD'), '$25,320.00')
      assert.equal(layout.formatCurrencyBalance('-120.5000', 'EUR'), '-€120.50')

      // Local calendar date formatting does not shift ISO dates
      assert.equal(layout.formatLocalCalendarDate('2026-12-02'), 'Dec 2')
      assert.equal(
        layout.formatLocalCalendarDate('2026-01-01', { includeYear: true }),
        'Jan 1, 2026',
      )
    } finally {
      await close()
    }
  })

  it('plots multiple chronological points without inventing extra points', async () => {
    const { layout, close } = await loadModules()
    try {
      const geometry = layout.buildPnlCurveGeometry(SAMPLE_POINTS, 'USD')
      assert.ok(geometry)
      assert.equal(geometry.isSinglePoint, false)
      assert.equal(geometry.hasArea, true)
      assert.equal(geometry.points.length, 3)
      assert.deepEqual(
        geometry.points.map((p) => p.date),
        ['2026-12-02', '2026-12-03', '2026-12-05'],
      )
      assert.ok(geometry.linePath.startsWith('M '))
      assert.ok(geometry.areaPath.endsWith(' Z'))
      // All points ordered strictly left to right
      assert.ok(geometry.points[0].x < geometry.points[1].x)
      assert.ok(geometry.points[1].x < geometry.points[2].x)
    } finally {
      await close()
    }
  })

  it('handles zero-only points cleanly at the centered zero baseline', async () => {
    const { layout, close } = await loadModules()
    try {
      const geometry = layout.buildPnlCurveGeometry(
        [
          {
            date: '2026-12-02',
            tradeCount: 1,
            dailyNetPnl: '0.0000',
            cumulativeNetPnl: '0.0000',
            equity: '25000.0000',
          },
        ],
        'USD',
      )
      assert.ok(geometry)
      assert.equal(geometry.isSinglePoint, true)
      assert.equal(geometry.yTicks.length, 1)
      assert.equal(geometry.yTicks[0].label, '$0.00')
      assert.equal(geometry.yTicks[0].isZero, true)
      assert.equal(geometry.points[0].y, geometry.zeroY)
    } finally {
      await close()
    }
  })
})

describe('PnlCurveCard component', () => {
  it('renders multiple chronological points with gold line, area fill, and axes', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'success', data: makeCurve(ACCOUNT_USD_ID), error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /data-pnl-status="ready"/)
      assert.match(html, /P&amp;L Curve/)
      assert.match(html, /data-pnl-chart="svg"/)
      assert.match(html, /data-pnl-line="true"/)
      assert.match(html, /data-pnl-area="true"/)
      assert.match(html, /3 trading days/)
      assert.deepEqual(extractPointDates(html), ['2026-12-02', '2026-12-03', '2026-12-05'])
      assert.match(html, /Dec 2/)
      assert.match(html, /Dec 5/)
    } finally {
      await close()
    }
  })

  it('renders a single-point chart clearly without fabricating extra points or line', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const singlePoint = [
        {
          date: '2026-12-10',
          tradeCount: 1,
          dailyNetPnl: '-150.2500',
          cumulativeNetPnl: '-150.2500',
          equity: '24849.7500',
        },
      ]
      const html = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: {
            status: 'success',
            data: makeCurve(ACCOUNT_USD_ID, singlePoint),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )

      assert.match(html, /data-pnl-status="ready"/)
      assert.match(html, /1 trading day/)
      assert.deepEqual(extractPointDates(html), ['2026-12-10'])
      assert.doesNotMatch(html, /data-pnl-line="true"/)
      assert.doesNotMatch(html, /data-pnl-area="true"/)
      assert.match(html, /dash-pnl-chart__single-guide/)
      assert.match(html, /dash-pnl-chart__dot-halo/)
      assert.match(html, /-\$150\.25/)
      assert.match(html, /\$24,849\.75/)
    } finally {
      await close()
    }
  })

  it('renders tooltip values using exact backend daily P&L, cumulative P&L, and equity', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      // Deliberately supply cumulativeNetPnl & equity values that differ from naive frontend sums
      // to prove PnlCurveCard never recalculates financial values on the frontend.
      const authoritativePoints = [
        {
          date: '2026-12-02',
          tradeCount: 2,
          dailyNetPnl: '100.0000',
          cumulativeNetPnl: '999.9999',
          equity: '50999.9999',
        },
        {
          date: '2026-12-04',
          tradeCount: 1,
          dailyNetPnl: '-50.2500',
          cumulativeNetPnl: '777.1234',
          equity: '50777.1234',
        },
      ]

      const html = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: {
            status: 'success',
            data: makeCurve(ACCOUNT_USD_ID, authoritativePoints, { currency: 'EUR' }),
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
          defaultActiveIndex: 1,
        }),
      )

      assert.match(html, /data-pnl-tooltip="true"/)
      assert.match(html, /data-tooltip-date="2026-12-04"/)
      assert.match(html, /Dec 4, 2026/)
      assert.match(html, /1 trade/)
      assert.match(html, /data-tooltip-daily-pnl="true"[^>]*>-€50\.25</)
      assert.match(html, /data-tooltip-cumulative-pnl="true"[^>]*>\+€777\.1234</)
      assert.match(html, /data-tooltip-equity="true"[^>]*>€50,777\.1234</)
      // Must NOT show a naive recomputed sum (100 - 50.25 = 49.75)
      assert.doesNotMatch(html, /49\.75/)
      assert.match(html, /dash-pnl-tooltip__value--negative/)
      assert.match(html, /dash-pnl-tooltip__value--positive/)
    } finally {
      await close()
    }
  })

  it('formats large and multi-currency values accurately in tooltips and axes', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const points = [
        {
          date: '2026-12-01',
          tradeCount: 2,
          dailyNetPnl: '9007199254740993.1234',
          cumulativeNetPnl: '9007199254740993.1234',
          equity: '9007199254740995.1234',
        },
      ]

      const usdHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'success', data: makeCurve(ACCOUNT_USD_ID, points), error: null },
          currency: 'USD',
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )
      assert.match(usdHtml, /\+\$9,007,199,254,740,993\.1234/)
      assert.match(usdHtml, /\$9,007,199,254,740,995\.1234/)

      const jpyPoints = [
        {
          date: '2026-12-01',
          tradeCount: 1,
          dailyNetPnl: '12500.0000',
          cumulativeNetPnl: '12500.0000',
          equity: '1012500.0000',
        },
      ]
      const jpyHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: {
            status: 'success',
            data: makeCurve(ACCOUNT_USD_ID, jpyPoints, { currency: 'JPY' }),
            error: null,
          },
          currency: 'JPY',
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )
      assert.match(jpyHtml, /\+¥12,500/)
      assert.match(jpyHtml, /¥1,012,500/)
    } finally {
      await close()
    }
  })

  it('shows clear empty state when points array is empty without inventing points', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: {
            status: 'success',
            data: makeCurve(ACCOUNT_USD_ID, []),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /data-pnl-status="empty"/)
      assert.match(html, /No P&amp;L activity in this period/)
      assert.doesNotMatch(html, /data-pnl-chart="svg"/)
      assert.doesNotMatch(html, /data-pnl-point=/)
    } finally {
      await close()
    }
  })

  it('renders loading skeleton without stale chart points and guards mismatched accountId', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.match(loadingHtml, /data-pnl-status="loading"/)
      assert.match(loadingHtml, /dash-pnl-card__skeleton/)
      assert.doesNotMatch(loadingHtml, /data-pnl-point=/)

      const staleAccountHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'success', data: makeCurve(ACCOUNT_USD_ID), error: null },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(staleAccountHtml, /aria-busy="true"/)
      assert.match(staleAccountHtml, /data-pnl-status="loading"/)
      assert.doesNotMatch(staleAccountHtml, /2026-12-02/)
    } finally {
      await close()
    }
  })

  it('renders error and custom-date idle states cleanly', async () => {
    const { PnlCurveCard, close } = await loadModules()
    try {
      const errorHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: {
            status: 'error',
            data: null,
            error: 'P&L curve endpoint failed.',
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-pnl-status="error"/)
      assert.match(errorHtml, /P&amp;L curve unavailable/)
      assert.match(errorHtml, /P&amp;L curve endpoint failed\./)
      assert.doesNotMatch(errorHtml, /data-pnl-chart="svg"/)

      const customIdleHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'idle', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: true,
        }),
      )
      assert.match(customIdleHtml, /data-pnl-status="idle"/)
      assert.match(customIdleHtml, /Select custom dates/)
    } finally {
      await close()
    }
  })
})

describe('P&L curve orchestrator integration', () => {
  it('clears stale points when switching accounts and updates with new account currency', async () => {
    const { PnlCurveCard, orchestrator, close } = await loadModules()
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
          getSummary: async (params) => ({
            ok: true,
            data: makeSummary(params.accountId, params.accountId === ACCOUNT_EUR_ID ? 'EUR' : 'USD'),
          }),
          getPnlCurve: async (params) => {
            if (params.accountId === ACCOUNT_USD_ID) {
              return { ok: true, data: makeCurve(ACCOUNT_USD_ID, SAMPLE_POINTS, { currency: 'USD' }) }
            }
            return eurDeferred.promise
          },
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => ({
            ok: true,
            data: makeOutcomes(params.accountId),
          }),
          getRecentTrades: async (accountId) => ({
            ok: true,
            data: makeRecentTrades(accountId),
          }),
        },
      )

      await orch.loadAccounts()
      const usdHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )
      assert.match(usdHtml, /\+\$320\.00/)

      // Switch to EUR account; while pending, stale USD points must not appear
      orch.selectAccount(ACCOUNT_EUR_ID)
      const pendingHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /2026-12-02/)

      eurDeferred.resolve({
        ok: true,
        data: makeCurve(
          ACCOUNT_EUR_ID,
          [
            {
              date: '2026-12-15',
              tradeCount: 1,
              dailyNetPnl: '-210.5000',
              cumulativeNetPnl: '-210.5000',
              equity: '49789.5000',
            },
          ],
          { currency: 'EUR' },
        ),
      })
      await flushAsync()

      const eurHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
          defaultActiveIndex: 0,
        }),
      )
      assert.deepEqual(extractPointDates(eurHtml), ['2026-12-15'])
      assert.match(eurHtml, /-€210\.50/)
      assert.match(eurHtml, /€49,789\.50/)
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('clears stale points when changing date range and handles empty period response', async () => {
    const { PnlCurveCard, orchestrator, close } = await loadModules()
    try {
      const nextRangeDeferred = createDeferred()
      let latestState = orchestrator.createInitialDashboardState()

      const orch = orchestrator.createDashboardOrchestrator(
        (state) => {
          latestState = state
        },
        {
          getTradingAccounts: async () => ({
            ok: true,
            data: { accounts: [ACCOUNT_USD] },
          }),
          getSummary: async (params) => ({ ok: true, data: makeSummary(params.accountId) }),
          getPnlCurve: async (params) => {
            if (params.dateRange === 'ALL_TIME') {
              return { ok: true, data: makeCurve(ACCOUNT_USD_ID, SAMPLE_POINTS) }
            }
            return nextRangeDeferred.promise
          },
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      assert.equal(latestState.pnlCurve.data.points.length, 3)

      orch.setDateRange('LAST_7_DAYS')
      const loadingHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.doesNotMatch(loadingHtml, /2026-12-02/)

      nextRangeDeferred.resolve({
        ok: true,
        data: makeCurve(ACCOUNT_USD_ID, [], {
          period: {
            dateRange: 'LAST_7_DAYS',
            timezone: 'UTC',
            from: '2026-12-23T00:00:00Z',
            to: '2026-12-30T00:00:00Z',
          },
        }),
      })
      await flushAsync()

      const emptyHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(emptyHtml, /data-pnl-status="empty"/)
      assert.match(emptyHtml, /No P&amp;L activity in this period/)
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('recovers cleanly from P&L curve API error via retry', async () => {
    const { PnlCurveCard, orchestrator, close } = await loadModules()
    try {
      let attempt = 0
      let latestState = orchestrator.createInitialDashboardState()

      const orch = orchestrator.createDashboardOrchestrator(
        (state) => {
          latestState = state
        },
        {
          getTradingAccounts: async () => ({
            ok: true,
            data: { accounts: [ACCOUNT_USD] },
          }),
          getSummary: async (params) => ({ ok: true, data: makeSummary(params.accountId) }),
          getPnlCurve: async () => {
            attempt += 1
            if (attempt === 1) {
              return { ok: false, code: 'SERVER_ERROR', message: 'Curve service unavailable.' }
            }
            return { ok: true, data: makeCurve(ACCOUNT_USD_ID, SAMPLE_POINTS) }
          },
          getTradePnlCurve: async () => ({
            ok: true,
            data: makeTradePnlCurve(ACCOUNT_USD_ID),
          }),
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      const errorHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-pnl-status="error"/)
      assert.match(errorHtml, /Curve service unavailable\./)

      await orch.refreshAll()
      const recoveredHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: latestState.pnlCurve,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(recoveredHtml, /data-pnl-status="ready"/)
      assert.deepEqual(extractPointDates(recoveredHtml), [
        '2026-12-02',
        '2026-12-03',
        '2026-12-05',
      ])
      orch.dispose()
    } finally {
      await close()
    }
  })
})
