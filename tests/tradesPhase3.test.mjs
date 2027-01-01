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
    const authRoute = await server.ssrLoadModule('/src/utils/authRoute.ts')
    const tradesFormat = await server.ssrLoadModule('/src/utils/tradesFormat.ts')
    const tradesApi = await server.ssrLoadModule('/src/services/tradesApi.ts')
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')
    const sidebarModule = await server.ssrLoadModule('/src/components/dashboard/DashboardSidebar.tsx')
    const headerModule = await server.ssrLoadModule('/src/components/trades/TradesHeader.tsx')
    const tableModule = await server.ssrLoadModule('/src/components/trades/TradesTable.tsx')

    return {
      authRoute,
      tradesFormat,
      tradesApi,
      authSession: authSession.authSession,
      DashboardSidebar: sidebarModule.DashboardSidebar,
      TradesHeader: headerModule.TradesHeader,
      TradesTable: tableModule.TradesTable,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const TRADE_CLOSED_ID = '22222222-2222-2222-2222-222222222222'
const TRADE_OPEN_ID = '33333333-3333-3333-3333-333333333333'
const TRADE_BE_ID = '44444444-4444-4444-4444-444444444444'

function makeSamplePageResponse(overrides = {}) {
  return {
    accountId: ACCOUNT_ID,
    currency: 'USD',
    accountArchived: false,
    period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
    search: null,
    sortBy: 'TRADE_NUMBER',
    sortDir: 'DESC',
    page: 0,
    size: 10,
    totalElements: 3,
    totalPages: 1,
    trades: [
      {
        id: TRADE_CLOSED_ID,
        tradeNumber: 38,
        instrument: 'EURUSD',
        assetClass: 'FOREX',
        side: 'BUY',
        status: 'CLOSED',
        strategyId: null,
        strategyName: null,
        entryPrice: '1.06862000',
        exitPrice: '1.06890000',
        quantity: '0.25000000',
        stopLoss: '1.06800000',
        takeProfit: '1.06950000',
        fees: '0.8000',
        swapFee: '0.0000',
        plannedRisk: '10.0000',
        grossPnl: '6.0500',
        netPnl: '5.2500',
        rMultiple: '0.5250',
        openedAt: '2026-12-30T08:00:00Z',
        closedAt: '2026-12-30T11:45:00Z',
        tradeDate: '2026-12-30T11:45:00Z',
      },
      {
        id: TRADE_BE_ID,
        tradeNumber: 37,
        instrument: 'US30',
        assetClass: 'INDEX',
        side: 'SELL',
        status: 'CLOSED',
        strategyId: null,
        strategyName: null,
        entryPrice: '49887.40000000',
        exitPrice: '49887.40000000',
        quantity: '0.01000000',
        stopLoss: null,
        takeProfit: null,
        fees: '0.5000',
        swapFee: '-0.5000',
        plannedRisk: '10.0000',
        grossPnl: '0.0000',
        netPnl: '0.0000',
        rMultiple: '0.0000',
        openedAt: '2026-12-29T08:00:00Z',
        closedAt: '2026-12-29T10:00:00Z',
        tradeDate: '2026-12-29T10:00:00Z',
      },
      {
        id: TRADE_OPEN_ID,
        tradeNumber: 36,
        instrument: 'XAUUSD',
        assetClass: 'COMMODITY',
        side: 'BUY',
        status: 'OPEN',
        strategyId: null,
        strategyName: null,
        entryPrice: '2036.12000000',
        exitPrice: null,
        quantity: '0.10000000',
        stopLoss: null,
        takeProfit: null,
        fees: '0.8000',
        swapFee: '0.2000',
        plannedRisk: null,
        grossPnl: null,
        netPnl: null,
        rMultiple: null,
        openedAt: '2026-12-28T09:00:00Z',
        closedAt: null,
        tradeDate: '2026-12-28T09:00:00Z',
      },
    ],
    ...overrides,
  }
}

afterEach(() => {
  restoreEnvironment()
})

describe('Phase 3 routing & sidebar navigation', () => {
  it('resolves /trades as a protected route matching /dashboard rules', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.ROUTE_PATHS.trades, '/trades')
      assert.equal(authRoute.resolveRoute('/trades'), 'trades')
      assert.equal(authRoute.resolveRoute('/trades/'), 'trades')
      assert.equal(authRoute.isProtectedRoute('trades'), true)
      assert.equal(authRoute.isProtectedRoute('dashboard'), true)
      assert.equal(authRoute.isProtectedRoute('landing'), false)

      assert.equal(
        authRoute.resolveProtectedRouteView('trades', {
          status: 'initializing',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'loading',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trades', {
          status: 'authenticated',
          isInitialized: true,
          isAuthenticated: true,
        }),
        'render',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trades', {
          status: 'unauthenticated',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'redirect-landing',
      )
    } finally {
      await close()
    }
  })

  it('activates Trades in sidebar and keeps Dashboard tagline unchanged', async () => {
    const { DashboardSidebar, close } = await loadModules()
    try {
      const tradesHtml = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'trades',
        }),
      )
      assert.match(tradesHtml, /Know your edge\. Trade with discipline\./)
      assert.doesNotMatch(tradesHtml, /Show your edge/)
      assert.match(tradesHtml, /dash-nav-item--active[^>]*aria-current="page"[^>]*>.*?Trades/s)
      assert.doesNotMatch(tradesHtml, /<button[^>]*disabled[^>]*>.*?Dashboard/s)
      assert.doesNotMatch(tradesHtml, /<button[^>]*disabled[^>]*>.*?Trades/s)

      const dashboardHtml = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
        }),
      )
      assert.match(dashboardHtml, /dash-nav-item--active[^>]*aria-current="page"[^>]*>.*?Dashboard/s)
    } finally {
      await close()
    }
  })
})

