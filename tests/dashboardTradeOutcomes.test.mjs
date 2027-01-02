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
    const outcomesModule = await server.ssrLoadModule(
      '/src/components/dashboard/TradeOutcomesCard.tsx',
    )
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')

    return {
      TradeOutcomesCard: outcomesModule.TradeOutcomesCard,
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

function makeOutcomes(accountId, overrides = {}) {
  return {
    accountId,
    currency: 'USD',
    period: {
      dateRange: 'THIS_MONTH',
      timezone: 'UTC',
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z',
    },
    totalClosedTrades: 12,
    wins: 7,
    losses: 4,
    breakEven: 1,
    winPercent: '58.33',
    lossPercent: '33.33',
    breakEvenPercent: '8.33',
    averageWin: '317.8571',
    averageLoss: '244.8750',
    grossProfit: '2225.0000',
    grossLoss: '979.5000',
    ...overrides,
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
    endingBalance: '25000.0000',
    points: [],
  }
}

function makeRecentTrades(accountId, currency = 'USD') {
  return { accountId, currency, trades: [] }
}

function extractSegments(html) {
  return Array.from(html.matchAll(/data-outcomes-segment="([^"]+)"/g), (m) => m[1])
}

function extractCount(html, key) {
  const match = new RegExp(`data-outcomes-count-value="${key}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

function extractPercent(html, key) {
  const match = new RegExp(`data-outcomes-percent-value="${key}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

function extractStat(html, key) {
  const match = new RegExp(`data-outcomes-stat="${key}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

afterEach(() => {
  restoreEnvironment()
})

describe('TradeOutcomesCard component', () => {
  it('renders Wins, Losses, and Break-even with exact counts, percentages, and stats', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /data-outcomes-status="ready"/)
      assert.deepEqual(extractSegments(html), ['wins', 'losses', 'breakEven'])

      assert.equal(extractCount(html, 'wins'), '7')
      assert.equal(extractPercent(html, 'wins'), '58.33%')
      assert.equal(extractCount(html, 'losses'), '4')
      assert.equal(extractPercent(html, 'losses'), '33.33%')
      assert.equal(extractCount(html, 'breakEven'), '1')
      assert.equal(extractPercent(html, 'breakEven'), '8.33%')

      assert.equal(extractStat(html, 'gross-profit'), '$2,225.00')
      assert.equal(extractStat(html, 'gross-loss'), '$979.50')
      assert.equal(extractStat(html, 'average-win'), '$317.8571')
      assert.equal(extractStat(html, 'average-loss'), '$244.875')
      assert.match(html, /data-outcomes-center-value="true"[^>]*>12</)
    } finally {
      await close()
    }
  })

  it('omits SVG chart segments for zero-count categories while keeping them in the legend', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
              totalClosedTrades: 5,
              wins: 5,
              losses: 0,
              breakEven: 0,
              winPercent: '100.00',
              lossPercent: '0.00',
              breakEvenPercent: '0.00',
              averageWin: '120.0000',
              averageLoss: null,
              grossProfit: '600.0000',
              grossLoss: '0.0000',
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      // Only 'wins' segment should be drawn — no artificial slices for losses or breakEven
      assert.deepEqual(extractSegments(html), ['wins'])

      // Legend still displays all three categories clearly
      assert.equal(extractCount(html, 'wins'), '5')
      assert.equal(extractPercent(html, 'wins'), '100.00%')
      assert.equal(extractCount(html, 'losses'), '0')
      assert.equal(extractPercent(html, 'losses'), '0.00%')
      assert.equal(extractCount(html, 'breakEven'), '0')
      assert.equal(extractPercent(html, 'breakEven'), '0.00%')

      assert.equal(extractStat(html, 'average-win'), '$120.00')
      assert.equal(extractStat(html, 'average-loss'), '—')
    } finally {
      await close()
    }
  })

  it('renders clear empty state when all outcome counts are zero', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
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
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /data-outcomes-status="empty"/)
      assert.match(html, /No closed trades in this period/)
      assert.doesNotMatch(html, /data-outcomes-chart="svg"/)
      assert.deepEqual(extractSegments(html), [])
    } finally {
      await close()
    }
  })

  it('uses countedOutcomes (wins+losses+breakEven) for donut arcs and reports missing P&L accurately', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const circumference = 2 * Math.PI * 68

      // Case A: totalClosedTrades=3, wins=1, losses=1, breakEven=0 (1 missing P&L) -> 50% / 50% arcs
      const missingOneHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
              totalClosedTrades: 3,
              wins: 1,
              losses: 1,
              breakEven: 0,
              winPercent: '50.00',
              lossPercent: '50.00',
              breakEvenPercent: '0.00',
              averageWin: '100.0000',
              averageLoss: '40.0000',
              grossProfit: '100.0000',
              grossLoss: '40.0000',
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      const winDashMatch = /stroke-dasharray="([^" ]+) [^"]+"[^>]*data-outcomes-segment="wins"/.exec(
        missingOneHtml,
      )
      const lossDashMatch = /stroke-dasharray="([^" ]+) [^"]+"[^>]*data-outcomes-segment="losses"/.exec(
        missingOneHtml,
      )
      assert.ok(winDashMatch, 'Expected wins arc segment')
      assert.ok(lossDashMatch, 'Expected losses arc segment')
      assert.ok(Math.abs(Number(winDashMatch[1]) - circumference * 0.5) < 0.01)
      assert.ok(Math.abs(Number(lossDashMatch[1]) - circumference * 0.5) < 0.01)
      assert.match(missingOneHtml, /data-outcomes-center-value="true"[^>]*>2</)
      assert.match(missingOneHtml, /data-outcomes-center-label="true"[^>]*>with P&amp;L</)
      assert.match(missingOneHtml, /3 closed · 1 missing P&amp;L/)

      // Case B: totalClosedTrades=3, all 3 missing P&L -> no SVG, honest empty message
      const allMissingHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
              totalClosedTrades: 3,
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
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(allMissingHtml, /data-outcomes-status="empty"/)
      assert.match(allMissingHtml, /No closed trades with P&amp;L recorded/)
      assert.match(allMissingHtml, /3 closed trades have no recorded P&amp;L in this period\./)
      assert.doesNotMatch(allMissingHtml, /No closed trades in this period/)
      assert.doesNotMatch(allMissingHtml, /data-outcomes-chart="svg"/)

      // Case C: totalClosedTrades=3, wins=1, losses=1, breakEven=1 -> 3 equal arcs & clean center
      const equalHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
              totalClosedTrades: 3,
              wins: 1,
              losses: 1,
              breakEven: 1,
              winPercent: '33.33',
              lossPercent: '33.33',
              breakEvenPercent: '33.33',
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )
      for (const seg of ['wins', 'losses', 'breakEven']) {
        const m = new RegExp(
          `stroke-dasharray="([^" ]+) [^"]+"[^>]*data-outcomes-segment="${seg}"`,
        ).exec(equalHtml)
        assert.ok(m, `Expected ${seg} arc segment`)
        assert.ok(Math.abs(Number(m[1]) - circumference / 3) < 0.01)
      }
      assert.match(equalHtml, /data-outcomes-center-value="true"[^>]*>3</)
      assert.match(equalHtml, /data-outcomes-center-label="true"[^>]*>Closed Trades</)
      assert.doesNotMatch(equalHtml, /missing P&amp;L/)
    } finally {
      await close()
    }
  })

  it('renders null percentages and averages as em dash without fabricating values', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      // Deliberately provide non-matching percentages to prove no frontend percentage calculation
      const html = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID, {
              totalClosedTrades: 3,
              wins: 1,
              losses: 1,
              breakEven: 1,
              winPercent: '42.42',
              lossPercent: null,
              breakEvenPercent: '11.11',
              averageWin: null,
              averageLoss: null,
            }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractPercent(html, 'wins'), '42.42%')
      assert.equal(extractPercent(html, 'losses'), '—')
      assert.equal(extractPercent(html, 'breakEven'), '11.11%')
      assert.doesNotMatch(html, /33\.33%/)
      assert.equal(extractStat(html, 'average-win'), '—')
      assert.equal(extractStat(html, 'average-loss'), '—')
    } finally {
      await close()
    }
  })

  it('includes accessible chart title, description, keyboard segments, and readable legend', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
          defaultActiveCategory: 'breakEven',
        }),
      )

      assert.match(html, /role="img"/)
      assert.match(html, /aria-labelledby=/)
      assert.match(html, /<title[^>]*>Trade outcome distribution<\/title>/)
      assert.match(
        html,
        /<desc[^>]*>12 closed trades: Wins: 7 trades \(58\.33%\), Losses: 4 trades \(33\.33%\), Break-even: 1 trade \(8\.33%\)\.<\/desc>/,
      )
      assert.match(html, /role="button"/)
      assert.match(html, /tabindex="0"/)
      assert.match(html, /data-outcomes-center-label="true"[^>]*>Break-even · 8\.33%</)
      assert.match(html, />Wins</)
      assert.match(html, />Losses</)
      assert.match(html, />Break-even</)
    } finally {
      await close()
    }
  })

  it('renders loading skeletons, stale-account guard, error, and custom-date idle states', async () => {
    const { TradeOutcomesCard, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.match(loadingHtml, /data-outcomes-status="loading"/)
      assert.match(loadingHtml, /dash-outcomes-card__skeleton-donut/)
      assert.deepEqual(extractSegments(loadingHtml), [])

      const staleHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'success',
            data: makeOutcomes(ACCOUNT_USD_ID),
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )
      assert.match(staleHtml, /aria-busy="true"/)
      assert.doesNotMatch(staleHtml, /58\.33%/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: {
            status: 'error',
            data: null,
            error: 'Trade outcomes request failed.',
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-outcomes-status="error"/)
      assert.match(errorHtml, /Trade outcomes unavailable/)
      assert.match(errorHtml, /Trade outcomes request failed\./)

      const customIdleHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: { status: 'idle', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: true,
        }),
      )
      assert.match(customIdleHtml, /data-outcomes-status="idle"/)
      assert.match(customIdleHtml, /Select custom dates/)
    } finally {
      await close()
    }
  })
})

describe('Trade Outcomes orchestrator integration', () => {
  it('clears stale outcomes on account switch and updates with the new account', async () => {
    const { TradeOutcomesCard, orchestrator, close } = await loadModules()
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
          getPnlCurve: async (params) => ({ ok: true, data: makeCurve(params.accountId) }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => {
            if (params.accountId === ACCOUNT_USD_ID) {
              return { ok: true, data: makeOutcomes(ACCOUNT_USD_ID, { currency: 'USD' }) }
            }
            return eurDeferred.promise
          },
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      const usdHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractStat(usdHtml, 'gross-profit'), '$2,225.00')

      orch.selectAccount(ACCOUNT_EUR_ID)
      const pendingHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /2,225\.00/)

      eurDeferred.resolve({
        ok: true,
        data: makeOutcomes(ACCOUNT_EUR_ID, {
          currency: 'EUR',
          totalClosedTrades: 4,
          wins: 1,
          losses: 2,
          breakEven: 1,
          winPercent: '25.00',
          lossPercent: '50.00',
          breakEvenPercent: '25.00',
          grossProfit: '400.0000',
          grossLoss: '550.0000',
          averageWin: '400.0000',
          averageLoss: '275.0000',
        }),
      })
      await flushAsync()

      const eurHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractCount(eurHtml, 'wins'), '1')
      assert.equal(extractPercent(eurHtml, 'losses'), '50.00%')
      assert.equal(extractStat(eurHtml, 'gross-profit'), '€400.00')
      assert.equal(extractStat(eurHtml, 'gross-loss'), '€550.00')
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('clears stale outcomes on date-range switch and recovers from error on retry', async () => {
    const { TradeOutcomesCard, orchestrator, close } = await loadModules()
    try {
      const rangeDeferred = createDeferred()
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
          getPnlCurve: async (params) => ({ ok: true, data: makeCurve(params.accountId) }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(params.accountId),
          }),
          getTradeOutcomes: async (params) => {
            attempt += 1
            if (params.dateRange === 'ALL_TIME') {
              return { ok: true, data: makeOutcomes(ACCOUNT_USD_ID) }
            }
            if (attempt === 2) {
              return rangeDeferred.promise
            }
            return {
              ok: true,
              data: makeOutcomes(ACCOUNT_USD_ID, {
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
              }),
            }
          },
          getRecentTrades: async (accountId) => ({ ok: true, data: makeRecentTrades(accountId) }),
        },
      )

      await orch.loadAccounts()
      orch.setDateRange('LAST_7_DAYS')

      const loadingHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.doesNotMatch(loadingHtml, /58\.33%/)

      rangeDeferred.resolve({
        ok: false,
        code: 'SERVER_ERROR',
        message: 'Outcomes service failed.',
      })
      await flushAsync()

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(errorHtml, /data-outcomes-status="error"/)
      assert.match(errorHtml, /Outcomes service failed\./)

      await orch.refreshAll()
      const emptyHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: latestState.tradeOutcomes,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(emptyHtml, /data-outcomes-status="empty"/)
      assert.match(emptyHtml, /No closed trades in this period/)
      orch.dispose()
    } finally {
      await close()
    }
  })
})
