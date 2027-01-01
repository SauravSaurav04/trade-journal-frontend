import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

async function loadModules() {
  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const authRoute = await server.ssrLoadModule('/src/utils/authRoute.ts')
    const detailsFormat = await server.ssrLoadModule('/src/utils/tradeDetailsFormat.ts')
    const orchestrator = await server.ssrLoadModule('/src/services/tradesOrchestrator.ts')
    const pageModule = await server.ssrLoadModule('/src/pages/TradeDetailsPage.tsx')
    const tableModule = await server.ssrLoadModule('/src/components/trades/TradesTable.tsx')

    return {
      authRoute,
      detailsFormat,
      orchestrator,
      TradeDetailsPage: pageModule.TradeDetailsPage,
      TradesTable: tableModule.TradesTable,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const TRADE_ID = '22222222-2222-2222-2222-222222222222'
const USER = {
  id: 'u-1',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@gmail.com',
  role: 'USER',
}

function makeClosedTrade(overrides = {}) {
  return {
    id: TRADE_ID,
    accountId: ACCOUNT_ID,
    accountName: 'Real',
    accountArchived: false,
    currency: 'USD',
    tradeNumber: 38,
    instrument: 'EURUSD',
    assetClass: 'FOREX',
    side: 'BUY',
    status: 'CLOSED',
    strategyId: '33333333-3333-3333-3333-333333333333',
    strategyName: 'Price pullback to 200 EMA',
    entryPrice: '1.06862000',
    exitPrice: '1.06890000',
    quantity: '0.25000000',
    stopLoss: '1.06762000',
    takeProfit: '1.07062000',
    fees: '0.8000',
    swapFee: '-0.2000',
    plannedRisk: '10.0000',
    grossPnl: '5.8500',
    netPnl: '5.2500',
    rMultiple: '0.5250',
    openedAt: '2026-12-30T10:15:00Z',
    closedAt: '2026-12-30T11:02:00Z',
    tradeDate: '2026-12-30T11:02:00Z',
    notes: 'Should not leak into blank Key Takeaways.',
    createdAt: '2026-12-30T10:15:05Z',
    updatedAt: '2026-12-30T11:02:10Z',
    ...overrides,
  }
}

function makeOpenTrade(overrides = {}) {
  return makeClosedTrade({
    status: 'OPEN',
    exitPrice: null,
    stopLoss: null,
    takeProfit: null,
    strategyId: null,
    strategyName: null,
    grossPnl: null,
    netPnl: null,
    rMultiple: null,
    closedAt: null,
    tradeDate: '2026-12-30T10:15:00Z',
    ...overrides,
  })
}

describe('Trade Details protected routing & state preservation', () => {
  it('resolves /trades/:tradeId as a protected route for direct URL, refresh, and back/forward', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.buildTradeDetailsPath(TRADE_ID), `/trades/${TRADE_ID}`)
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${TRADE_ID}`), {
        route: 'trade-details',
        tradeId: TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${TRADE_ID}/`), {
        route: 'trade-details',
        tradeId: TRADE_ID,
      })
      assert.equal(authRoute.resolveRoute(`/trades/${TRADE_ID}`), 'trade-details')
      assert.equal(authRoute.isProtectedRoute('trade-details'), true)

      assert.equal(
        authRoute.resolveProtectedRouteView('trade-details', {
          status: 'initializing',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'loading',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trade-details', {
          status: 'unauthenticated',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'redirect-landing',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trade-details', {
          status: 'authenticated',
          isInitialized: true,
          isAuthenticated: true,
        }),
        'render',
      )
    } finally {
      await close()
    }
  })

  it('restores Trades table snapshot cleanly when navigating back from Trade Details', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      const snapshot = {
        selectedAccountId: ACCOUNT_ID,
        dateRange: 'LAST_30_DAYS',
        timezone: 'Asia/Kolkata',
        appliedCustomRange: null,
        search: 'EURUSD',
        sortBy: 'NET_PNL',
        sortDir: 'ASC',
        page: 2,
        size: 25,
      }
      const initial = orchestrator.createInitialTradesState(snapshot)
      assert.equal(initial.selectedAccountId, ACCOUNT_ID)
      assert.equal(initial.dateRange, 'LAST_30_DAYS')
      assert.equal(initial.timezone, 'Asia/Kolkata')
      assert.equal(initial.search, 'EURUSD')
      assert.equal(initial.sortBy, 'NET_PNL')
      assert.equal(initial.sortDir, 'ASC')
      assert.equal(initial.page, 2)
      assert.equal(initial.size, 25)
    } finally {
      await close()
    }
  })
})

