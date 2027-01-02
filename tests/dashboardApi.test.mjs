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

async function loadModules(baseUrl) {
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
    const apiClientModule = await server.ssrLoadModule('/src/services/apiClient.ts')
    const authServiceModule = await server.ssrLoadModule('/src/services/authService.ts')
    const authSessionModule = await server.ssrLoadModule('/src/services/authSession.ts')
    const tradingAccountModule = await server.ssrLoadModule('/src/services/tradingAccountApi.ts')
    const dashboardModule = await server.ssrLoadModule('/src/services/dashboardApi.ts')

    return {
      apiClient: apiClientModule.apiClient,
      setApiRefreshHandler: apiClientModule.setApiRefreshHandler,
      authService: authServiceModule.authService,
      authSession: authSessionModule.authSession,
      tradingAccountApi: tradingAccountModule.tradingAccountApi,
      dashboardApi: dashboardModule.dashboardApi,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createJsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  })
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const ARCHIVED_ACCOUNT_ID = '22222222-2222-2222-2222-222222222222'

const SAMPLE_USER = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  firstName: 'Alex',
  lastName: 'Trader',
  email: 'alex@example.com',
  role: 'USER',
}

const INITIAL_SESSION = {
  accessToken: 'initial-access-token',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: SAMPLE_USER,
}

const REFRESHED_SESSION = {
  accessToken: 'refreshed-access-token',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: SAMPLE_USER,
}

const DIFFERENT_LOGIN_SESSION = {
  accessToken: 'manual-login-access-token',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: {
    ...SAMPLE_USER,
    id: '660e8400-e29b-41d4-a716-446655440000',
    email: 'other@example.com',
  },
}

const SAMPLE_ACCOUNTS_RESPONSE = {
  accounts: [
    {
      id: ACCOUNT_ID,
      name: 'Interactive Brokers Margin',
      broker: 'Interactive Brokers',
      accountType: 'LIVE',
      currency: 'USD',
      initialBalance: '25000.0000',
      archived: false,
      createdAt: '2026-10-01T12:00:00Z',
      updatedAt: '2026-10-01T12:00:00Z',
    },
    {
      id: ARCHIVED_ACCOUNT_ID,
      name: 'Old Paper Account',
      broker: null,
      accountType: 'PAPER',
      currency: 'USD',
      initialBalance: '10000.0000',
      archived: true,
      createdAt: '2026-01-15T08:00:00Z',
      updatedAt: '2026-09-30T18:00:00Z',
    },
  ],
}

const SAMPLE_PERIOD = {
  dateRange: 'LAST_30_DAYS',
  timezone: 'UTC',
  from: '2026-11-30T00:00:00Z',
  to: '2026-12-29T00:00:00Z',
}

const SAMPLE_SUMMARY_RESPONSE = {
  accountId: ACCOUNT_ID,
  currency: 'USD',
  period: SAMPLE_PERIOD,
  netPnl: '1240.5000',
  grossPnl: '1290.5000',
  totalFees: '50.0000',
  totalSwapFees: '0.0000',
  winRate: '66.6700',
  riskRewardRatio: '1.8500',
  profitFactor: '2.4500',
  profitFactorInfinite: false,
  totalTrades: 14,
  totalClosedTrades: 12,
  openTradesCount: 2,
  performance: {
    startingBalance: '25000.0000',
    endingBalance: '26240.5000',
    expectancy: '103.3750',
    returnPercent: '4.9620',
    maxDrawdownAmount: '320.0000',
    maxDrawdownPercent: '1.2500',
  },
}

const SAMPLE_PNL_CURVE_RESPONSE = {
  accountId: ACCOUNT_ID,
  currency: 'USD',
  period: SAMPLE_PERIOD,
  startingBalance: '25000.0000',
  endingBalance: '26240.5000',
  points: [
    {
      date: '2026-12-01',
      tradeCount: 2,
      dailyNetPnl: '450.2500',
      cumulativeNetPnl: '450.2500',
      equity: '25450.2500',
    },
    {
      date: '2026-12-02',
      tradeCount: 1,
      dailyNetPnl: '-120.0000',
      cumulativeNetPnl: '330.2500',
      equity: '25330.2500',
    },
  ],
}

const SAMPLE_TRADE_OUTCOMES_RESPONSE = {
  accountId: ACCOUNT_ID,
  currency: 'USD',
  period: SAMPLE_PERIOD,
  totalClosedTrades: 12,
  wins: 8,
  losses: 3,
  breakEven: 1,
  winPercent: '66.6700',
  lossPercent: '25.0000',
  breakEvenPercent: '8.3300',
  averageWin: '260.0000',
  averageLoss: '-140.5000',
  grossProfit: '2080.0000',
  grossLoss: '421.5000',
}

const SAMPLE_TRADE_PNL_CURVE_RESPONSE = {
  accountId: ACCOUNT_ID,
  currency: 'USD',
  period: SAMPLE_PERIOD,
  trades: [
    {
      id: '33333333-3333-3333-3333-333333333333',
      instrument: 'EURUSD',
      netPnl: '-15.0000',
      closedAt: '2026-12-01T10:30:00Z',
    },
    {
      id: '44444444-4444-4444-4444-444444444444',
      instrument: 'AAPL',
      netPnl: '120.5000',
      closedAt: '2026-12-02T15:00:00Z',
    },
  ],
}

