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
    const recentModule = await server.ssrLoadModule('/src/components/dashboard/RecentTradesCard.tsx')
    const kpiModule = await server.ssrLoadModule('/src/components/dashboard/DashboardKpiCards.tsx')
    const pnlModule = await server.ssrLoadModule('/src/components/dashboard/PnlCurveCard.tsx')
    const perfModule = await server.ssrLoadModule(
      '/src/components/dashboard/PerformanceSummaryCard.tsx',
    )
    const outcomesModule = await server.ssrLoadModule(
      '/src/components/dashboard/TradeOutcomesCard.tsx',
    )
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')

    return {
      RecentTradesCard: recentModule.RecentTradesCard,
      DashboardKpiCards: kpiModule.DashboardKpiCards,
      PnlCurveCard: pnlModule.PnlCurveCard,
      PerformanceSummaryCard: perfModule.PerformanceSummaryCard,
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

function makeTrade(id, overrides = {}) {
  return {
    id,
    tradeNumber: 1,
    instrument: 'AAPL',
    assetClass: 'STOCK',
    side: 'BUY',
    status: 'CLOSED',
    strategyId: null,
    strategyName: null,
    entryPrice: '190.50000000',
    exitPrice: '195.00000000',
    quantity: '50.00000000',
    fees: '2.5000',
    swapFee: '0.0000',
    plannedRisk: '100.0000',
    netPnl: '222.5000',
    rMultiple: '2.2250',
    openedAt: '2026-12-27T14:35:00Z',
    closedAt: '2026-12-27T16:10:00Z',
    ...overrides,
  }
}

const SAMPLE_TRADES = [
  makeTrade('t1', {
    tradeNumber: 12,
    instrument: 'EUR/USD',
    assetClass: 'FOREX',
    side: 'SELL',
    status: 'OPEN',
    entryPrice: '1.08451234',
    exitPrice: null,
    quantity: '100000.00000000',
    swapFee: '-13.5700',
    plannedRisk: null,
    netPnl: null,
    rMultiple: '1.5000',
    closedAt: null,
  }),
  makeTrade('t2', {
    tradeNumber: 11,
    instrument: 'AAPL',
    assetClass: 'STOCK',
    side: 'BUY',
    status: 'CLOSED',
    entryPrice: '190.50000000',
    exitPrice: '195.00000000',
    quantity: '50.00000000',
    swapFee: '17.8900',
    plannedRisk: '100.0000',
    netPnl: '222.5000',
  }),
  makeTrade('t3', {
    tradeNumber: 10,
    instrument: 'BTC/USD',
    assetClass: 'CRYPTO',
    side: 'SELL',
    status: 'CLOSED',
    entryPrice: '98500.25000000',
    exitPrice: '99100.50000000',
    quantity: '0.25000000',
    swapFee: '2.3400',
    plannedRisk: '125.4567',
    netPnl: '-150.0625',
  }),
  makeTrade('t4', {
    tradeNumber: 9,
    instrument: 'ESZ6',
    assetClass: 'FUTURES',
    side: 'BUY',
    status: 'CLOSED',
    entryPrice: '6010.00000000',
    exitPrice: '6010.00000000',
    quantity: '1.00000000',
    plannedRisk: '0.0000',
    netPnl: '0.0000',
  }),
  makeTrade('t5', {
    tradeNumber: 8,
    instrument: 'NVDA',
    assetClass: 'OPTIONS',
    side: 'BUY',
    status: 'CLOSED',
    entryPrice: '12.35000000',
    exitPrice: '14.10000000',
    quantity: '2.00000000',
    netPnl: '350.0000',
  }),
  makeTrade('t6', {
    tradeNumber: 7,
    instrument: 'SHOULD_NOT_SHOW',
    netPnl: '999.0000',
  }),
]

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
      returnPercent: null,
      maxDrawdownAmount: '0.0000',
      maxDrawdownPercent: null,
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

function extractHeaders(html) {
  return Array.from(html.matchAll(/<th[^>]*>([^<]*)<\/th>/g), (m) => m[1])
}

function extractTradeIds(html) {
  return Array.from(html.matchAll(/data-trade-id="([^"]+)"/g), (m) => m[1])
}

function extractCell(rowHtml, cellName) {
  const match = new RegExp(`<td[^>]*data-trade-cell="${cellName}"[^>]*>([\\s\\S]*?)</td>`).exec(
    rowHtml,
  )
  return match ? match[1] : null
}

function extractRow(html, tradeId) {
  const match = new RegExp(`<tr[^>]*data-trade-id="${tradeId}"[^>]*>[\\s\\S]*?</tr>`).exec(html)
  return match ? match[0] : ''
}

afterEach(() => {
  restoreEnvironment()
})

describe('RecentTradesCard component', () => {
  it('renders all 8 data columns in the exact required order plus edit action and caps output at 5 trades', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'success',
            data: {
              accountId: ACCOUNT_USD_ID,
              currency: 'USD',
              trades: SAMPLE_TRADES,
            },
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
        }),
      )

      assert.match(html, /data-trades-status="ready"/)
      assert.deepEqual(extractHeaders(html), [
        'Trade Number',
        'Instrument',
        'Date',
        'Side',
        'Quantity',
        'Risk',
        'Net P&amp;L',
        'Status',
        'Action',
      ])
      assert.match(html, /data-trade-header="actions"/)
      assert.equal((html.match(/data-trade-view="/g) ?? []).length, 5)
      assert.equal((html.match(/aria-label="View Trade"/g) ?? []).length, 5)
      assert.equal((html.match(/title="View Trade"/g) ?? []).length, 5)
      assert.equal((html.match(/data-trade-edit="/g) ?? []).length, 5)
      assert.equal((html.match(/aria-label="Edit Trade"/g) ?? []).length, 5)
      assert.equal((html.match(/title="Edit Trade"/g) ?? []).length, 5)

      // Preserves backend ordering and displays at most 5 rows
      assert.deepEqual(extractTradeIds(html), ['t1', 't2', 't3', 't4', 't5'])
      assert.doesNotMatch(html, /SHOULD_NOT_SHOW/)
    } finally {
      await close()
    }
  })

  it('maps backend fields accurately, formats Date, omits Type/Entry/Exit/swapFee, and renders edit icon on every row', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'success',
            data: {
              accountId: ACCOUNT_USD_ID,
              currency: 'USD',
              trades: SAMPLE_TRADES.slice(0, 4),
            },
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
        }),
      )

      // Open SELL Forex trade with null plannedRisk & null netPnl (even with rMultiple populated)
      const openRow = extractRow(html, 't1')
      assert.equal(extractCell(openRow, 'index'), '12')
      assert.equal(extractCell(openRow, 'date'), 'Dec 27, 2026')
      assert.equal(extractCell(openRow, 'risk'), '—')
      assert.match(openRow, /dash-trades__td--muted"\s+data-trade-cell="risk"/)
      assert.match(openRow, /data-trade-cell="risk"[^>]*aria-label="Unavailable"/)
      assert.equal(extractCell(openRow, 'instrument'), 'EUR/USD')
      assert.equal(extractCell(openRow, 'type'), null)
      assert.equal(extractCell(openRow, 'entry'), null)
      assert.equal(extractCell(openRow, 'exit'), null)
      assert.match(openRow, /data-trade-edit="t1"/)
      assert.match(extractCell(openRow, 'side'), /dash-trade-badge--sell[^>]*>SELL</)
      assert.equal(extractCell(openRow, 'quantity'), '100,000')
      assert.equal(extractCell(openRow, 'pnl'), '—')
      assert.match(extractCell(openRow, 'status'), /dash-trade-badge--open[^>]*>OPEN</)
      assert.doesNotMatch(openRow, /1\.50/)
      assert.doesNotMatch(openRow, /13\.57/)

      // Closed BUY Stock trade with positive plannedRisk & positive P&L
      const winRow = extractRow(html, 't2')
      assert.equal(extractCell(winRow, 'index'), '11')
      assert.equal(extractCell(winRow, 'date'), 'Dec 27, 2026')
      assert.equal(extractCell(winRow, 'risk'), '$100.00')
      assert.doesNotMatch(winRow, /dash-trades__td--muted"\s+data-trade-cell="risk"/)
      assert.doesNotMatch(winRow, /data-trade-cell="risk"[^>]*aria-label="Unavailable"/)
      assert.match(extractCell(winRow, 'side'), /dash-trade-badge--buy[^>]*>BUY</)
      assert.equal(extractCell(winRow, 'quantity'), '50')
      assert.equal(extractCell(winRow, 'pnl'), '+$222.50')
      assert.match(winRow, /dash-trades__pnl--positive/)
      assert.match(extractCell(winRow, 'status'), /dash-trade-badge--closed[^>]*>CLOSED</)
      assert.doesNotMatch(winRow, /17\.89/)

      // Closed SELL Crypto trade with fractional plannedRisk & negative P&L
      const lossRow = extractRow(html, 't3')
      assert.equal(extractCell(lossRow, 'index'), '10')
      assert.equal(extractCell(lossRow, 'risk'), '$125.4567')
      assert.equal(extractCell(lossRow, 'quantity'), '0.25')
      assert.equal(extractCell(lossRow, 'pnl'), '-$150.0625')
      assert.match(lossRow, /dash-trades__pnl--negative/)
      assert.doesNotMatch(lossRow, /2\.34/)

      // Closed BUY Futures trade with zero plannedRisk & zero P&L
      const zeroRow = extractRow(html, 't4')
      assert.equal(extractCell(zeroRow, 'index'), '9')
      assert.equal(extractCell(zeroRow, 'risk'), '$0.00')
      assert.doesNotMatch(zeroRow, /dash-trades__td--muted"\s+data-trade-cell="risk"/)
      assert.doesNotMatch(zeroRow, /data-trade-cell="risk"[^>]*aria-label="Unavailable"/)
      assert.equal(extractCell(zeroRow, 'pnl'), '$0.00')
      assert.match(zeroRow, /dash-trades__pnl--neutral/)

      // swapFee and old labels must never be displayed
      assert.doesNotMatch(html, /Swap/i)
      assert.doesNotMatch(html, />Symbol</)
      assert.doesNotMatch(html, />Direction</)
      assert.doesNotMatch(html, />LONG</)
      assert.doesNotMatch(html, />SHORT</)
      assert.doesNotMatch(html, />Type</)
      assert.doesNotMatch(html, />Entry</)
      assert.doesNotMatch(html, />Exit</)
    } finally {
      await close()
    }
  })

  it('prefers RecentTradesResponse.currency and preserves precision beyond Number.MAX_SAFE_INTEGER without float loss', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'success',
            data: {
              accountId: ACCOUNT_EUR_ID,
              currency: 'EUR',
              trades: [
                makeTrade('big', {
                  plannedRisk: '9007199254740993.1234',
                  netPnl: '9007199254740993.1234',
                }),
                makeTrade('zero-eur', {
                  plannedRisk: '0.0000',
                  netPnl: '0.0000',
                }),
              ],
            },
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_EUR_ID,
        }),
      )
      const bigRow = extractRow(html, 'big')
      assert.equal(extractCell(bigRow, 'risk'), '€9,007,199,254,740,993.1234')
      assert.equal(extractCell(bigRow, 'pnl'), '+€9,007,199,254,740,993.1234')

      const zeroEurRow = extractRow(html, 'zero-eur')
      assert.equal(extractCell(zeroEurRow, 'risk'), '€0.00')
    } finally {
      await close()
    }
  })

  it('renders exact empty state copy when trades array is empty', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'success',
            data: {
              accountId: ACCOUNT_USD_ID,
              currency: 'USD',
              trades: [],
            },
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
        }),
      )

      assert.match(html, /data-trades-status="empty"/)
      assert.match(html, /No trades yet/)
      assert.match(html, /Your recent trades will appear here once you start trading\./)
      assert.doesNotMatch(html, /<table/)
    } finally {
      await close()
    }
  })

  it('renders loading skeleton table matching column headers and guards stale accountId', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: { status: 'loading', data: null, error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.match(loadingHtml, /data-trades-status="loading"/)
      assert.equal(extractHeaders(loadingHtml).length, 9)
      assert.equal((loadingHtml.match(/dash-trades__skeleton-row/g) ?? []).length, 5)
      assert.equal((loadingHtml.match(/dash-trades__skeleton-bar--compact/g) ?? []).length, 10)
      assert.deepEqual(extractTradeIds(loadingHtml), [])

      const staleHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'success',
            data: {
              accountId: ACCOUNT_USD_ID,
              currency: 'USD',
              trades: SAMPLE_TRADES.slice(0, 2),
            },
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
        }),
      )
      assert.match(staleHtml, /aria-busy="true"/)
      assert.doesNotMatch(staleHtml, /AAPL/)
    } finally {
      await close()
    }
  })

  it('renders error state clearly and never presents API errors as empty state', async () => {
    const { RecentTradesCard, close } = await loadModules()
    try {
      const errorHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: {
            status: 'error',
            data: null,
            error: 'Unable to reach trades endpoint.',
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
        }),
      )
      assert.match(errorHtml, /data-trades-status="error"/)
      assert.match(errorHtml, /Recent trades unavailable/)
      assert.match(errorHtml, /Unable to reach trades endpoint\./)
      assert.doesNotMatch(errorHtml, /No trades yet/)
    } finally {
      await close()
    }
  })
})