describe('Trade Details exact decimal helpers', () => {
  it('computes Planned R:R strictly from prices and never substitutes actual R Multiple', async () => {
    const { detailsFormat, close } = await loadModules()
    try {
      // BUY: SL=1.06762, entry=1.06862 (risk 0.001), TP=1.07062 (reward 0.002) -> 1 : 2
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('BUY', '1.06862000', '1.06762000', '1.07062000'),
        '1 : 2',
      )
      // BUY: SL=1.06762, entry=1.06862, TP=1.07012 -> 1 : 1.50
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('BUY', '1.06862000', '1.06762000', '1.07012000'),
        '1 : 1.50',
      )
      // SELL valid geometry
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('SELL', '1.06862000', '1.06962000', '1.06662000'),
        '1 : 2',
      )
      // Missing SL/TP or invalid geometry -> null
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('BUY', '1.06862000', null, '1.07062000'),
        null,
      )
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('BUY', '1.06862000', '1.06900000', '1.07062000'),
        null,
      )
      assert.equal(
        detailsFormat.calculatePlannedRiskReward('BUY', '1.06862000', '1.06862000', '1.07062000'),
        null,
      )
    } finally {
      await close()
    }
  })

  it('computes exact Fees & Swap (preserving negative credit), outcomes, and durations', async () => {
    const { detailsFormat, close } = await loadModules()
    try {
      assert.equal(detailsFormat.sumFeesAndSwap('0.8000', '-0.2000'), '0.6000')
      assert.equal(detailsFormat.sumFeesAndSwap('0.8000', '0.1200'), '0.9200')
      assert.equal(detailsFormat.sumFeesAndSwap('0.5000', '-0.7500'), '-0.2500')

      assert.equal(detailsFormat.getTradeOutcomeResult('CLOSED', '5.2500'), 'WIN')
      assert.equal(detailsFormat.getTradeOutcomeResult('CLOSED', '-2.3000'), 'LOSS')
      assert.equal(detailsFormat.getTradeOutcomeResult('CLOSED', '0.0000'), 'BREAK EVEN')
      assert.equal(detailsFormat.getTradeOutcomeResult('OPEN', null), null)

      assert.equal(
        detailsFormat.formatTradeDuration('2026-12-30T10:15:00Z', '2026-12-30T11:02:00Z', 'CLOSED'),
        '47 min',
      )
      assert.equal(
        detailsFormat.formatTradeDuration('2026-12-30T10:00:00Z', '2026-12-30T12:15:00Z', 'CLOSED'),
        '2h 15m',
      )
      assert.equal(
        detailsFormat.formatTradeDuration('2026-12-30T10:15:00Z', null, 'OPEN'),
        '—',
      )
    } finally {
      await close()
    }
  })
})