const SAMPLE_RECENT_TRADES_RESPONSE = {
  accountId: ACCOUNT_ID,
  currency: 'USD',
  trades: [
    {
      id: '33333333-3333-3333-3333-333333333333',
      tradeNumber: 1,
      instrument: 'AAPL',
      assetClass: 'STOCK',
      side: 'BUY',
      status: 'CLOSED',
      strategyId: '44444444-4444-4444-4444-444444444444',
      strategyName: 'Breakout',
      entryPrice: '185.25000000',
      exitPrice: '190.75000000',
      quantity: '100.00000000',
      fees: '2.5000',
      swapFee: '0.0000',
      plannedRisk: '100.0000',
      netPnl: '547.5000',
      rMultiple: '2.1900',
      openedAt: '2026-12-20T14:30:00Z',
      closedAt: '2026-12-20T18:45:00Z',
    },
    {
      id: '55555555-5555-5555-5555-555555555555',
      tradeNumber: 2,
      instrument: 'BTCUSD',
      assetClass: 'CRYPTO',
      side: 'SELL',
      status: 'OPEN',
      strategyId: null,
      strategyName: null,
      entryPrice: '98500.00000000',
      exitPrice: null,
      quantity: '0.25000000',
      fees: '12.0000',
      swapFee: '-1.2500',
      plannedRisk: null,
      netPnl: null,
      rMultiple: null,
      openedAt: '2026-12-28T09:00:00Z',
      closedAt: null,
    },
  ],
}

