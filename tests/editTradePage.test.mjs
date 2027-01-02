import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalEnv = process.env.VITE_API_BASE_URL

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalEnv === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = originalEnv
  }
})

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
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')
    const strategyApi = await server.ssrLoadModule('/src/services/strategyApi.ts')
    const validation = await server.ssrLoadModule('/src/utils/tradeEditValidation.ts')
    const editPageModule = await server.ssrLoadModule('/src/pages/EditTradePage.tsx')
    const detailsPageModule = await server.ssrLoadModule('/src/pages/TradeDetailsPage.tsx')
    const tableModule = await server.ssrLoadModule('/src/components/trades/TradesTable.tsx')
    const orchestrator = await server.ssrLoadModule('/src/services/tradesOrchestrator.ts')

    return {
      authRoute,
      authSession: authSession.authSession,
      strategyApi,
      validation,
      EditTradePage: editPageModule.EditTradePage,
      TradeDetailsPage: detailsPageModule.TradeDetailsPage,
      TradesTable: tableModule.TradesTable,
      orchestrator,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const ACCOUNT_USD_2_ID = '44444444-4444-4444-4444-444444444444'
const ACCOUNT_EUR_ID = '55555555-5555-5555-5555-555555555555'
const ACCOUNT_ARCHIVED_USD_ID = '66666666-6666-6666-6666-666666666666'
const STRATEGY_ID = '33333333-3333-3333-3333-333333333333'
const STRATEGY_2_ID = '77777777-7777-7777-7777-777777777777'
const TRADE_ID = '22222222-2222-2222-2222-222222222222'
const USER = {
  id: 'u-1',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@gmail.com',
  role: 'USER',
}

const SAMPLE_ACCOUNTS = [
  {
    id: ACCOUNT_ID,
    name: 'Real',
    broker: 'IBKR',
    accountType: 'LIVE',
    currency: 'USD',
    initialBalance: '25000.0000',
    archived: false,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
  {
    id: ACCOUNT_USD_2_ID,
    name: 'Funded USD',
    broker: 'Topstep',
    accountType: 'FUNDED',
    currency: 'USD',
    initialBalance: '50000.0000',
    archived: false,
    createdAt: '2026-10-02T00:00:00Z',
    updatedAt: '2026-10-02T00:00:00Z',
  },
  {
    id: ACCOUNT_EUR_ID,
    name: 'Euro Swing',
    broker: 'IBKR',
    accountType: 'LIVE',
    currency: 'EUR',
    initialBalance: '10000.0000',
    archived: false,
    createdAt: '2026-10-03T00:00:00Z',
    updatedAt: '2026-10-03T00:00:00Z',
  },
  {
    id: ACCOUNT_ARCHIVED_USD_ID,
    name: 'Old Eval',
    broker: 'Topstep',
    accountType: 'PAPER',
    currency: 'USD',
    initialBalance: '10000.0000',
    archived: true,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-30T00:00:00Z',
  },
]

const SAMPLE_STRATEGIES = [
  {
    id: STRATEGY_ID,
    name: 'London Breakout',
    description: 'Breakout setup',
    archived: false,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
  {
    id: STRATEGY_2_ID,
    name: 'Old Fade',
    description: null,
    archived: true,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-10T00:00:00Z',
  },
]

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
    strategyName: 'London Breakout',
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
    notes: 'Original trade note',
    createdAt: '2026-12-30T10:15:05Z',
    updatedAt: '2026-12-30T11:02:10Z',
    ...overrides,
  }
}

function makeOpenTrade(overrides = {}) {
  return makeClosedTrade({
    status: 'OPEN',
    exitPrice: null,
    grossPnl: null,
    netPnl: null,
    rMultiple: null,
    closedAt: null,
    tradeDate: '2026-12-30T10:15:00Z',
    strategyId: null,
    strategyName: null,
    notes: null,
    ...overrides,
  })
}

describe('Dedicated Edit Trade route & auth protection', () => {
  it('matches /trades/:tradeId/edit as a protected route supporting direct URL & refresh', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.buildEditTradePath(TRADE_ID), `/trades/${TRADE_ID}/edit`)
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${TRADE_ID}/edit`), {
        route: 'trade-edit',
        tradeId: TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${TRADE_ID}/edit/`), {
        route: 'trade-edit',
        tradeId: TRADE_ID,
      })
      assert.equal(authRoute.resolveRoute(`/trades/${TRADE_ID}/edit`), 'trade-edit')
      assert.equal(authRoute.isProtectedRoute('trade-edit'), true)

      // Details route does not collide with edit route
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${TRADE_ID}`), {
        route: 'trade-details',
        tradeId: TRADE_ID,
      })

      assert.equal(
        authRoute.resolveProtectedRouteView('trade-edit', {
          status: 'initializing',
          isInitialized: false,
          isAuthenticated: false,
        }),
        'loading',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trade-edit', {
          status: 'unauthenticated',
          isInitialized: true,
          isAuthenticated: false,
        }),
        'redirect-landing',
      )
      assert.equal(
        authRoute.resolveProtectedRouteView('trade-edit', {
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

describe('EditTradePage rendering, states & business rules', () => {
  it('renders breadcrumb, header, read-only Trade #, editable account/strategy/P&L, and no excluded/Delete/Void fields for CLOSED trade', async () => {
    const { EditTradePage, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            trade: makeClosedTrade(),
            accounts: SAMPLE_ACCOUNTS,
            strategies: SAMPLE_STRATEGIES,
          },
        }),
      )

      // Breadcrumb & active sidebar Trades
      assert.match(html, /Trades<\/button>.*?Trade Details<\/button>.*?Edit Trade/s)
      assert.match(html, /dash-nav-item--active[^>]*aria-current="page"[^>]*>.*?Trades/s)

      // Hero header & actions
      assert.ok(html.includes('>Edit Trade</h1>'))
      assert.ok(html.includes('Trade #38 – EURUSD'))
      assert.ok(html.includes('>Cancel</button>'))
      assert.ok(html.includes('>Save Changes</button>'))

      // Trade # is strictly read-only
      assert.ok(html.includes('Trade # (Read-only)'))
      assert.doesNotMatch(html, /<input[^>]*name="tradeNumber"/)

      // Editable Trading Account dropdown: same-currency active enabled; cross-currency & archived disabled
      assert.ok(html.includes('Real (USD)'))
      assert.ok(html.includes('Funded USD (USD)'))
      assert.match(html, /value="55555555-5555-5555-5555-555555555555"[^>]*disabled=""[^>]*>Euro Swing \(EUR · Different currency\)/)
      assert.match(html, /value="66666666-6666-6666-6666-666666666666"[^>]*disabled=""[^>]*>Old Eval \(USD · Archived\)/)

      // Editable Strategy dropdown with No Strategy clearing option
      assert.ok(html.includes('<option value="">No Strategy</option>'))
      assert.ok(html.includes('London Breakout'))
      assert.ok(html.includes('Old Fade (Archived)'))

      // CLOSED status cannot reopen
      assert.doesNotMatch(html, /<option[^>]*value="OPEN"/)
      assert.ok(html.includes('Closed trades cannot be reopened'))

      // Populated form values including manual Gross P&L, Net P&L, and R Multiple
      assert.ok(html.includes('value="EURUSD"'))
      assert.ok(html.includes('value="1.06862"'))
      assert.ok(html.includes('value="1.0689"'))
      assert.ok(html.includes('value="0.25"'))
      assert.ok(html.includes('value="1.06762"'))
      assert.ok(html.includes('value="1.07062"'))
      assert.ok(html.includes('value="0.80"'))
      assert.ok(html.includes('value="-0.20"'))
      assert.ok(html.includes('value="5.85"'))
      assert.ok(html.includes('value="5.25"'))
      assert.ok(html.includes('value="0.525"'))
      assert.ok(html.includes('Original trade note'))
      assert.ok(html.includes('Positive = charge, negative = credit.'))
      assert.ok(
        html.includes(
          'Net P&amp;L is automatically calculated as Gross P&amp;L − Fees − Swap Fee when all three inputs are provided. R Multiple remains optional and manual.',
        ),
      )
      assert.ok(html.includes('data-net-pnl-mode="auto"'))
      assert.ok(html.includes('readOnly=""'))
      assert.ok(html.includes('(Auto-calculated)'))

      // Excluded 4 fields MUST NOT have edit controls
      assert.doesNotMatch(html, /Entry Reason/i)
      assert.doesNotMatch(html, /Exit Reason/i)
      assert.doesNotMatch(html, /Planned R\s*:\s*R/i)
      assert.doesNotMatch(html, /Key Takeaways/i)

      // NO Delete or Void controls
      assert.doesNotMatch(html, />\s*Delete\s*</i)
      assert.doesNotMatch(html, />\s*Void\s*</i)
    } finally {
      await close()
    }
  })

  it('supports OPEN->CLOSED lifecycle, preserves user input on validation error, and blocks archived edits', async () => {
    const { EditTradePage, validation, close } = await loadModules()
    try {
      const openTrade = makeOpenTrade()
      const openHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', trade: openTrade },
        }),
      )
      assert.ok(openHtml.includes('CLOSED (Close Trade)'))
      assert.ok(openHtml.includes('Unavailable for OPEN'))
      assert.ok(openHtml.includes('OPEN trades keep Gross P&amp;L, Net P&amp;L, and R Multiple empty.'))

      // Validation error preserves user input
      const dirtyValues = {
        ...validation.createTradeEditFormValues(openTrade),
        fees: '-2.50',
        notes: 'Keep my typed note',
      }
      const errHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            trade: openTrade,
            values: dirtyValues,
            fieldErrors: { fees: 'Fees must be zero or a positive decimal amount.' },
            submitError: 'Please fix the highlighted fields before saving.',
          },
        }),
      )
      assert.ok(errHtml.includes('value="-2.50"'))
      assert.ok(errHtml.includes('Keep my typed note'))
      assert.ok(errHtml.includes('Fees must be zero or a positive decimal amount.'))
      assert.ok(errHtml.includes('Please fix the highlighted fields before saving.'))

      // Saving state disables button and shows Saving...
      const savingHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', trade: openTrade, isSaving: true },
        }),
      )
      assert.ok(savingHtml.includes('>Saving...</button>'))

      // Archived account hides Save Changes & shows read-only banner
      const archivedHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', trade: makeClosedTrade({ accountArchived: true }) },
        }),
      )
      assert.ok(archivedHtml.includes('archived and read-only'))
      assert.doesNotMatch(archivedHtml, /Save Changes/)
    } finally {
      await close()
    }
  })

  it('renders loading skeleton, invalid UUID/404, and transient error/retry states', async () => {
    const { EditTradePage, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'loading' },
        }),
      )
      assert.ok(loadingHtml.includes('Loading trade for editing'))

      const invalidHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: 'not-a-uuid',
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
        }),
      )
      assert.ok(invalidHtml.includes('Trade not found'))
      assert.ok(invalidHtml.includes('Back to Trades'))

      const errorHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'error', error: 'Network unavailable.' },
        }),
      )
      assert.ok(errorHtml.includes('Unable to load trade'))
      assert.ok(errorHtml.includes('Network unavailable.'))
      assert.ok(errorHtml.includes('Retry'))
      assert.ok(errorHtml.includes('Back to Trade Details'))

      // D-06 context-aware breadcrumbs and back labels for Dashboard & Trades origins
      const dashOriginHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          editOrigin: 'dashboard',
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', trade: makeClosedTrade() },
        }),
      )
      assert.match(dashOriginHtml, /Dashboard<\/button>.*?Edit Trade/s)
      assert.doesNotMatch(dashOriginHtml, /Trade Details<\/button>/)
      assert.ok(dashOriginHtml.includes('aria-label="Back to Dashboard"'))

      const tradesOriginHtml = renderToStaticMarkup(
        React.createElement(EditTradePage, {
          tradeId: TRADE_ID,
          editOrigin: 'trades',
          user: USER,
          onBackToTrades: () => {},
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', trade: makeClosedTrade() },
        }),
      )
      assert.match(tradesOriginHtml, /Trades<\/button>.*?Edit Trade/s)
      assert.doesNotMatch(tradesOriginHtml, /Trade Details<\/button>/)
      assert.ok(tradesOriginHtml.includes('aria-label="Back to Trades"'))
    } finally {
      await close()
    }
  })
})

describe('Edit Trade navigation wiring & state preservation', () => {
  it('enables Edit Trade button on TradeDetailsPage for active accounts, disables on archived, and renders save notice', async () => {
    const { TradeDetailsPage, close } = await loadModules()
    try {
      const activeHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onEditTrade: () => {},
          notice: 'Trade #38 (EURUSD) updated successfully.',
          initialState: { status: 'ready', trade: makeClosedTrade() },
        }),
      )
      assert.doesNotMatch(activeHtml, /class="td-edit-btn"[^>]*disabled=""/)
      assert.ok(activeHtml.includes('Trade #38 (EURUSD) updated successfully.'))

      const archivedHtml = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          onBackToTrades: () => {},
          onEditTrade: () => {},
          initialState: { status: 'ready', trade: makeClosedTrade({ accountArchived: true }) },
        }),
      )
      assert.match(archivedHtml, /class="td-edit-btn"[^>]*disabled=""/)
      assert.match(archivedHtml, /title="Archived accounts are read-only"/)
    } finally {
      await close()
    }
  })

  it('wires TradesTable Pencil action cleanly and preserves table snapshot', async () => {
    const { TradesTable, orchestrator, close } = await loadModules()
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
      assert.doesNotMatch(html, /disabled="" aria-label="Edit trade 38"/)

      const restored = orchestrator.createInitialTradesState({
        selectedAccountId: ACCOUNT_ID,
        dateRange: 'LAST_7_DAYS',
        timezone: 'UTC',
        appliedCustomRange: null,
        search: '#38',
        sortBy: 'NET_PNL',
        sortDir: 'DESC',
        page: 1,
        size: 25,
      })
      assert.equal(restored.search, '#38')
      assert.equal(restored.page, 1)
      assert.equal(restored.size, 25)
    } finally {
      await close()
    }
  })
})

describe('Phase B strategyApi, account transfer, strategy & manual P&L validation', () => {
  it('fetches GET /api/v1/strategies with Bearer token and validates payload shape', async () => {
    const { strategyApi, authSession, close } = await loadModules()
    let capturedUrl = ''
    let capturedAuth = ''

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedAuth = init?.headers?.Authorization ?? ''
      return new Response(JSON.stringify({ strategies: SAMPLE_STRATEGIES }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      authSession.setSession({
        accessToken: 'jwt-strat',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: USER,
      })

      const result = await strategyApi.getStrategies()
      assert.equal(result.ok, true)
      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/strategies')
      assert.equal(capturedAuth, 'Bearer jwt-strat')
      assert.equal(result.data.strategies.length, 2)
      assert.equal(result.data.strategies[1].archived, true)

      globalThis.fetch = async () =>
        new Response(JSON.stringify({ unexpected: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      const invalid = await strategyApi.getStrategies()
      assert.equal(invalid.ok, false)
    } finally {
      authSession.clearSession()
      await close()
    }
  })

  it('validates same-currency transfer, blocks cross-currency & archived target, and validates manual P&L scale', async () => {
    const { validation, close } = await loadModules()
    try {
      const closed = makeClosedTrade()
      const form = validation.createTradeEditFormValues(closed)

      // Same-currency active account passes
      assert.deepEqual(
        validation.validateTradeEditForm({ ...form, accountId: ACCOUNT_USD_2_ID }, closed, SAMPLE_ACCOUNTS),
        {},
      )

      // Cross-currency account blocked
      const fxErr = validation.validateTradeEditForm(
        { ...form, accountId: ACCOUNT_EUR_ID },
        closed,
        SAMPLE_ACCOUNTS,
      )
      assert.match(fxErr.accountId, /Cross-currency transfers are not allowed/)

      // Archived target account blocked
      const archErr = validation.validateTradeEditForm(
        { ...form, accountId: ACCOUNT_ARCHIVED_USD_ID },
        closed,
        SAMPLE_ACCOUNTS,
      )
      assert.match(archErr.accountId, /archived trading account/)

      // Scale > 4 rejected for manual realized metrics
      const scaleErr = validation.validateTradeEditForm(
        {
          ...form,
          grossPnl: '12.12345',
          netPnl: '10.12345',
          rMultiple: '1.12345',
        },
        closed,
        SAMPLE_ACCOUNTS,
      )
      assert.ok(scaleErr.grossPnl)
      assert.ok(scaleErr.netPnl)
      assert.ok(scaleErr.rMultiple)

      // V4: Empty grossPnl / netPnl are independently optional on CLOSED trades
      const blankClosedPnl = validation.validateTradeEditForm(
        { ...form, grossPnl: '', netPnl: '' },
        closed,
        SAMPLE_ACCOUNTS,
      )
      assert.deepEqual(blankClosedPnl, {})

      // OPEN -> CLOSED transition allows blank metrics (auto-calculate defaults server-side)
      const open = makeOpenTrade()
      const openForm = validation.createTradeEditFormValues(open)
      const closingBlank = {
        ...openForm,
        status: 'CLOSED',
        exitPrice: '1.0700',
        closedAtLocal: '2026-12-31T12:00',
      }
      assert.deepEqual(validation.validateTradeEditForm(closingBlank, open, SAMPLE_ACCOUNTS), {})

      // OPEN trade rejects non-empty realized metrics
      const openMetricsErr = validation.validateTradeEditForm(
        { ...openForm, grossPnl: '5.00', netPnl: '4.00', rMultiple: '0.4' },
        open,
        SAMPLE_ACCOUNTS,
      )
      assert.ok(openMetricsErr.grossPnl)
      assert.ok(openMetricsErr.netPnl)
      assert.ok(openMetricsErr.rMultiple)
    } finally {
      await close()
    }
  })

  it('builds PATCH payload with accountId, strategyId clearing null, manual P&L, and maps API fieldErrors', async () => {
    const { validation, close } = await loadModules()
    try {
      const closed = makeClosedTrade()
      const form = validation.createTradeEditFormValues(closed)

      const payload = validation.buildTradeUpdatePayload(
        {
          ...form,
          accountId: ACCOUNT_USD_2_ID,
          strategyId: '',
          grossPnl: '20.5000',
          netPnl: '18.2500',
          rMultiple: '',
        },
        closed,
      )
      assert.deepEqual(payload, {
        accountId: ACCOUNT_USD_2_ID,
        strategyId: null,
        grossPnl: '20.5000',
        netPnl: '19.90',
        rMultiple: null,
      })
      assert.equal('tradeNumber' in payload, false)
      assert.equal('entryReason' in payload, false)
      assert.equal('exitReason' in payload, false)
      assert.equal('plannedRiskReward' in payload, false)
      assert.equal('keyTakeaways' in payload, false)

      const mapped = validation.mapApiFieldErrors([
        { field: 'accountId', message: 'Bad account' },
        { field: 'strategyId', message: 'Bad strategy' },
        { field: 'grossPnl', message: 'Bad gross' },
        { field: 'netPnl', message: 'Bad net' },
        { field: 'rMultiple', message: 'Bad r' },
      ])
      assert.deepEqual(mapped, {
        accountId: 'Bad account',
        strategyId: 'Bad strategy',
        grossPnl: 'Bad gross',
        netPnl: 'Bad net',
        rMultiple: 'Bad r',
      })
    } finally {
      await close()
    }
  })

  it('enforces strict 8/4 decimal precision and accepts trailing zeros on Edit Trade', async () => {
    const { validation, close } = await loadModules()
    try {
      const closed = makeClosedTrade()
      const base = validation.createTradeEditFormValues(closed)

      // Valid max precision + trailing zeros
      assert.deepEqual(
        validation.validateTradeEditForm(
          {
            ...base,
            entryPrice: '1.123456780',
            exitPrice: '1.25000000',
            quantity: '2.12345678',
            stopLoss: '1.010000010',
            takeProfit: '1.50000002',
            fees: '10.00000',
            swapFee: '-1.23450',
            plannedRisk: '5.123400',
            grossPnl: '12.12340',
            netPnl: '-8.56780',
            rMultiple: '1.23450',
          },
          closed,
          SAMPLE_ACCOUNTS,
        ),
        {},
      )

      // Excess non-zero decimal digits rejected across all 11 numeric fields
      const errors = validation.validateTradeEditForm(
        {
          ...base,
          entryPrice: '1.123456789',
          exitPrice: '1.123456789',
          quantity: '1.123456789',
          stopLoss: '1.123456789',
          takeProfit: '1.123456789',
          fees: '1.12345',
          swapFee: '-1.12345',
          plannedRisk: '1.12345',
          grossPnl: '12.12345',
          netPnl: '-10.12345',
          rMultiple: '1.12345',
        },
        closed,
        SAMPLE_ACCOUNTS,
      )
      for (const field of [
        'entryPrice',
        'exitPrice',
        'quantity',
        'stopLoss',
        'takeProfit',
        'fees',
        'swapFee',
        'plannedRisk',
        'grossPnl',
        'netPnl',
        'rMultiple',
      ]) {
        assert.ok(errors[field], `Expected precision error for ${field}`)
      }
    } finally {
      await close()
    }
  })
})
