import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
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

async function loadModules(baseUrl = 'http://localhost:8080') {
  if (baseUrl === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = baseUrl
  }

  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const authRoute = await server.ssrLoadModule('/src/utils/authRoute.ts')
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')
    return {
      authRoute,
      orchestrator,
      authSession: authSession.authSession,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createJsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const ACTIVE_ID_1 = '11111111-1111-1111-1111-111111111111'
const ACTIVE_ID_2 = '22222222-2222-2222-2222-222222222222'
const ARCHIVED_ID = '33333333-3333-3333-3333-333333333333'

const ARCHIVED_ACCOUNT = {
  id: ARCHIVED_ID,
  name: 'Archived Paper',
  broker: null,
  accountType: 'PAPER',
  currency: 'USD',
  initialBalance: '10000.0000',
  archived: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-06-01T00:00:00Z',
}

const ACTIVE_ACCOUNT_1 = {
  id: ACTIVE_ID_1,
  name: 'IBKR Margin',
  broker: 'Interactive Brokers',
  accountType: 'LIVE',
  currency: 'USD',
  initialBalance: '25000.0000',
  archived: false,
  createdAt: '2026-07-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
}

const ACTIVE_ACCOUNT_2 = {
  id: ACTIVE_ID_2,
  name: 'Funded Eval',
  broker: 'Apex',
  accountType: 'FUNDED',
  currency: 'EUR',
  initialBalance: '50000.0000',
  archived: false,
  createdAt: '2026-08-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
}

function makeSummary(accountId, overrides = {}) {
  return {
    accountId,
    currency: 'USD',
    period: { dateRange: 'TODAY', timezone: 'UTC', from: '2026-12-29', to: '2026-12-29' },
    netPnl: '125.5000',
    grossPnl: '130.0000',
    totalFees: '4.5000',
    totalSwapFees: '0.0000',
    winRate: '50.0000',
    riskRewardRatio: '1.5000',
    profitFactor: '1.8000',
    profitFactorInfinite: false,
    totalTrades: 5,
    totalClosedTrades: 4,
    openTradesCount: 1,
    performance: {
      startingBalance: '25000.0000',
      endingBalance: '25125.5000',
      expectancy: '31.3750',
      returnPercent: '0.5020',
      maxDrawdownAmount: '40.0000',
      maxDrawdownPercent: '0.1600',
    },
    ...overrides,
  }
}

function makeCurve(accountId, points = []) {
  return {
    accountId,
    currency: 'USD',
    period: { dateRange: 'TODAY', timezone: 'UTC', from: '2026-12-29', to: '2026-12-29' },
    startingBalance: '25000.0000',
    endingBalance: '25125.5000',
    points,
  }
}

function makeTradePnlCurve(accountId, trades = []) {
  return {
    accountId,
    currency: 'USD',
    period: { dateRange: 'TODAY', timezone: 'UTC', from: '2026-12-29', to: '2026-12-29' },
    trades,
  }
}

function makeOutcomes(accountId, overrides = {}) {
  return {
    accountId,
    currency: 'USD',
    period: { dateRange: 'TODAY', timezone: 'UTC', from: '2026-12-29', to: '2026-12-29' },
    totalClosedTrades: 4,
    wins: 2,
    losses: 2,
    breakEven: 0,
    winPercent: '50.0000',
    lossPercent: '50.0000',
    breakEvenPercent: '0.0000',
    averageWin: '150.0000',
    averageLoss: '-87.2500',
    grossProfit: '300.0000',
    grossLoss: '174.5000',
    ...overrides,
  }
}

function makeRecentTrades(accountId, trades = []) {
  return {
    accountId,
    currency: 'USD',
    trades,
  }
}

async function flushMicrotasks() {
  await new Promise((resolve) => setTimeout(resolve, 15))
}

describe('protected dashboard routing', () => {
  it('resolves landing, login, signup, dashboard, and unknown paths accurately', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.resolveRoute('/'), 'landing')
      assert.equal(authRoute.resolveRoute('/login'), 'login')
      assert.equal(authRoute.resolveRoute('/login/'), 'login')
      assert.equal(authRoute.resolveRoute('/signup'), 'signup')
      assert.equal(authRoute.resolveRoute('/dashboard'), 'dashboard')
      assert.equal(authRoute.resolveRoute('/dashboard///'), 'dashboard')
      assert.equal(authRoute.resolveRoute('/unknown-path'), 'landing')
    } finally {
      await close()
    }
  })

  it('guards /dashboard across initializing, unauthenticated, error, and authenticated states', async () => {
    const { authRoute, close } = await loadModules()
    try {
      // Public routes always render directly
      assert.equal(
        authRoute.resolveProtectedRouteView('landing', {
          status: 'initializing',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'render',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('login', {
          status: 'unauthenticated',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'render',
      )

      // Session restoration in progress must wait in loading (no premature flash)
      assert.equal(
        authRoute.resolveProtectedRouteView('dashboard', {
          status: 'idle',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'loading',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('dashboard', {
          status: 'initializing',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'loading',
      )

      // Unauthenticated or restoration error silently redirects to landing
      assert.equal(
        authRoute.resolveProtectedRouteView('dashboard', {
          status: 'unauthenticated',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'redirect-landing',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('dashboard', {
          status: 'error',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'redirect-landing',
      )

      // Authenticated user can access /dashboard
      assert.equal(
        authRoute.resolveProtectedRouteView('dashboard', {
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
})

describe('dashboard account selection and orchestration', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('selects first active account, falls back to archived, and handles empty list', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      assert.equal(
        orchestrator.selectDefaultAccountId([ARCHIVED_ACCOUNT, ACTIVE_ACCOUNT_1, ACTIVE_ACCOUNT_2]),
        ACTIVE_ID_1,
      )
      assert.equal(orchestrator.selectDefaultAccountId([ARCHIVED_ACCOUNT]), ARCHIVED_ID)
      assert.equal(orchestrator.selectDefaultAccountId([]), null)
    } finally {
      await close()
    }
  })

  it('validates custom date bounds without timezone math', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      assert.ok(orchestrator.validateCustomDateBounds('', '2026-12-20'))
      assert.ok(orchestrator.validateCustomDateBounds('2026-02-30', '2026-03-01'))
      assert.ok(orchestrator.validateCustomDateBounds('2026-12-25', '2026-12-10'))
      assert.equal(orchestrator.validateCustomDateBounds('2024-02-29', '2024-03-01'), null)
      assert.equal(orchestrator.validateCustomDateBounds('2026-12-01', '2026-12-29'), null)
    } finally {
      await close()
    }
  })

  it('loads accounts before calling dashboard APIs and skips dashboard calls on empty accounts or account error', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      // Empty account list
      let dashboardCalls = 0
      const emptyInstance = orchestrator.createDashboardOrchestrator(() => {}, {
        getTradingAccounts: async () => ({ ok: true, status: 200, data: { accounts: [] } }),
        getSummary: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeSummary(ACTIVE_ID_1) }
        },
        getPnlCurve: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeCurve(ACTIVE_ID_1) }
        },
        getTradePnlCurve: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeTradePnlCurve(ACTIVE_ID_1) }
        },
        getTradeOutcomes: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeOutcomes(ACTIVE_ID_1) }
        },
        getRecentTrades: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeRecentTrades(ACTIVE_ID_1) }
        },
      })

      await emptyInstance.loadAccounts()
      assert.equal(dashboardCalls, 0)
      assert.equal(emptyInstance.getState().selectedAccountId, null)
      assert.equal(
        orchestrator.computeDashboardEmptyStates(emptyInstance.getState()).noAccounts,
        true,
      )

      // Account loading error
      const errorInstance = orchestrator.createDashboardOrchestrator(() => {}, {
        getTradingAccounts: async () => ({
          ok: false,
          code: 'SERVER_ERROR',
          status: 500,
          message: 'Something went wrong on the server. Please try again later.',
        }),
        getSummary: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeSummary(ACTIVE_ID_1) }
        },
        getPnlCurve: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeCurve(ACTIVE_ID_1) }
        },
        getTradePnlCurve: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeTradePnlCurve(ACTIVE_ID_1) }
        },
        getTradeOutcomes: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeOutcomes(ACTIVE_ID_1) }
        },
        getRecentTrades: async () => {
          dashboardCalls += 1
          return { ok: true, status: 200, data: makeRecentTrades(ACTIVE_ID_1) }
        },
      })

      await errorInstance.loadAccounts()
      assert.equal(dashboardCalls, 0)
      assert.equal(errorInstance.getState().accountsStatus, 'error')
      assert.match(errorInstance.getState().accountsError ?? '', /something went wrong/i)
    } finally {
      await close()
    }
  })

  it('reloads all 4 resources on account change and only 3 period resources on date/timezone change', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      const log = []
      const instance = orchestrator.createDashboardOrchestrator(() => {}, {
        getTradingAccounts: async () => {
          log.push({ type: 'accounts' })
          return {
            ok: true,
            status: 200,
            data: { accounts: [ARCHIVED_ACCOUNT, ACTIVE_ACCOUNT_1, ACTIVE_ACCOUNT_2] },
          }
        },
        getSummary: async (params) => {
          log.push({ type: 'summary', params })
          return { ok: true, status: 200, data: makeSummary(params.accountId) }
        },
        getPnlCurve: async (params) => {
          log.push({ type: 'pnlCurve', params })
          return { ok: true, status: 200, data: makeCurve(params.accountId) }
        },
        getTradePnlCurve: async (params) => {
          log.push({ type: 'tradePnlCurve', params })
          return { ok: true, status: 200, data: makeTradePnlCurve(params.accountId) }
        },
        getTradeOutcomes: async (params) => {
          log.push({ type: 'tradeOutcomes', params })
          return { ok: true, status: 200, data: makeOutcomes(params.accountId) }
        },
        getRecentTrades: async (accountId) => {
          log.push({ type: 'recentTrades', accountId })
          return { ok: true, status: 200, data: makeRecentTrades(accountId) }
        },
      })

      await instance.loadAccounts()
      assert.equal(instance.getState().selectedAccountId, ACTIVE_ID_1)
      assert.equal(log[0].type, 'accounts')
      assert.equal(log.length, 6)
      assert.deepEqual(
        log.slice(1).map((e) => e.params?.dateRange ?? 'NO_DATE'),
        ['ALL_TIME', 'ALL_TIME', 'ALL_TIME', 'ALL_TIME', 'NO_DATE'],
      )
      assert.deepEqual(
        log.slice(1, 5).map((e) => e.params?.timezone),
        ['UTC', 'UTC', 'UTC', 'UTC'],
      )

      // Date range change reloads summary, pnlCurve, tradePnlCurve, tradeOutcomes ONLY
      log.length = 0
      instance.setDateRange('LAST_30_DAYS')
      await flushMicrotasks()
      assert.deepEqual(
        log.map((e) => e.type).sort(),
        ['pnlCurve', 'summary', 'tradeOutcomes', 'tradePnlCurve'],
      )
      assert.ok(log.every((e) => e.params.dateRange === 'LAST_30_DAYS'))

      // Switching to CUSTOM waits for valid dates (no API call yet)
      log.length = 0
      instance.setDateRange('CUSTOM')
      await flushMicrotasks()
      assert.equal(log.length, 0)
      assert.equal(instance.getState().summary.status, 'idle')

      // Invalid custom dates rejected before calling APIs
      assert.equal(instance.applyCustomDateRange('2026-12-20', '2026-12-01'), false)
      assert.ok(instance.getState().customDateError)
      assert.equal(log.length, 0)

      // Valid custom dates call only 4 period endpoints
      assert.equal(instance.applyCustomDateRange('2026-12-01', '2026-12-20'), true)
      await flushMicrotasks()
      assert.deepEqual(
        log.map((e) => e.type).sort(),
        ['pnlCurve', 'summary', 'tradeOutcomes', 'tradePnlCurve'],
      )
      assert.ok(
        log.every(
          (e) =>
            e.params.dateRange === 'CUSTOM' &&
            e.params.fromDate === '2026-12-01' &&
            e.params.toDate === '2026-12-20',
        ),
      )

      // Timezone change reloads only 4 period endpoints
      log.length = 0
      instance.setTimezone('Asia/Kolkata')
      await flushMicrotasks()
      assert.deepEqual(
        log.map((e) => e.type).sort(),
        ['pnlCurve', 'summary', 'tradeOutcomes', 'tradePnlCurve'],
      )
      assert.ok(log.every((e) => e.params.timezone === 'Asia/Kolkata'))

      // Unknown account ID is ignored
      log.length = 0
      instance.selectAccount('99999999-9999-9999-9999-999999999999')
      await flushMicrotasks()
      assert.equal(log.length, 0)
      assert.equal(instance.getState().selectedAccountId, ACTIVE_ID_1)

      // Switching to archived account is allowed and reloads all 5 dashboard resources
      log.length = 0
      instance.selectAccount(ARCHIVED_ID)
      await flushMicrotasks()
      assert.equal(instance.getState().selectedAccountId, ARCHIVED_ID)
      assert.deepEqual(
        log.map((e) => e.type).sort(),
        ['pnlCurve', 'recentTrades', 'summary', 'tradeOutcomes', 'tradePnlCurve'],
      )
      assert.equal(log.find((e) => e.type === 'recentTrades').accountId, ARCHIVED_ID)
    } finally {
      await close()
    }
  })

  it('aborts superseded requests and ignores stale responses on rapid account/date changes', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      const pendingSummaries = new Map()
      const abortedSignals = []

      const instance = orchestrator.createDashboardOrchestrator(() => {}, {
        getTradingAccounts: async () => ({
          ok: true,
          status: 200,
          data: { accounts: [ACTIVE_ACCOUNT_1, ACTIVE_ACCOUNT_2] },
        }),
        getSummary: async (params, options) => {
          const key = `${params.accountId}:${params.dateRange}`
          options?.signal?.addEventListener('abort', () => abortedSignals.push(key))
          return new Promise((resolve) => {
            pendingSummaries.set(key, resolve)
          })
        },
        getPnlCurve: async (params) => ({
          ok: true,
          status: 200,
          data: makeCurve(params.accountId),
        }),
        getTradePnlCurve: async (params) => ({
          ok: true,
          status: 200,
          data: makeTradePnlCurve(params.accountId),
        }),
        getTradeOutcomes: async (params) => ({
          ok: true,
          status: 200,
          data: makeOutcomes(params.accountId),
        }),
        getRecentTrades: async (accountId) => ({
          ok: true,
          status: 200,
          data: makeRecentTrades(accountId),
        }),
      })

      const initialLoad = instance.loadAccounts()
      await flushMicrotasks()

      // Switch account before first summary finishes
      instance.selectAccount(ACTIVE_ID_2)
      await flushMicrotasks()

      assert.ok(abortedSignals.includes(`${ACTIVE_ID_1}:ALL_TIME`))

      // Resolve account 2 first, then stale account 1 late
      pendingSummaries.get(`${ACTIVE_ID_2}:ALL_TIME`)({
        ok: true,
        status: 200,
        data: makeSummary(ACTIVE_ID_2, { netPnl: '999.0000' }),
      })
      await flushMicrotasks()

      pendingSummaries.get(`${ACTIVE_ID_1}:ALL_TIME`)({
        ok: true,
        status: 200,
        data: makeSummary(ACTIVE_ID_1, { netPnl: '-500.0000' }),
      })
      await initialLoad
      await flushMicrotasks()

      // Latest account 2 data must remain intact
      assert.equal(instance.getState().summary.data?.accountId, ACTIVE_ID_2)
      assert.equal(instance.getState().summary.data?.netPnl, '999.0000')

      // Dispose cancels active requests
      instance.setDateRange('LAST_7_DAYS')
      await flushMicrotasks()
      instance.dispose()
      assert.ok(abortedSignals.includes(`${ACTIVE_ID_2}:LAST_7_DAYS`))
    } finally {
      await close()
    }
  })

  it('deduplicates error messages, detects empty states, and calls real services without date params on recent trades', async () => {
    const requestedUrls = []
    globalThis.fetch = async (url) => {
      const parsed = new URL(String(url))
      requestedUrls.push(parsed)

      if (parsed.pathname === '/api/v1/trading-accounts') {
        return createJsonResponse(200, { accounts: [ARCHIVED_ACCOUNT] })
      }
      if (parsed.pathname === '/api/v1/dashboard/summary') {
        return createJsonResponse(
          200,
          makeSummary(ARCHIVED_ID, {
            netPnl: '0.0000',
            winRate: null,
            riskRewardRatio: null,
            profitFactor: null,
            totalClosedTrades: 0,
          }),
        )
      }
      if (parsed.pathname === '/api/v1/dashboard/pnl-curve') {
        return createJsonResponse(200, makeCurve(ARCHIVED_ID, []))
      }
      if (parsed.pathname === '/api/v1/dashboard/trade-pnl-curve') {
        return createJsonResponse(200, makeTradePnlCurve(ARCHIVED_ID, []))
      }
      if (parsed.pathname === '/api/v1/dashboard/trade-outcomes') {
        return createJsonResponse(
          200,
          makeOutcomes(ARCHIVED_ID, {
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
        )
      }
      return createJsonResponse(200, makeRecentTrades(ARCHIVED_ID, []))
    }

    const { orchestrator, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession({
        accessToken: 'token-123',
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

      const instance = orchestrator.createDashboardOrchestrator(() => {})
      await instance.loadAccounts()

      const state = instance.getState()
      assert.equal(state.selectedAccountId, ARCHIVED_ID)
      assert.equal(state.summary.data?.netPnl, '0.0000')

      const empty = orchestrator.computeDashboardEmptyStates(state)
      assert.equal(empty.noAccounts, false)
      assert.equal(empty.onlyArchivedAccounts, true)
      assert.equal(empty.noTradesInPeriod, true)
      assert.equal(empty.emptyPnlPoints, true)
      assert.equal(empty.emptyTradePnlCurve, true)
      assert.equal(empty.emptyRecentTrades, true)
      assert.equal(empty.hasNullKpis, true)

      const recentUrl = requestedUrls.find(
        (u) => u.pathname === '/api/v1/dashboard/recent-trades',
      )
      assert.ok(recentUrl)
      assert.deepEqual(Array.from(recentUrl.searchParams.keys()), ['accountId'])
      assert.equal(recentUrl.searchParams.get('accountId'), ARCHIVED_ID)

      assert.deepEqual(
        orchestrator.dedupeErrorMessages(['Server error.', 'Server error.', null, 'Network issue.']),
        ['Server error.', 'Network issue.'],
      )
    } finally {
      await close()
    }
  })
})