describe('apiClient shared HTTP client', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('normalizes base URL, sends Bearer Authorization header and credentials include', async () => {
    let capturedUrl
    let capturedInit
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedInit = init
      return createJsonResponse(200, { ok: true })
    }

    const { apiClient, authSession, close } = await loadModules('http://localhost:8080///')
    try {
      authSession.setSession(INITIAL_SESSION)
      const result = await apiClient.get('/api/v1/trading-accounts', {
        headers: {
          Authorization: 'Bearer spoofed-token',
          'X-Trace': 'trace-1',
        },
      })

      assert.equal(result.ok, true)
      assert.equal(result.status, 200)
      assert.deepEqual(result.data, { ok: true })
      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/trading-accounts')
      assert.equal(capturedInit.method, 'GET')
      assert.equal(capturedInit.credentials, 'include')
      assert.equal(capturedInit.headers.Authorization, 'Bearer initial-access-token')
      assert.equal(capturedInit.headers.Accept, 'application/json')
      assert.equal(capturedInit.headers['X-Trace'], 'trace-1')
    } finally {
      await close()
    }
  })

  it('returns NOT_CONFIGURED when VITE_API_BASE_URL is missing or invalid', async () => {
    const missing = await loadModules(undefined)
    try {
      const result = await missing.apiClient.get('/api/v1/trading-accounts')
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
    } finally {
      await missing.close()
    }

    const invalid = await loadModules('ftp://example.com')
    try {
      const result = await invalid.apiClient.get('/api/v1/trading-accounts')
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
    } finally {
      await invalid.close()
    }
  })

  it('handles HTTP 204 without attempting to parse JSON', async () => {
    globalThis.fetch = async () => new Response(null, { status: 204 })

    const { apiClient, close } = await loadModules('http://localhost:8080')
    try {
      const result = await apiClient.get('/api/v1/test-empty')
      assert.equal(result.ok, true)
      assert.equal(result.status, 204)
      assert.equal(result.data, undefined)
    } finally {
      await close()
    }
  })

  it('returns INVALID_RESPONSE on malformed JSON body', async () => {
    globalThis.fetch = async () =>
      new Response('{not-valid-json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    const { apiClient, close } = await loadModules('http://localhost:8080')
    try {
      const result = await apiClient.get('/api/v1/trading-accounts')
      assert.equal(result.ok, false)
      assert.equal(result.code, 'INVALID_RESPONSE')
      assert.equal(result.status, 200)
    } finally {
      await close()
    }
  })

  it('handles network errors gracefully', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }

    const { apiClient, close } = await loadModules('http://localhost:8080')
    try {
      const result = await apiClient.get('/api/v1/trading-accounts')
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NETWORK_ERROR')
    } finally {
      await close()
    }
  })

  it('parses standard API error envelope safely and scrubs stack traces on 500', async () => {
    const { apiClient, close } = await loadModules('http://localhost:8080')
    try {
      globalThis.fetch = async () =>
        createJsonResponse(400, {
          timestamp: '2026-12-29T00:00:00Z',
          status: 400,
          error: 'Bad Request',
          message: 'Invalid date range parameters.',
          path: '/api/v1/dashboard/summary',
          fieldErrors: [{ field: 'fromDate', message: 'Must be YYYY-MM-DD' }],
        })

      const badRequest = await apiClient.get('/api/v1/dashboard/summary')
      assert.equal(badRequest.ok, false)
      assert.equal(badRequest.code, 'VALIDATION_ERROR')
      assert.equal(badRequest.status, 400)
      assert.equal(badRequest.error, 'Bad Request')
      assert.equal(badRequest.path, '/api/v1/dashboard/summary')
      assert.equal(badRequest.message, 'Invalid date range parameters.')
      assert.deepEqual(badRequest.fieldErrors, [
        { field: 'fromDate', message: 'Must be YYYY-MM-DD' },
      ])

      globalThis.fetch = async () =>
        createJsonResponse(
          429,
          { message: 'Rate limit exceeded' },
          { 'Retry-After': '30' },
        )

      const limited = await apiClient.get('/api/v1/dashboard/summary')
      assert.equal(limited.ok, false)
      assert.equal(limited.code, 'RATE_LIMITED')
      assert.equal(limited.status, 429)
      assert.equal(limited.retryAfterSeconds, 30)

      globalThis.fetch = async () =>
        createJsonResponse(500, {
          timestamp: '2026-12-29T00:00:00Z',
          status: 500,
          error: 'Internal Server Error',
          message: 'org.springframework.dao.DataAccessException: secret sql\n\tat Foo.bar',
          path: '/api/v1/dashboard/summary',
        })

      const serverError = await apiClient.get('/api/v1/dashboard/summary')
      assert.equal(serverError.ok, false)
      assert.equal(serverError.code, 'SERVER_ERROR')
      assert.equal(serverError.status, 500)
      assert.doesNotMatch(serverError.message, /springframework|secret sql|Foo\.bar/i)
    } finally {
      await close()
    }
  })

  it('supports AbortSignal and returns ABORTED instead of NETWORK_ERROR', async () => {
    const controller = new AbortController()
    globalThis.fetch = async (_url, init) => {
      assert.equal(init.signal, controller.signal)
      controller.abort()
      const err = new Error('The operation was aborted.')
      err.name = 'AbortError'
      throw err
    }

    const { apiClient, close } = await loadModules('http://localhost:8080')
    try {
      const result = await apiClient.get('/api/v1/trading-accounts', {
        signal: controller.signal,
      })
      assert.equal(result.ok, false)
      assert.equal(result.code, 'ABORTED')
    } finally {
      await close()
    }
  })

  it('refreshes on 401 and retries original request exactly once with new access token', async () => {
    const calls = []
    globalThis.fetch = async (url, init) => {
      const urlStr = String(url)
      calls.push({ url: urlStr, auth: init?.headers?.Authorization ?? null })

      if (urlStr.endsWith('/api/v1/auth/refresh')) {
        return createJsonResponse(200, REFRESHED_SESSION)
      }

      if (init?.headers?.Authorization === 'Bearer initial-access-token') {
        return createJsonResponse(401, {
          timestamp: '2026-12-29T00:00:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'Access token expired.',
          path: '/api/v1/trading-accounts',
        })
      }

      if (init?.headers?.Authorization === 'Bearer refreshed-access-token') {
        return createJsonResponse(200, SAMPLE_ACCOUNTS_RESPONSE)
      }

      return createJsonResponse(500, { message: 'Unexpected call' })
    }

    const { apiClient, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)
      const result = await apiClient.get('/api/v1/trading-accounts')

      assert.equal(result.ok, true)
      assert.equal(result.status, 200)
      assert.deepEqual(result.data, SAMPLE_ACCOUNTS_RESPONSE)
      assert.equal(authSession.getAccessToken(), 'refreshed-access-token')
      assert.deepEqual(calls, [
        {
          url: 'http://localhost:8080/api/v1/trading-accounts',
          auth: 'Bearer initial-access-token',
        },
        {
          url: 'http://localhost:8080/api/v1/auth/refresh',
          auth: null,
        },
        {
          url: 'http://localhost:8080/api/v1/trading-accounts',
          auth: 'Bearer refreshed-access-token',
        },
      ])
    } finally {
      await close()
    }
  })

  it('deduplicates concurrent 401 responses into a single refresh operation', async () => {
    let refreshCalls = 0
    let resolveRefresh

    globalThis.fetch = async (url, init) => {
      const urlStr = String(url)
      if (urlStr.endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1
        return new Promise((resolve) => {
          resolveRefresh = () => resolve(createJsonResponse(200, REFRESHED_SESSION))
        })
      }

      if (init?.headers?.Authorization === 'Bearer initial-access-token') {
        return createJsonResponse(401, { message: 'Expired access token.' })
      }

      if (urlStr.includes('/summary')) {
        return createJsonResponse(200, SAMPLE_SUMMARY_RESPONSE)
      }
      if (urlStr.includes('/pnl-curve')) {
        return createJsonResponse(200, SAMPLE_PNL_CURVE_RESPONSE)
      }
      return createJsonResponse(200, SAMPLE_TRADE_OUTCOMES_RESPONSE)
    }

    const { dashboardApi, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)

      const p1 = dashboardApi.getSummary({ accountId: ACCOUNT_ID })
      const p2 = dashboardApi.getPnlCurve({ accountId: ACCOUNT_ID })
      const p3 = dashboardApi.getTradeOutcomes({ accountId: ACCOUNT_ID })

      // Wait briefly so all three initial requests receive 401 and enter refresh
      await new Promise((resolve) => setTimeout(resolve, 25))
      assert.equal(refreshCalls, 1)

      resolveRefresh()
      const [r1, r2, r3] = await Promise.all([p1, p2, p3])

      assert.equal(refreshCalls, 1)
      assert.equal(r1.ok, true)
      assert.equal(r2.ok, true)
      assert.equal(r3.ok, true)
    } finally {
      await close()
    }
  })

  it('does not retry infinitely when refresh fails or retry also returns 401', async () => {
    let refreshCalls = 0
    let resourceCalls = 0
    globalThis.fetch = async (url) => {
      if (String(url).endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1
        return createJsonResponse(401, { message: 'Refresh token revoked.' })
      }
      resourceCalls += 1
      return createJsonResponse(401, { message: 'Access token expired.' })
    }

    const { apiClient, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)
      const failResult = await apiClient.get('/api/v1/trading-accounts')
      assert.equal(failResult.ok, false)
      assert.equal(failResult.code, 'UNAUTHORIZED')
      assert.equal(failResult.status, 401)
      assert.equal(refreshCalls, 1)
      assert.equal(resourceCalls, 1)
      assert.equal(authSession.getState().isAuthenticated, false)

      // Now simulate refresh succeeding, but retried request STILL returns 401
      refreshCalls = 0
      resourceCalls = 0
      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/refresh')) {
          refreshCalls += 1
          return createJsonResponse(200, REFRESHED_SESSION)
        }
        resourceCalls += 1
        return createJsonResponse(401, { message: 'Still unauthorized.' })
      }

      authSession.setSession(INITIAL_SESSION)
      const retryFailResult = await apiClient.get('/api/v1/trading-accounts')
      assert.equal(retryFailResult.ok, false)
      assert.equal(retryFailResult.code, 'UNAUTHORIZED')
      assert.equal(retryFailResult.status, 401)
      assert.equal(refreshCalls, 1)
      assert.equal(resourceCalls, 2)
    } finally {
      await close()
    }
  })

  it('never recursively retries the refresh endpoint path', async () => {
    let refreshHandlerCalls = 0
    globalThis.fetch = async () => createJsonResponse(401, { message: 'Unauthorized.' })

    const { apiClient, setApiRefreshHandler, close } = await loadModules('http://localhost:8080')
    try {
      setApiRefreshHandler(async () => {
        refreshHandlerCalls += 1
        return { ok: true, data: REFRESHED_SESSION }
      })

      const result = await apiClient.get('/api/v1/auth/refresh')
      assert.equal(result.ok, false)
      assert.equal(result.code, 'UNAUTHORIZED')
      assert.equal(refreshHandlerCalls, 0)
    } finally {
      await close()
    }
  })

  it('does not overwrite or clear a newer login session on stale 401 responses', async () => {
    let resolveStaleResource
    let refreshCalls = 0

    globalThis.fetch = async (url) => {
      if (String(url).endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1
        return createJsonResponse(401, { message: 'Expired cookie.' })
      }
      return new Promise((resolve) => {
        resolveStaleResource = () =>
          resolve(createJsonResponse(401, { message: 'Old token rejected.' }))
      })
    }

    const { apiClient, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)
      const stalePromise = apiClient.get('/api/v1/trading-accounts')

      // Newer manual login completes before stale 401 arrives
      authSession.setSession(DIFFERENT_LOGIN_SESSION)

      resolveStaleResource()
      const staleResult = await stalePromise

      assert.equal(staleResult.ok, false)
      assert.equal(staleResult.code, 'UNAUTHORIZED')
      assert.equal(refreshCalls, 0)
      assert.equal(authSession.getState().isAuthenticated, true)
      assert.equal(authSession.getAccessToken(), DIFFERENT_LOGIN_SESSION.accessToken)
    } finally {
      await close()
    }
  })

  it('does not clear or retry over a newer manual login that finishes during in-flight refresh', async () => {
    let resolveRefresh
    let resourceCalls = 0

    globalThis.fetch = async (url) => {
      if (String(url).endsWith('/api/v1/auth/refresh')) {
        return new Promise((resolve) => {
          resolveRefresh = () => resolve(createJsonResponse(200, REFRESHED_SESSION))
        })
      }
      resourceCalls += 1
      return createJsonResponse(401, { message: 'Expired.' })
    }

    const { apiClient, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)
      const pending = apiClient.get('/api/v1/trading-accounts')

      await new Promise((resolve) => setTimeout(resolve, 20))

      // Manual login finishes while refresh is in flight
      authSession.setSession(DIFFERENT_LOGIN_SESSION)
      resolveRefresh()

      const result = await pending
      assert.equal(result.ok, false)
      assert.equal(result.code, 'UNAUTHORIZED')
      assert.equal(resourceCalls, 1)
      assert.equal(authSession.getAccessToken(), DIFFERENT_LOGIN_SESSION.accessToken)
    } finally {
      await close()
    }
  })
})