describe('Phase 3 decimal-safe formatting utilities', () => {
  it('formats entry/exit prices by trimming zeros down to minimum 2 decimals', async () => {
    const { tradesFormat, close } = await loadModules()
    try {
      assert.equal(tradesFormat.formatTradePrice('2036.12000000'), '2,036.12')
      assert.equal(tradesFormat.formatTradePrice('1.06862000'), '1.06862')
      assert.equal(tradesFormat.formatTradePrice('1.27340000'), '1.2734')
      assert.equal(tradesFormat.formatTradePrice('49887.40000000'), '49,887.40')
      assert.equal(tradesFormat.formatTradePrice('100'), '100.00')
      assert.equal(tradesFormat.formatTradePrice('0.00000120'), '0.0000012')
      assert.equal(tradesFormat.formatTradePrice(null), '—')
    } finally {
      await close()
    }
  })

  it('formats AVG R:R using exact BigInt HALF_UP arithmetic', async () => {
    const { tradesFormat, close } = await loadModules()
    try {
      assert.deepEqual(tradesFormat.formatAvgRiskReward('0.5250', 'CLOSED'), {
        display: '+1 : 0.53',
        tone: 'positive',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('-0.2340', 'CLOSED'), {
        display: '-1 : 0.23',
        tone: 'negative',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('-1.1080', 'CLOSED'), {
        display: '-1 : 1.11',
        tone: 'negative',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('1.6160', 'CLOSED'), {
        display: '+1 : 1.62',
        tone: 'positive',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('0.0000', 'CLOSED'), {
        display: '0 : 0',
        tone: 'neutral',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('-0.0010', 'CLOSED'), {
        display: '0 : 0',
        tone: 'neutral',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward(null, 'CLOSED'), {
        display: '—',
        tone: 'muted',
      })
      assert.deepEqual(tradesFormat.formatAvgRiskReward('1.5000', 'OPEN'), {
        display: '—',
        tone: 'muted',
      })
    } finally {
      await close()
    }
  })

  it('formats trade dates in the requested timezone', async () => {
    const { tradesFormat, close } = await loadModules()
    try {
      assert.equal(tradesFormat.formatTradeDate('2026-12-30T11:45:00Z', 'UTC'), 'Dec 30, 2026')
      assert.equal(
        tradesFormat.formatTradeDate('2026-12-01T20:00:00Z', 'Asia/Kolkata'),
        'Dec 2, 2026',
      )
      assert.equal(tradesFormat.formatTradeDate(null), '—')
    } finally {
      await close()
    }
  })
})

describe('Phase 3 tradesApi client & validation', () => {
  it('calls GET /api/v1/trades with expected query params and validates payload', async () => {
    const { tradesApi, authSession, close } = await loadModules()
    let capturedUrl = ''
    let capturedAuth = ''

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedAuth = init?.headers?.Authorization ?? ''
      return new Response(JSON.stringify(makeSamplePageResponse()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      authSession.setSession({
        accessToken: 'jwt-test',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { id: 'u1', firstName: 'Test', lastName: 'User', email: 't@e.com', role: 'USER' },
      })

      const result = await tradesApi.getTrades({
        accountId: ACCOUNT_ID,
        dateRange: 'ALL_TIME',
        timezone: 'UTC',
        sortBy: 'TRADE_NUMBER',
        sortDir: 'DESC',
        page: 0,
        size: 10,
      })

      assert.equal(result.ok, true)
      assert.equal(capturedAuth, 'Bearer jwt-test')
      assert.ok(capturedUrl.startsWith('http://localhost:8080/api/v1/trades?'))
      assert.match(capturedUrl, /accountId=11111111-1111-1111-1111-111111111111/)
      assert.match(capturedUrl, /dateRange=ALL_TIME/)
      assert.match(capturedUrl, /sortBy=TRADE_NUMBER/)
      assert.match(capturedUrl, /sortDir=DESC/)
      assert.match(capturedUrl, /page=0/)
      assert.match(capturedUrl, /size=10/)
    } finally {
      authSession.clearSession()
      await close()
    }
  })

  it('rejects invalid query params client-side and malformed payloads', async () => {
    const { tradesApi, close } = await loadModules()
    let called = false
    globalThis.fetch = async () => {
      called = true
      return new Response(JSON.stringify({ bad: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      const badAccount = await tradesApi.getTrades({ accountId: 'not-a-uuid' })
      assert.equal(badAccount.ok, false)
      assert.equal(badAccount.code, 'VALIDATION_ERROR')
      assert.equal(called, false)

      const badSize = await tradesApi.getTrades({ accountId: ACCOUNT_ID, size: 101 })
      assert.equal(badSize.ok, false)
      assert.equal(badSize.code, 'VALIDATION_ERROR')
      assert.equal(called, false)

      const badCustom = await tradesApi.getTrades({ accountId: ACCOUNT_ID, dateRange: 'CUSTOM' })
      assert.equal(badCustom.ok, false)
      assert.equal(badCustom.code, 'VALIDATION_ERROR')
      assert.equal(called, false)

      const badPayload = await tradesApi.getTrades({ accountId: ACCOUNT_ID })
      assert.equal(badPayload.ok, false)
      assert.equal(badPayload.code, 'INVALID_RESPONSE')
      assert.equal(called, true)
    } finally {
      await close()
    }
  })
})

describe('Phase 3 TradesHeader & TradesTable rendering', () => {
  it('renders Trades title, subtitle, 12 default columns + Actions, and formatted values', async () => {
    const { TradesHeader, TradesTable, close } = await loadModules()
    try {
      const headerHtml = renderToStaticMarkup(
        React.createElement(TradesHeader, {
          user: { id: 'u1', firstName: 'Saurav', lastName: 'Kumar', email: 's@e.com', role: 'USER' },
          accounts: [],
          accountsStatus: 'loading',
          selectedAccountId: null,
          dateRange: 'ALL_TIME',
          timezone: 'UTC',
          appliedCustomRange: null,
          customDateError: null,
          onSelectAccount: () => {},
          onDateRangeChange: () => {},
          onApplyCustomRange: () => true,
          onOpenMobileMenu: () => {},
        }),
      )
      assert.match(headerHtml, />Trades<\/h1>/)
      assert.match(headerHtml, /View, manage, and analyze all your trades\./)

      const tableHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: { status: 'success', data: makeSamplePageResponse(), error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
        }),
      )

      const expectedHeaders = [
        '#',
        'INSTRUMENT',
        'DATE',
        'SIDE',
        'QTY',
        'FEE',
        'SWAP FEE',
        'ENTRY',
        'EXIT',
        'RISK',
        'AVG R:R',
        'NET P&amp;L',
        'ACTIONS',
      ]
      let cursor = 0
      for (const label of expectedHeaders) {
        const idx = tableHtml.indexOf(`>${label}</th>`, cursor)
        assert.ok(idx > -1, `Expected column header "${label}" in order`)
        cursor = idx
      }

      assert.ok(tableHtml.includes('EURUSD'))
      assert.ok(tableHtml.includes('Dec 30, 2026'))
      assert.ok(tableHtml.includes('1.06862'))
      assert.ok(tableHtml.includes('1.0689'))
      assert.ok(tableHtml.includes('+1 : 0.53'))
      assert.ok(tableHtml.includes('+$5.25'))
      assert.ok(tableHtml.includes('49,887.40'))
      assert.ok(tableHtml.includes('-$0.50'))
      assert.ok(tableHtml.includes('0 : 0'))
      assert.ok(tableHtml.includes('2,036.12'))
    } finally {
      await close()
    }
  })

  it('renders loading, empty, awaiting-custom, error, and archived read-only tooltip states', async () => {
    const { TradesTable, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: { status: 'loading', data: null, error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
        }),
      )
      assert.match(loadingHtml, /data-trades-table-status="loading"/)
      assert.match(loadingHtml, /Loading trades/)

      const emptyHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: {
            status: 'success',
            data: makeSamplePageResponse({ trades: [], totalElements: 0, totalPages: 0 }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
        }),
      )
      assert.match(emptyHtml, /data-trades-table-status="empty"/)
      assert.match(emptyHtml, /No trades found/)

      const customHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: { status: 'idle', data: null, error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
          awaitingCustomDates: true,
        }),
      )
      assert.match(customHtml, /data-trades-table-status="awaiting-custom"/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: { status: 'error', data: null, error: 'Server unavailable.' },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
        }),
      )
      assert.match(errorHtml, /data-trades-table-status="error"/)
      assert.match(errorHtml, /Server unavailable\./)

      const archivedHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: {
            status: 'success',
            data: makeSamplePageResponse({ accountArchived: true }),
            error: null,
          },
          currency: 'USD',
          selectedAccountId: ACCOUNT_ID,
          timezone: 'UTC',
          accountArchived: true,
        }),
      )
      assert.match(archivedHtml, /title="Archived accounts are read-only"/)
    } finally {
      await close()
    }
  })
})
