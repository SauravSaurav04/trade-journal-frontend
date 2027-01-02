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
    const perfModule = await server.ssrLoadModule(
      '/src/components/dashboard/PerformanceSummaryCard.tsx',
    )
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')

    return {
      PerformanceSummaryCard: perfModule.PerformanceSummaryCard,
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

function makeSummary(accountId, overrides = {}) {
  const { performance: perfOverrides, ...rest } = overrides
  return {
    accountId,
    currency: 'USD',
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    netPnl: '1245.5000',
    grossPnl: '1310.0000',
    totalFees: '64.5000',
    totalSwapFees: '12.3400',
    winRate: '58.33',
    riskRewardRatio: '1.30',
    profitFactor: '2.27',
    profitFactorInfinite: false,
    totalTrades: 14,
    totalClosedTrades: 12,
    openTradesCount: 2,
    performance: {
      startingBalance: '25000.0000',
      endingBalance: '26245.5000',
      expectancy: '103.7917',
      returnPercent: '4.98',
      maxDrawdownAmount: '420.0000',
      maxDrawdownPercent: '1.63',
      ...perfOverrides,
    },
    ...rest,
  }
}

function makeCurve(accountId, currency = 'USD') {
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
    endingBalance: '26245.5000',
    points: [],
  }
}