describe('Recent Trades orchestrator integration & regression checks', () => {
  it('clears stale rows on account switch, avoids duplicate calls on date change, and recovers on retry', async () => {
    const { RecentTradesCard, orchestrator, close } = await loadModules()
    try {
      const eurDeferred = createDeferred()
      let recentTradesCalls = 0
      let attemptEur = 0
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
          getTradeOutcomes: async (params) => ({ ok: true, data: makeOutcomes(params.accountId) }),
          getRecentTrades: async (accountId) => {
            recentTradesCalls += 1
            if (accountId === ACCOUNT_USD_ID) {
              return {
                ok: true,
                data: {
                  accountId: ACCOUNT_USD_ID,
                  currency: 'USD',
                  trades: [makeTrade('u1', { instrument: 'AAPL', netPnl: '222.5000' })],
                },
              }
            }
            attemptEur += 1
            if (attemptEur === 1) {
              return eurDeferred.promise
            }
            return {
              ok: true,
              data: {
                accountId: ACCOUNT_EUR_ID,
                currency: 'EUR',
                trades: [makeTrade('e1', { instrument: 'SAP', netPnl: '410.0000' })],
              },
            }
          },
        },
      )

      await orch.loadAccounts()
      assert.equal(recentTradesCalls, 1)

      // Date range change MUST NOT trigger a second recentTrades API call
      orch.setDateRange('LAST_30_DAYS')
      await flushAsync()
      assert.equal(recentTradesCalls, 1)

      const usdHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: latestState.recentTrades,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
        }),
      )
      assert.match(usdHtml, /AAPL/)
      assert.match(usdHtml, /\+\$222\.50/)

      // Switch account: stale USD row must clear immediately
      orch.selectAccount(ACCOUNT_EUR_ID)
      assert.equal(recentTradesCalls, 2)
      const pendingHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: latestState.recentTrades,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /AAPL/)

      eurDeferred.resolve({
        ok: false,
        code: 'SERVER_ERROR',
        message: 'Failed to load recent trades.',
      })
      await flushAsync()

      const errorHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: latestState.recentTrades,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
        }),
      )
      assert.match(errorHtml, /Recent trades unavailable/)
      assert.match(errorHtml, /Failed to load recent trades\./)

      await orch.refreshAll()
      const recoveredHtml = renderToStaticMarkup(
        React.createElement(RecentTradesCard, {
          recentTrades: latestState.recentTrades,
          currency: 'EUR',
          selectedAccountId: latestState.selectedAccountId,
        }),
      )
      assert.match(recoveredHtml, /SAP/)
      assert.match(recoveredHtml, /\+€410\.00/)
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('keeps existing KPI, P&L Curve, Performance Summary, and Trade Outcomes components unaffected', async () => {
    const {
      DashboardKpiCards,
      PnlCurveCard,
      PerformanceSummaryCard,
      TradeOutcomesCard,
      close,
    } = await loadModules()
    try {
      const kpiHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      const pnlHtml = renderToStaticMarkup(
        React.createElement(PnlCurveCard, {
          pnlCurve: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      const perfHtml = renderToStaticMarkup(
        React.createElement(PerformanceSummaryCard, {
          summary: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      const outcomesHtml = renderToStaticMarkup(
        React.createElement(TradeOutcomesCard, {
          tradeOutcomes: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.match(kpiHtml, /dash-kpi-grid/)
      assert.match(pnlHtml, /data-pnl-status="loading"/)
      assert.match(perfHtml, /data-perf-status="loading"/)
      assert.match(outcomesHtml, /data-outcomes-status="loading"/)
    } finally {
      await close()
    }
  })
})