describe('tradingAccountApi', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('fetches trading accounts preserving order, archived accounts, nullable broker, and decimal strings', async () => {
    let capturedUrl
    globalThis.fetch = async (url) => {
      capturedUrl = String(url)
      return createJsonResponse(200, SAMPLE_ACCOUNTS_RESPONSE)
    }

    const { tradingAccountApi, authSession, close } = await loadModules('http://localhost:8080')
    try {
      authSession.setSession(INITIAL_SESSION)
      const result = await tradingAccountApi.getTradingAccounts()

      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/trading-accounts')
      assert.equal(result.ok, true)
      assert.equal(result.data.accounts.length, 2)
      assert.equal(result.data.accounts[0].id, ACCOUNT_ID)
      assert.equal(result.data.accounts[0].initialBalance, '25000.0000')
      assert.equal(typeof result.data.accounts[0].initialBalance, 'string')
      assert.equal(result.data.accounts[1].id, ARCHIVED_ACCOUNT_ID)
      assert.equal(result.data.accounts[1].archived, true)
      assert.equal(result.data.accounts[1].broker, null)
    } finally {
      await close()
    }
  })

  it('accepts an empty accounts list', async () => {
    globalThis.fetch = async () => createJsonResponse(200, { accounts: [] })

    const { tradingAccountApi, close } = await loadModules('http://localhost:8080')
    try {
      const result = await tradingAccountApi.getTradingAccounts()
      assert.equal(result.ok, true)
      assert.deepEqual(result.data.accounts, [])
    } finally {
      await close()
    }
  })

  it('rejects invalid trading accounts payloads', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(200, {
        accounts: [
          {
            ...SAMPLE_ACCOUNTS_RESPONSE.accounts[0],
            initialBalance: 25000, // number instead of decimal string
          },
        ],
      })

    const { tradingAccountApi, close } = await loadModules('http://localhost:8080')
    try {
      const result = await tradingAccountApi.getTradingAccounts()
      assert.equal(result.ok, false)
      assert.equal(result.code, 'INVALID_RESPONSE')
      assert.equal(result.status, 200)
    } finally {
      await close()
    }
  })
})