function makeTradePnlCurve(accountId, currency = 'USD') {
  return {
    accountId,
    currency,
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    trades: [],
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

function extractValue(html, id) {
  const match = new RegExp(`data-perf-value="${id}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

function extractTag(html, id) {
  const match = new RegExp(`<dd[^>]*data-perf-value="${id}"[^>]*>`).exec(html)
  return match ? match[0] : null
}

afterEach(() => {
  restoreEnvironment()
})

describe('PerformanceSummaryCard component', () => {
  it('displays every supported DashboardSummaryResponse performance field accurately', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: { status: 'success', data: makeSummary(ACCOUNT_USD_ID), error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /data-perf-status="ready"/)
      assert.equal(extractValue(html, 'starting-balance'), '$25,000.00')
      assert.equal(extractValue(html, 'ending-balance'), '$26,245.50')
      assert.equal(extractValue(html, 'return-percent'), '+4.98%')
      assert.equal(extractValue(html, 'expectancy'), '+$103.7917')
      assert.equal(extractValue(html, 'max-drawdown-amount'), '$420.00')
      assert.equal(extractValue(html, 'max-drawdown-percent'), '1.63%')
      assert.equal(extractValue(html, 'gross-pnl'), '+$1,310.00')
      assert.equal(extractValue(html, 'total-fees'), '$64.50')
      assert.doesNotMatch(html, /Swap/i)
      assert.doesNotMatch(html, /12\.34/)

      // Fields from TradeOutcomesResponse must not be fabricated or aliased here
      assert.doesNotMatch(html, /Gross Profit/)
      assert.doesNotMatch(html, /Gross Loss/)
      assert.doesNotMatch(html, /Average Win/)
      assert.doesNotMatch(html, /Average Loss/)
    } finally {
      await close()
    }
  })

  it('preserves positive, negative, zero, and backend drawdown sign conventions', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      const negativeHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_EUR_ID, {
              currency: 'EUR',
              grossPnl: '-450.2500',
              totalFees: '19.7500',
              performance: {
                startingBalance: '50000.0000',
                endingBalance: '49530.0000',
                expectancy: '-39.1667',
                returnPercent: '-0.94',
                maxDrawdownAmount: '-820.5000',
                maxDrawdownPercent: '-1.64',
              },
            }),
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractValue(negativeHtml, 'starting-balance'), '€50,000.00')
      assert.equal(extractValue(negativeHtml, 'ending-balance'), '€49,530.00')
      assert.equal(extractValue(negativeHtml, 'return-percent'), '-0.94%')
      assert.match(extractTag(negativeHtml, 'return-percent'), /dash-perf-row__value--negative/)
      assert.equal(extractValue(negativeHtml, 'expectancy'), '-€39.1667')
      assert.match(extractTag(negativeHtml, 'expectancy'), /dash-perf-row__value--negative/)
      assert.equal(extractValue(negativeHtml, 'max-drawdown-amount'), '-€820.50')
      assert.equal(extractValue(negativeHtml, 'max-drawdown-percent'), '-1.64%')
      assert.equal(extractValue(negativeHtml, 'gross-pnl'), '-€450.25')
      assert.equal(extractValue(negativeHtml, 'total-fees'), '€19.75')

      const zeroHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              grossPnl: '0.0000',
              totalFees: '0.0000',
              performance: {
                startingBalance: '25000.0000',
                endingBalance: '25000.0000',
                expectancy: '0.0000',
                returnPercent: '0.00',
                maxDrawdownAmount: '0.0000',
                maxDrawdownPercent: '0.00',
              },
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractValue(zeroHtml, 'return-percent'), '0.00%')
      assert.doesNotMatch(extractTag(zeroHtml, 'return-percent'), /positive|negative/)
      assert.equal(extractValue(zeroHtml, 'expectancy'), '$0.00')
      assert.equal(extractValue(zeroHtml, 'max-drawdown-amount'), '$0.00')
      assert.doesNotMatch(extractTag(zeroHtml, 'max-drawdown-amount'), /negative/)
      assert.equal(extractValue(zeroHtml, 'max-drawdown-percent'), '0.00%')
    } finally {
      await close()
    }
  })

  it('formats multi-currency and precision-critical decimal strings without float loss', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              currency: 'JPY',
              grossPnl: '9007199254740993.1234',
              totalFees: '1250.0000',
              performance: {
                startingBalance: '9007199254740991.0000',
                endingBalance: '9007199254740999.5000',
                expectancy: '1234.5678',
                returnPercent: '0.01',
                maxDrawdownAmount: '5000.0000',
                maxDrawdownPercent: '0.05',
              },
            }),
            error: null,
          },
          currency: 'JPY',
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractValue(html, 'starting-balance'), '¥9,007,199,254,740,991')
      assert.equal(extractValue(html, 'ending-balance'), '¥9,007,199,254,740,999.5')
      assert.equal(extractValue(html, 'expectancy'), '+¥1,234.5678')
      assert.equal(extractValue(html, 'max-drawdown-amount'), '¥5,000')
      assert.equal(extractValue(html, 'gross-pnl'), '+¥9,007,199,254,740,993.1234')
      assert.equal(extractValue(html, 'total-fees'), '¥1,250')
    } finally {
      await close()
    }
  })

  it('never calculates or fabricates values when backend strings are intentionally independent', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      // endingBalance != startingBalance + netPnl; grossPnl - totalFees != netPnl
      // Proves values are rendered strictly from the backend response with zero derivation.
      const html = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '100.0000',
              grossPnl: '888.0000',
              totalFees: '77.0000',
              performance: {
                startingBalance: '10000.0000',
                endingBalance: '12345.6789',
                expectancy: '9.8765',
                returnPercent: '12.34',
                maxDrawdownAmount: '321.0000',
                maxDrawdownPercent: '2.50',
              },
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractValue(html, 'starting-balance'), '$10,000.00')
      assert.equal(extractValue(html, 'ending-balance'), '$12,345.6789')
      assert.equal(extractValue(html, 'expectancy'), '+$9.8765')
      assert.equal(extractValue(html, 'return-percent'), '+12.34%')
      assert.equal(extractValue(html, 'gross-pnl'), '+$888.00')
      assert.equal(extractValue(html, 'total-fees'), '$77.00')
      assert.doesNotMatch(html, /10,100/)
    } finally {
      await close()
    }
  })

  it('handles null metrics and no-closed-trades/partial-metrics states honestly', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      const noTradesHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '0.0000',
              grossPnl: '0.0000',
              totalFees: '0.0000',
              totalClosedTrades: 0,
              performance: {
                startingBalance: '25000.0000',
                endingBalance: '25000.0000',
                expectancy: null,
                returnPercent: null,
                maxDrawdownAmount: '0.0000',
                maxDrawdownPercent: null,
              },
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.match(noTradesHtml, /No closed trades/)
      assert.equal(extractValue(noTradesHtml, 'starting-balance'), '$25,000.00')
      assert.equal(extractValue(noTradesHtml, 'ending-balance'), '$25,000.00')
      assert.equal(extractValue(noTradesHtml, 'expectancy'), '—')
      assert.equal(extractValue(noTradesHtml, 'return-percent'), '—')
      assert.equal(extractValue(noTradesHtml, 'max-drawdown-percent'), '—')
      assert.match(extractTag(noTradesHtml, 'expectancy'), /aria-label="Unavailable"/)
      assert.match(extractTag(noTradesHtml, 'return-percent'), /dash-perf-row__value--muted/)

      const partialHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              totalClosedTrades: 3,
              performance: {
                startingBalance: '0.0000',
                endingBalance: '150.0000',
                expectancy: '50.0000',
                returnPercent: null,
                maxDrawdownAmount: '0.0000',
                maxDrawdownPercent: null,
              },
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.match(partialHtml, /Partial metrics/)
      assert.equal(extractValue(partialHtml, 'expectancy'), '+$50.00')
      assert.equal(extractValue(partialHtml, 'return-percent'), '—')
      assert.equal(extractValue(partialHtml, 'max-drawdown-percent'), '—')
    } finally {
      await close()
    }
  })

  it('renders loading skeletons, stale-account guard, error, and custom-date idle states', async () => {
    const { PerformanceSummaryCard, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.match(loadingHtml, /data-perf-status="loading"/)
      assert.equal(extractValue(loadingHtml, 'starting-balance'), null)

      const staleHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: { status: 'success', data: makeSummary(ACCOUNT_USD_ID), error: null },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(staleHtml, /aria-busy="true"/)
      assert.doesNotMatch(staleHtml, /25,000/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: {
            status: 'error',
            data: null,
            error: 'Summary request timed out.',
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-perf-status="error"/)
      assert.match(errorHtml, /Performance summary unavailable/)
      assert.match(errorHtml, /Summary request timed out\./)

      const customIdleHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: { status: 'idle', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: true,
        }),
      )
      assert.match(customIdleHtml, /data-perf-status="idle"/)
      assert.match(customIdleHtml, /Select custom dates/)
    } finally {
      await close()
    }
  })
})

describe('Performance Summary orchestrator integration', () => {
  it('clears stale metrics during account switch and updates with the new account currency', async () => {
    const { PerformanceSummaryCard, orchestrator, close } = await loadModules()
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
          getSummary: async (params) => {
            if (params.accountId === ACCOUNT_USD_ID) {
              return { ok: true, data: makeSummary(ACCOUNT_USD_ID, { currency: 'USD' }) }
            }
            return eurDeferred.promise
          },
          getPnlCurve: async (params) => ({ ok: true, data: makeCurve(params.accountId) }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      const usdHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractValue(usdHtml, 'ending-balance'), '$26,245.50')

      orch.selectAccount(ACCOUNT_EUR_ID)
      const pendingHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /26,245\.50/)

      eurDeferred.resolve({
        ok: true,
        data: makeSummary(ACCOUNT_EUR_ID, {
          currency: 'EUR',
          performance: {
            startingBalance: '50000.0000',
            endingBalance: '51200.0000',
            expectancy: '150.0000',
            returnPercent: '2.40',
            maxDrawdownAmount: '300.0000',
            maxDrawdownPercent: '0.60',
          },
        }),
      })
      await flushAsync()

      const eurHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractValue(eurHtml, 'starting-balance'), '€50,000.00')
      assert.equal(extractValue(eurHtml, 'ending-balance'), '€51,200.00')
      assert.equal(extractValue(eurHtml, 'return-percent'), '+2.40%')
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('clears stale metrics during date range switch and updates with empty-period values', async () => {
    const { PerformanceSummaryCard, orchestrator, close } = await loadModules()
    try {
      const rangeDeferred = createDeferred()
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
          getSummary: async (params) => {
            if (params.dateRange === 'ALL_TIME') {
              return { ok: true, data: makeSummary(ACCOUNT_USD_ID) }
            }
            return rangeDeferred.promise
          },
          getPnlCurve: async (params) => ({ ok: true, data: makeCurve(params.accountId) }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      orch.setDateRange('LAST_30_DAYS')

      const loadingHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.doesNotMatch(loadingHtml, /103\.7917/)

      rangeDeferred.resolve({
        ok: true,
        data: makeSummary(ACCOUNT_USD_ID, {
          grossPnl: '0.0000',
          totalFees: '0.0000',
          totalClosedTrades: 0,
          performance: {
            startingBalance: '25000.0000',
            endingBalance: '25000.0000',
            expectancy: null,
            returnPercent: '0.00',
            maxDrawdownAmount: '0.0000',
            maxDrawdownPercent: '0.00',
          },
        }),
      })
      await flushAsync()

      const emptyHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(emptyHtml, /No closed trades/)
      assert.equal(extractValue(emptyHtml, 'expectancy'), '—')
      assert.equal(extractValue(emptyHtml, 'return-percent'), '0.00%')
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('recovers cleanly from summary API error via retry', async () => {
    const { PerformanceSummaryCard, orchestrator, close } = await loadModules()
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
          getSummary: async () => {
            attempt += 1
            if (attempt === 1) {
              return { ok: false, code: 'SERVER_ERROR', message: 'Summary unavailable.' }
            }
            return { ok: true, data: makeSummary(ACCOUNT_USD_ID) }
          },
          getPnlCurve: async (params) => ({ ok: true, data: makeCurve(params.accountId) }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      const errorHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-perf-status="error"/)
      assert.match(errorHtml, /Summary unavailable\./)

      await orch.refreshAll()
      const recoveredHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(recoveredHtml, /data-perf-status="ready"/)
      assert.equal(extractValue(recoveredHtml, 'expectancy'), '+$103.7917')
      orch.dispose()
    } finally {
      await close()
    }
  })
})