describe('TradeDetailsPage Overview rendering & scope rules', () => {
  it('renders CLOSED trade Overview faithfully with blank reasons, blank takeaways, planned R:R distinct from R Multiple, and NO Delete/Void', async () => {
    const { TradeDetailsPage, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          timezone: 'UTC',
          onBackToTrades: () => {},
          initialState: { status: 'ready', trade: makeClosedTrade() },
        }),
      )

      // Breadcrumb, sidebar active Trades, hero, tabs
      assert.match(html, /Trades<\/button>.*?Trade Details/s)
      assert.match(html, /dash-nav-item--active[^>]*aria-current="page"[^>]*>.*?Trades/s)
      assert.ok(html.includes('Trade #38 – EURUSD'))
      assert.ok(html.includes('Overview'))
      assert.ok(html.includes('Screenshots &amp; Analysis'))
      assert.match(html, /class="td-edit-btn"[^>]*disabled=""/)

      // Planned R:R is 1 : 2 (from SL/TP), NOT actual 0.525R / 1 : 0.53!
      assert.match(html, /data-td-card="planned-rr".*?1 : 2</s)
      assert.match(html, /data-td-field="plannedRr".*?1 : 2</s)
      assert.match(html, /data-td-outcome-field="rMultiple".*?0\.525R</s)

      // Outcome: WIN, Gross P&L, Fees & Swap (0.80 + (-0.20) = $0.60), Net P&L
      assert.match(html, /td-result-pill--win[^>]*>WIN</)
      assert.ok(html.includes('+$5.85'))
      assert.ok(html.includes('$0.60'))
      assert.ok(html.includes('+$5.25'))
      assert.ok(html.includes('-$0.20'))
      assert.ok(html.includes('(credit)'))
      assert.ok(html.includes('47 min'))
      assert.ok(html.includes('Price pullback to 200 EMA'))

      // Entry Reason & Exit Reason are completely blank; Key Takeaways is completely blank
      assert.match(html, /data-td-field="entryReason".*?<dd class="td-kv-row__value" aria-label="Entry reason not available"><\/dd>/s)
      assert.match(html, /data-td-field="exitReason".*?<dd class="td-kv-row__value" aria-label="Exit reason not available"><\/dd>/s)
      assert.match(html, /data-td-takeaways="blank"><\/div>/)
      assert.ok(!html.includes('Should not leak into blank Key Takeaways'))

      // Layout structure: 2 internal Trade Information columns (15 fields total) + side-by-side Plan & Outcome
      assert.ok(html.includes('class="td-info-columns"'))
      assert.ok(html.includes('class="td-plan-outcome-grid"'))
      const infoFieldMatches = html.match(/data-td-field="(symbol|assetClass|direction|status|account|entryPrice|exitPrice|quantity|stopLoss|takeProfit|fees|swapFee|openedAt|closedAt|duration)"/g)
      assert.equal(infoFieldMatches?.length, 15)

      // Permanently out of scope: NO Delete or Void controls
      assert.doesNotMatch(html, />\s*Delete\s*</i)
      assert.doesNotMatch(html, />\s*Void\s*</i)
    } finally {
      await close()
    }
  })

  it('renders OPEN trade, missing planned R:R, archived notice, loading, 404, and error/retry states', async () => {
    const { TradeDetailsPage, close } = await loadModules()
    try {
      const openHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          timezone: 'UTC',
          onBackToTrades: () => {},
          initialState: { status: 'ready', trade: makeOpenTrade({ accountArchived: true }) },
        }),
      )
      assert.ok(openHtml.includes('archived and read-only'))
      assert.match(openHtml, /title="Archived accounts are read-only"/)
      assert.match(openHtml, /data-td-card="planned-rr".*?—</s)
      assert.match(openHtml, /data-td-outcome-field="result".*?—</s)
      assert.match(openHtml, /data-td-outcome-field="grossPnl".*?—</s)
      assert.match(openHtml, /data-td-outcome-field="feesAndSwap".*?—</s)
      assert.match(openHtml, /data-td-outcome-field="netPnl".*?—</s)
      assert.match(openHtml, /data-td-outcome-field="rMultiple".*?—</s)

      const loadingHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          initialState: { status: 'loading' },
        }),
      )
      assert.ok(loadingHtml.includes('Loading trade details'))

      const notFoundHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: 'bad-id',
          user: USER,
          onBackToTrades: () => {},
        }),
      )
      assert.ok(notFoundHtml.includes('Trade not found'))
      assert.ok(notFoundHtml.includes('Back to Trades'))

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          initialState: { status: 'error', error: 'Server temporarily unavailable.' },
        }),
      )
      assert.ok(errorHtml.includes('Unable to load trade details'))
      assert.ok(errorHtml.includes('Server temporarily unavailable.'))
      assert.ok(errorHtml.includes('Retry'))
      assert.ok(errorHtml.includes('Back to Trades'))
    } finally {
      await close()
    }
  })

  it('wires TradesTable Eye button cleanly to view callback (no Delete/Void)', async () => {
    const { TradesTable, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: {
            status: 'success',
            data: {
              accountId: ACCOUNT_ID,
              currency: 'USD',
              accountArchived: false,
              period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
              search: null,
              sortBy: 'TRADE_NUMBER',
              sortDir: 'DESC',
              page: 0,
              size: 10,
              totalElements: 1,
              totalPages: 1,
              trades: [makeClosedTrade()],
            },
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
          onViewTrade: () => {},
          onEditTrade: () => {},
        }),
      )
      assert.doesNotMatch(html, /disabled="" aria-label="View trade 38"/)
      assert.doesNotMatch(html, />\s*Delete\s*</i)
      assert.doesNotMatch(html, />\s*Void\s*</i)
    } finally {
      await close()
    }
  })
})