describe('dashboardApi', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('serializes query parameters safely and omits undefined or empty optional parameters', async () => {
    const capturedUrls = []
    globalThis.fetch = async (url) => {
      capturedUrls.push(new URL(String(url)))
      if (String(url).includes('/summary')) {
        return createJsonResponse(200, SAMPLE_SUMMARY_RESPONSE)
      }
      if (String(url).includes('/pnl-curve')) {
        return createJsonResponse(200, SAMPLE_PNL_CURVE_RESPONSE)
      }
      if (String(url).includes('/trade-outcomes')) {
        return createJsonResponse(200, SAMPLE_TRADE_OUTCOMES_RESPONSE)
      }
      return createJsonResponse(200, SAMPLE_RECENT_TRADES_RESPONSE)
    }

    const { dashboardApi, close } = await loadModules('http://localhost:8080')
    try {
      const s = await dashboardApi.getSummary({
        accountId: ACCOUNT_ID,
        dateRange: 'LAST_30_DAYS',
        timezone: '   ',
      })
      const c = await dashboardApi.getPnlCurve({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        timezone: 'Asia/Kolkata',
        fromDate: '2026-12-01',
        toDate: '2026-12-28',
      })
      const o = await dashboardApi.getTradeOutcomes({
        accountId: ACCOUNT_ID,
      })
      const r = await dashboardApi.getRecentTrades(ACCOUNT_ID)

      assert.equal(s.ok, true)
      assert.equal(c.ok, true)
      assert.equal(o.ok, true)
      assert.equal(r.ok, true)

      assert.equal(capturedUrls[0].pathname, '/api/v1/dashboard/summary')
      assert.equal(capturedUrls[0].searchParams.get('accountId'), ACCOUNT_ID)
      assert.equal(capturedUrls[0].searchParams.get('dateRange'), 'LAST_30_DAYS')
      assert.equal(capturedUrls[0].searchParams.has('timezone'), false)
      assert.equal(capturedUrls[0].searchParams.has('fromDate'), false)
      assert.equal(capturedUrls[0].searchParams.has('toDate'), false)

      assert.equal(capturedUrls[1].pathname, '/api/v1/dashboard/pnl-curve')
      assert.equal(capturedUrls[1].searchParams.get('dateRange'), 'CUSTOM')
      assert.equal(capturedUrls[1].searchParams.get('timezone'), 'Asia/Kolkata')
      assert.equal(capturedUrls[1].searchParams.get('fromDate'), '2026-12-01')
      assert.equal(capturedUrls[1].searchParams.get('toDate'), '2026-12-28')

      assert.equal(capturedUrls[2].pathname, '/api/v1/dashboard/trade-outcomes')
      assert.equal(capturedUrls[2].searchParams.get('accountId'), ACCOUNT_ID)
      assert.equal(capturedUrls[2].searchParams.has('dateRange'), false)

      assert.equal(capturedUrls[3].pathname, '/api/v1/dashboard/recent-trades')
      assert.deepEqual(Array.from(capturedUrls[3].searchParams.keys()), ['accountId'])
      assert.equal(capturedUrls[3].searchParams.get('accountId'), ACCOUNT_ID)
    } finally {
      await close()
    }
  })

  it('validates accountId UUID and custom date range rules before sending requests', async () => {
    let fetchCalls = 0
    globalThis.fetch = async () => {
      fetchCalls += 1
      return createJsonResponse(200, SAMPLE_SUMMARY_RESPONSE)
    }

    const { dashboardApi, close } = await loadModules('http://localhost:8080')
    try {
      const badUuid = await dashboardApi.getSummary({ accountId: 'not-a-uuid' })
      assert.equal(badUuid.ok, false)
      assert.equal(badUuid.code, 'VALIDATION_ERROR')

      const missingDates = await dashboardApi.getSummary({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        fromDate: '2026-12-01',
      })
      assert.equal(missingDates.ok, false)
      assert.equal(missingDates.code, 'VALIDATION_ERROR')

      const invalidCalendar = await dashboardApi.getPnlCurve({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        fromDate: '2026-02-30',
        toDate: '2026-03-01',
      })
      assert.equal(invalidCalendar.ok, false)
      assert.equal(invalidCalendar.code, 'VALIDATION_ERROR')

      const reversedRange = await dashboardApi.getTradeOutcomes({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        fromDate: '2026-12-20',
        toDate: '2026-12-10',
      })
      assert.equal(reversedRange.ok, false)
      assert.equal(reversedRange.code, 'VALIDATION_ERROR')

      const extraDates = await dashboardApi.getSummary({
        accountId: ACCOUNT_ID,
        dateRange: 'THIS_MONTH',
        fromDate: '2026-12-01',
      })
      assert.equal(extraDates.ok, false)
      assert.equal(extraDates.code, 'VALIDATION_ERROR')

      const recentBadUuid = await dashboardApi.getRecentTrades('')
      assert.equal(recentBadUuid.ok, false)
      assert.equal(recentBadUuid.code, 'VALIDATION_ERROR')

      assert.equal(fetchCalls, 0)
    } finally {
      await close()
    }
  })

  it('preserves decimal strings, nullable fields, empty P&L points, and OPEN trades', async () => {
    const emptySummary = {
      ...SAMPLE_SUMMARY_RESPONSE,
      period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
      netPnl: '0.0000',
      grossPnl: '0.0000',
      totalFees: '0.0000',
      totalSwapFees: '0.0000',
      winRate: null,
      riskRewardRatio: null,
      profitFactor: null,
      profitFactorInfinite: false,
      totalTrades: 1,
      totalClosedTrades: 0,
      openTradesCount: 1,
      performance: {
        startingBalance: '25000.0000',
        endingBalance: '25000.0000',
        expectancy: null,
        returnPercent: null,
        maxDrawdownAmount: '0.0000',
        maxDrawdownPercent: null,
      },
    }

    const emptyCurve = {
      ...SAMPLE_PNL_CURVE_RESPONSE,
      period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
      endingBalance: '25000.0000',
      points: [],
    }

    const emptyOutcomes = {
      ...SAMPLE_TRADE_OUTCOMES_RESPONSE,
      period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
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

    globalThis.fetch = async (url) => {
      if (String(url).includes('/summary')) return createJsonResponse(200, emptySummary)
      if (String(url).includes('/pnl-curve')) return createJsonResponse(200, emptyCurve)
      if (String(url).includes('/trade-outcomes')) return createJsonResponse(200, emptyOutcomes)
      return createJsonResponse(200, SAMPLE_RECENT_TRADES_RESPONSE)
    }

    const { dashboardApi, close } = await loadModules('http://localhost:8080')
    try {
      const s = await dashboardApi.getSummary({ accountId: ACCOUNT_ID, dateRange: 'ALL_TIME' })
      const c = await dashboardApi.getPnlCurve({ accountId: ACCOUNT_ID, dateRange: 'ALL_TIME' })
      const o = await dashboardApi.getTradeOutcomes({ accountId: ACCOUNT_ID, dateRange: 'ALL_TIME' })
      const r = await dashboardApi.getRecentTrades(ACCOUNT_ID)

      assert.equal(s.ok, true)
      assert.equal(s.data.netPnl, '0.0000')
      assert.equal(s.data.winRate, null)
      assert.equal(s.data.profitFactor, null)
      assert.equal(s.data.performance.expectancy, null)
      assert.equal(s.data.period.from, null)

      assert.equal(c.ok, true)
      assert.deepEqual(c.data.points, [])

      assert.equal(o.ok, true)
      assert.equal(o.data.winPercent, null)
      assert.equal(o.data.averageWin, null)
      assert.equal(o.data.grossProfit, '0.0000')

      assert.equal(r.ok, true)
      const openTrade = r.data.trades[1]
      assert.equal(openTrade.status, 'OPEN')
      assert.equal(openTrade.exitPrice, null)
      assert.equal(openTrade.netPnl, null)
      assert.equal(openTrade.rMultiple, null)
      assert.equal(openTrade.closedAt, null)
      assert.equal(openTrade.strategyId, null)
      assert.equal(openTrade.strategyName, null)
      assert.equal(openTrade.entryPrice, '98500.00000000')
      assert.equal(openTrade.tradeNumber, 2)
      assert.equal(openTrade.instrument, 'BTCUSD')
      assert.equal(openTrade.side, 'SELL')
      assert.equal(openTrade.swapFee, '-1.2500')
      assert.equal(openTrade.plannedRisk, null)
    } finally {
      await close()
    }
  })

  it('validates Phase 1 contract updates (totalSwapFees, swapFee, tradeNumber, instrument, side, assetClass)', async () => {
    const { dashboardApi, close } = await loadModules('http://localhost:8080')
    try {
      // Summary: positive and negative totalSwapFees accepted
      for (const totalSwapFees of ['0.0000', '14.2500', '-3.7500']) {
        globalThis.fetch = async () =>
          createJsonResponse(200, { ...SAMPLE_SUMMARY_RESPONSE, totalSwapFees })
        const res = await dashboardApi.getSummary({ accountId: ACCOUNT_ID })
        assert.equal(res.ok, true)
        assert.equal(res.data.totalSwapFees, totalSwapFees)
      }

      // Summary: missing or invalid totalSwapFees rejected
      const { totalSwapFees: _omittedSwap, ...summaryWithoutSwap } = SAMPLE_SUMMARY_RESPONSE
      for (const invalidSummary of [
        summaryWithoutSwap,
        { ...SAMPLE_SUMMARY_RESPONSE, totalSwapFees: 0 },
        { ...SAMPLE_SUMMARY_RESPONSE, totalSwapFees: null },
        { ...SAMPLE_SUMMARY_RESPONSE, totalSwapFees: 'abc' },
      ]) {
        globalThis.fetch = async () => createJsonResponse(200, invalidSummary)
        const res = await dashboardApi.getSummary({ accountId: ACCOUNT_ID })
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      // Recent trades: positive and negative swapFee accepted; COMMODITY & INDEX accepted; tradeNumber >= 1 accepted
      const baseTrade = SAMPLE_RECENT_TRADES_RESPONSE.trades[0]
      for (const override of [
        { tradeNumber: 1, swapFee: '5.2500', side: 'BUY', assetClass: 'COMMODITY', instrument: 'XAUUSD' },
        { tradeNumber: 42, swapFee: '-2.5000', side: 'SELL', assetClass: 'INDEX', instrument: 'NDX100' },
      ]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, {
            ...SAMPLE_RECENT_TRADES_RESPONSE,
            trades: [{ ...baseTrade, ...override }],
          })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, true)
        assert.equal(res.data.trades[0].tradeNumber, override.tradeNumber)
        assert.equal(res.data.trades[0].swapFee, override.swapFee)
        assert.equal(res.data.trades[0].side, override.side)
        assert.equal(res.data.trades[0].assetClass, override.assetClass)
        assert.equal(res.data.trades[0].instrument, override.instrument)
      }

      // Recent trades: null swapFee is accepted under V4
      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_RECENT_TRADES_RESPONSE,
          trades: [{ ...baseTrade, swapFee: null, entryPrice: null, fees: null, openedAt: null }],
        })
      const nullRes = await dashboardApi.getRecentTrades(ACCOUNT_ID)
      assert.equal(nullRes.ok, true)
      assert.equal(nullRes.data.trades[0].swapFee, null)
      assert.equal(nullRes.data.trades[0].entryPrice, null)
      assert.equal(nullRes.data.trades[0].fees, null)
      assert.equal(nullRes.data.trades[0].openedAt, null)

      // Recent trades: missing/invalid swapFee rejected
      const { swapFee: _omittedTradeSwap, ...tradeWithoutSwap } = baseTrade
      for (const badTrade of [
        tradeWithoutSwap,
        { ...baseTrade, swapFee: 1.25 },
        { ...baseTrade, swapFee: 'invalid' },
      ]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, { ...SAMPLE_RECENT_TRADES_RESPONSE, trades: [badTrade] })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      // Recent trades: plannedRisk accepts valid non-negative scale-4 decimal strings and explicit null
      for (const plannedRisk of ['100.0000', '125.4567', '0.0000', null]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, {
            ...SAMPLE_RECENT_TRADES_RESPONSE,
            trades: [{ ...baseTrade, plannedRisk }],
          })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, true)
        assert.equal(res.data.trades[0].plannedRisk, plannedRisk)
      }

      // Recent trades: negative, numeric, malformed, wrong-scale, or missing plannedRisk rejected
      const { plannedRisk: _omittedPlannedRisk, ...tradeWithoutPlannedRisk } = baseTrade
      for (const badTrade of [
        tradeWithoutPlannedRisk,
        { ...baseTrade, plannedRisk: '-10.0000' },
        { ...baseTrade, plannedRisk: '-0.0000' },
        { ...baseTrade, plannedRisk: '+10.0000' },
        { ...baseTrade, plannedRisk: '100' },
        { ...baseTrade, plannedRisk: '100.00' },
        { ...baseTrade, plannedRisk: '100.00000' },
        { ...baseTrade, plannedRisk: 'abc' },
        { ...baseTrade, plannedRisk: '' },
        { ...baseTrade, plannedRisk: ' 100.0000' },
        { ...baseTrade, plannedRisk: '.0000' },
        { ...baseTrade, plannedRisk: '100.' },
        { ...baseTrade, plannedRisk: 100 },
        { ...baseTrade, plannedRisk: 0 },
      ]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, { ...SAMPLE_RECENT_TRADES_RESPONSE, trades: [badTrade] })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      // Recent trades: tradeNumber 0, negative, non-integer, or missing rejected
      const { tradeNumber: _omittedNumber, ...tradeWithoutNumber } = baseTrade
      for (const badTrade of [
        tradeWithoutNumber,
        { ...baseTrade, tradeNumber: 0 },
        { ...baseTrade, tradeNumber: -1 },
        { ...baseTrade, tradeNumber: 1.5 },
        { ...baseTrade, tradeNumber: '1' },
        { ...baseTrade, tradeNumber: null },
      ]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, { ...SAMPLE_RECENT_TRADES_RESPONSE, trades: [badTrade] })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      // Recent trades: old LONG/SHORT values and old symbol/direction fields rejected
      const { instrument: _omittedInst, side: _omittedSide, ...tradeWithoutInstSide } = baseTrade
      for (const badTrade of [
        { ...baseTrade, side: 'LONG' },
        { ...baseTrade, side: 'SHORT' },
        { ...tradeWithoutInstSide, symbol: 'AAPL', direction: 'LONG' },
        { ...tradeWithoutInstSide, instrument: 'AAPL', direction: 'BUY' },
        { ...tradeWithoutInstSide, symbol: 'AAPL', side: 'BUY' },
      ]) {
        globalThis.fetch = async () =>
          createJsonResponse(200, { ...SAMPLE_RECENT_TRADES_RESPONSE, trades: [badTrade] })
        const res = await dashboardApi.getRecentTrades(ACCOUNT_ID)
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      // Trade P&L curve: empty and non-empty valid responses accepted; old symbol field rejected
      globalThis.fetch = async () =>
        createJsonResponse(200, { ...SAMPLE_TRADE_PNL_CURVE_RESPONSE, trades: [] })
      const emptyCurveRes = await dashboardApi.getTradePnlCurve({
        accountId: ACCOUNT_ID,
        dateRange: 'ALL_TIME',
      })
      assert.equal(emptyCurveRes.ok, true)
      assert.deepEqual(emptyCurveRes.data.trades, [])

      globalThis.fetch = async () => createJsonResponse(200, SAMPLE_TRADE_PNL_CURVE_RESPONSE)
      const curveRes = await dashboardApi.getTradePnlCurve({
        accountId: ACCOUNT_ID,
        dateRange: 'LAST_30_DAYS',
      })
      assert.equal(curveRes.ok, true)
      assert.equal(curveRes.data.trades[0].instrument, 'EURUSD')
      assert.equal(curveRes.data.trades[1].instrument, 'AAPL')

      const { instrument: _curveInst, ...curveItemWithoutInst } =
        SAMPLE_TRADE_PNL_CURVE_RESPONSE.trades[0]
      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_TRADE_PNL_CURVE_RESPONSE,
          trades: [{ ...curveItemWithoutInst, symbol: 'EURUSD' }],
        })
      const oldCurveRes = await dashboardApi.getTradePnlCurve({
        accountId: ACCOUNT_ID,
        dateRange: 'LAST_30_DAYS',
      })
      assert.equal(oldCurveRes.ok, false)
      assert.equal(oldCurveRes.code, 'INVALID_RESPONSE')
    } finally {
      await close()
    }
  })

  it('rejects malformed dashboard responses and propagates sanitized API errors', async () => {
    const { dashboardApi, close } = await loadModules('http://localhost:8080')
    try {
      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_SUMMARY_RESPONSE,
          netPnl: 1240.5, // number instead of decimal string
        })
      const badSummary = await dashboardApi.getSummary({ accountId: ACCOUNT_ID })
      assert.equal(badSummary.ok, false)
      assert.equal(badSummary.code, 'INVALID_RESPONSE')

      // Missing or invalid totalTrades must be rejected
      const { totalTrades: _omittedTotalTrades, ...summaryWithoutTotalTrades } = SAMPLE_SUMMARY_RESPONSE
      for (const invalidTotal of [
        summaryWithoutTotalTrades,
        { ...SAMPLE_SUMMARY_RESPONSE, totalTrades: -1 },
        { ...SAMPLE_SUMMARY_RESPONSE, totalTrades: 1.5 },
        { ...SAMPLE_SUMMARY_RESPONSE, totalTrades: '4' },
        { ...SAMPLE_SUMMARY_RESPONSE, totalTrades: null },
      ]) {
        globalThis.fetch = async () => createJsonResponse(200, invalidTotal)
        const res = await dashboardApi.getSummary({ accountId: ACCOUNT_ID })
        assert.equal(res.ok, false)
        assert.equal(res.code, 'INVALID_RESPONSE')
      }

      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_PNL_CURVE_RESPONSE,
          points: 'not-an-array',
        })
      const badCurve = await dashboardApi.getPnlCurve({ accountId: ACCOUNT_ID })
      assert.equal(badCurve.ok, false)
      assert.equal(badCurve.code, 'INVALID_RESPONSE')

      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_TRADE_OUTCOMES_RESPONSE,
          wins: -1,
        })
      const badOutcomes = await dashboardApi.getTradeOutcomes({ accountId: ACCOUNT_ID })
      assert.equal(badOutcomes.ok, false)
      assert.equal(badOutcomes.code, 'INVALID_RESPONSE')

      globalThis.fetch = async () =>
        createJsonResponse(200, {
          ...SAMPLE_RECENT_TRADES_RESPONSE,
          trades: [{ ...SAMPLE_RECENT_TRADES_RESPONSE.trades[0], assetClass: 'UNKNOWN' }],
        })
      const badRecent = await dashboardApi.getRecentTrades(ACCOUNT_ID)
      assert.equal(badRecent.ok, false)
      assert.equal(badRecent.code, 'INVALID_RESPONSE')

      globalThis.fetch = async () =>
        createJsonResponse(404, {
          timestamp: '2026-12-29T00:00:00Z',
          status: 404,
          error: 'Not Found',
          message: 'Trading account not found.',
          path: '/api/v1/dashboard/summary',
        })
      const notFound = await dashboardApi.getSummary({ accountId: ACCOUNT_ID })
      assert.equal(notFound.ok, false)
      assert.equal(notFound.code, 'NOT_FOUND')
      assert.equal(notFound.status, 404)
      assert.equal(notFound.message, 'Trading account not found.')
    } finally {
      await close()
    }
  })
})
