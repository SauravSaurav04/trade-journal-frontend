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
    const tradesApi = await server.ssrLoadModule('/src/services/tradesApi.ts')
    const dashboardApi = await server.ssrLoadModule('/src/services/dashboardApi.ts')
    const tradeDetailsFormat = await server.ssrLoadModule('/src/utils/tradeDetailsFormat.ts')
    const validation = await server.ssrLoadModule('/src/utils/tradeCreateValidation.ts')
    const pendingScreenshots = await server.ssrLoadModule('/src/utils/pendingScreenshots.ts')
    const sidebarModule = await server.ssrLoadModule(
      '/src/components/dashboard/DashboardSidebar.tsx',
    )
    const addPageModule = await server.ssrLoadModule('/src/pages/AddTradePage.tsx')

    return {
      authRoute,
      authSession: authSession.authSession,
      tradesApi,
      dashboardApi: dashboardApi.dashboardApi,
      tradeDetailsFormat,
      validation,
      pendingScreenshots,
      DashboardSidebar: sidebarModule.DashboardSidebar,
      AddTradePage: addPageModule.AddTradePage,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACTIVE_USD_ID = '11111111-1111-1111-1111-111111111111'
const ACTIVE_EUR_ID = '22222222-2222-2222-2222-222222222222'
const ARCHIVED_ID = '33333333-3333-3333-3333-333333333333'
const STRATEGY_ID = '44444444-4444-4444-4444-444444444444'
const CREATED_TRADE_ID = '55555555-5555-5555-5555-555555555555'

const USER = {
  id: 'u-1',
  firstName: 'Saurav',
  lastName: 'Kumar',
  email: 'saurav@example.com',
  role: 'USER',
}

const ACCOUNTS = [
  {
    id: ACTIVE_USD_ID,
    name: 'Main Live',
    broker: 'IBKR',
    accountType: 'LIVE',
    currency: 'USD',
    initialBalance: '25000.0000',
    archived: false,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
  {
    id: ACTIVE_EUR_ID,
    name: 'Euro Swing',
    broker: 'IBKR',
    accountType: 'PAPER',
    currency: 'EUR',
    initialBalance: '10000.0000',
    archived: false,
    createdAt: '2026-10-02T00:00:00Z',
    updatedAt: '2026-10-02T00:00:00Z',
  },
  {
    id: ARCHIVED_ID,
    name: 'Old Archived',
    broker: 'Topstep',
    accountType: 'FUNDED',
    currency: 'USD',
    initialBalance: '50000.0000',
    archived: true,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-30T00:00:00Z',
  },
]

const STRATEGIES = [
  {
    id: STRATEGY_ID,
    name: 'London Breakout',
    description: 'Morning breakout',
    archived: false,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
]

function makeDetailResponse(overrides = {}) {
  return {
    id: CREATED_TRADE_ID,
    accountId: ACTIVE_USD_ID,
    accountName: 'Main Live',
    accountArchived: false,
    currency: 'USD',
    tradeNumber: 1,
    instrument: 'EURUSD',
    assetClass: 'FOREX',
    side: 'BUY',
    status: 'OPEN',
    strategyId: null,
    strategyName: null,
    entryPrice: '1.08000000',
    exitPrice: null,
    quantity: '1000.00000000',
    stopLoss: null,
    takeProfit: null,
    fees: '0.0000',
    swapFee: '0.0000',
    plannedRisk: null,
    grossPnl: null,
    netPnl: null,
    rMultiple: null,
    openedAt: '2026-12-10T10:00:00Z',
    closedAt: null,
    tradeDate: '2026-12-10T10:00:00Z',
    notes: null,
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
    ...overrides,
  }
}

describe('Add Trade routing and sidebar navigation', () => {
  it('resolves /add-trade as a protected workspace route and highlights sidebar item', async () => {
    const { authRoute, DashboardSidebar, close } = await loadModules()
    try {
      assert.equal(authRoute.ROUTE_PATHS['add-trade'], '/add-trade')
      assert.equal(authRoute.resolveRoute('/add-trade'), 'add-trade')
      assert.equal(authRoute.isProtectedRoute('add-trade'), true)

      const html = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'add-trade',
        }),
      )
      const labels = [...html.matchAll(/class="dash-nav-item__label">([^<]+)</g)].map((m) => m[1])
      assert.deepEqual(labels.slice(0, 4), ['Dashboard', 'Trades', 'Journal', 'Add Trade'])
      assert.match(
        html,
        /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Add Trade<\/span><\/button>/s,
      )
    } finally {
      await close()
    }
  })
})

describe('V4 Add Trade validation and payload building', () => {
  it('requires accountId, instrument, side, status, and positive quantity', async () => {
    const { validation, close } = await loadModules()
    try {
      const eligible = validation.getEligibleTradingAccounts(ACCOUNTS)

      const missing = validation.validateTradeCreateForm(
        {
          ...validation.createInitialTradeCreateFormValues(''),
          instrument: '   ',
          side: 'INVALID',
          status: 'INVALID',
          quantity: '',
        },
        eligible,
      )
      assert.ok(missing.accountId)
      assert.ok(missing.instrument)
      assert.ok(missing.side)
      assert.ok(missing.status)
      assert.ok(missing.quantity)

      const zeroQty = validation.validateTradeCreateForm(
        {
          ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
          instrument: 'EURUSD',
          side: 'BUY',
          status: 'OPEN',
          quantity: '0',
        },
        eligible,
      )
      assert.ok(zeroQty.quantity)
    } finally {
      await close()
    }
  })

  it('allows minimal OPEN trade with 5 required fields, omits blank optionals, preserves explicit zero', async () => {
    const { validation, close } = await loadModules()
    try {
      const eligible = [ACCOUNTS[0]]
      const minimalForm = {
        ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
        instrument: 'EURUSD',
        side: 'BUY',
        status: 'OPEN',
        quantity: '1000',
      }
      assert.deepEqual(validation.validateTradeCreateForm(minimalForm, eligible), {})

      const minimalPayload = validation.buildTradeCreatePayload(minimalForm)
      assert.deepEqual(minimalPayload, {
        accountId: ACTIVE_USD_ID,
        instrument: 'EURUSD',
        side: 'BUY',
        status: 'OPEN',
        quantity: '1000',
      })
      assert.equal('entryPrice' in minimalPayload, false)
      assert.equal('openedAt' in minimalPayload, false)
      assert.equal('fees' in minimalPayload, false)
      assert.equal('swapFee' in minimalPayload, false)
      assert.equal('exitPrice' in minimalPayload, false)
      assert.equal('closedAt' in minimalPayload, false)
      assert.equal('grossPnl' in minimalPayload, false)
      assert.equal('netPnl' in minimalPayload, false)
      assert.equal('rMultiple' in minimalPayload, false)
      assert.equal('assetClass' in minimalPayload, false)
      assert.equal('userId' in minimalPayload, false)
      assert.equal('tradeNumber' in minimalPayload, false)

      // Explicit zero fees and swapFee must be preserved as "0"
      const explicitZeroForm = { ...minimalForm, fees: '0', swapFee: '0' }
      assert.deepEqual(validation.validateTradeCreateForm(explicitZeroForm, eligible), {})
      const zeroPayload = validation.buildTradeCreatePayload(explicitZeroForm)
      assert.equal(zeroPayload.fees, '0')
      assert.equal(zeroPayload.swapFee, '0')
    } finally {
      await close()
    }
  })

  it('rejects every closing field when status is OPEN and omits them from payload', async () => {
    const { validation, close } = await loadModules()
    try {
      const eligible = [ACCOUNTS[0]]
      const openWithClosing = {
        ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
        instrument: 'EURUSD',
        side: 'BUY',
        status: 'OPEN',
        quantity: '100',
        exitPrice: '1.10',
        closedAtLocal: '2026-12-10T11:00',
        grossPnl: '10.00',
        netPnl: '9.00',
        rMultiple: '1.5',
      }
      const errors = validation.validateTradeCreateForm(openWithClosing, eligible)
      assert.ok(errors.exitPrice)
      assert.ok(errors.closedAt)
      assert.ok(errors.grossPnl)
      assert.ok(errors.netPnl)
      assert.ok(errors.rMultiple)

      const payload = validation.buildTradeCreatePayload(openWithClosing)
      assert.equal('exitPrice' in payload, false)
      assert.equal('closedAt' in payload, false)
      assert.equal('grossPnl' in payload, false)
      assert.equal('netPnl' in payload, false)
      assert.equal('rMultiple' in payload, false)
    } finally {
      await close()
    }
  })

  it('allows CLOSED trades with all 5 closing fields null or populated independently and supports negatives', async () => {
    const { validation, close } = await loadModules()
    try {
      const eligible = validation.getEligibleTradingAccounts(ACCOUNTS)

      // All 5 closing fields blank is valid
      const allNullClosed = {
        ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
        instrument: 'BTCUSD',
        side: 'SELL',
        status: 'CLOSED',
        quantity: '0.5',
      }
      assert.deepEqual(validation.validateTradeCreateForm(allNullClosed, eligible), {})
      assert.deepEqual(validation.buildTradeCreatePayload(allNullClosed), {
        accountId: ACTIVE_USD_ID,
        instrument: 'BTCUSD',
        side: 'SELL',
        status: 'CLOSED',
        quantity: '0.5',
      })

      // Single closing field (no pairing required)
      for (const [key, val] of [
        ['exitPrice', '1.1050'],
        ['closedAtLocal', '2026-12-10T11:30'],
        ['grossPnl', '-19.00'],
        ['netPnl', '-17.25'],
        ['rMultiple', '-0.8625'],
      ]) {
        const single = { ...allNullClosed, [key]: val }
        assert.deepEqual(
          validation.validateTradeCreateForm(single, eligible),
          {},
          `Expected CLOSED trade with only ${key} to be valid`,
        )
      }

      // Invalid optional values and reversed timestamps
      const badClosed = validation.validateTradeCreateForm(
        {
          accountId: '',
          strategyId: '',
          instrument: '   ',
          side: 'BUY',
          status: 'CLOSED',
          entryPrice: '0',
          exitPrice: '-1',
          quantity: '-5',
          stopLoss: '',
          takeProfit: '',
          openedAtLocal: '2026-12-10T12:00',
          closedAtLocal: '2026-12-10T10:00',
          plannedRisk: '-1',
          fees: '-2',
          swapFee: 'nope',
          grossPnl: '1.23456',
          netPnl: 'bad',
          rMultiple: '1.12345',
          notes: 'x'.repeat(10001),
        },
        eligible,
      )
      assert.ok(badClosed.accountId)
      assert.ok(badClosed.instrument)
      assert.ok(badClosed.entryPrice)
      assert.ok(badClosed.exitPrice)
      assert.ok(badClosed.quantity)
      assert.ok(badClosed.closedAt) // precedes openedAt
      assert.ok(badClosed.plannedRisk)
      assert.ok(badClosed.fees)
      assert.ok(badClosed.swapFee)
      assert.ok(badClosed.grossPnl)
      assert.ok(badClosed.netPnl)
      assert.ok(badClosed.rMultiple)
      assert.ok(badClosed.notes)

      // Negative manual financial values are preserved verbatim & hybrid Net P&L auto-calculates
      const validManual = {
        accountId: ACTIVE_USD_ID,
        strategyId: STRATEGY_ID,
        instrument: 'XAUUSD',
        side: 'SELL',
        status: 'CLOSED',
        entryPrice: '2650.50',
        exitPrice: '2660.00',
        quantity: '2',
        stopLoss: '',
        takeProfit: '',
        openedAtLocal: '2026-12-10T10:00',
        closedAtLocal: '2026-12-10T11:30',
        plannedRisk: '20',
        fees: '1.50',
        swapFee: '-3.25',
        grossPnl: '-19.00',
        netPnl: '-17.25',
        rMultiple: '-0.8625',
        notes: 'Stopped out',
      }
      assert.deepEqual(validation.validateTradeCreateForm(validManual, eligible), {})
      const payload = validation.buildTradeCreatePayload(validManual)
      assert.equal(payload.grossPnl, '-19.00')
      assert.equal(payload.netPnl, '-17.25')
      assert.equal(payload.rMultiple, '-0.8625')
      assert.equal(payload.swapFee, '-3.25')
      assert.equal('assetClass' in payload, false)

      // D-02 hybrid calculation helper (exact BigInt math, zero float loss)
      assert.deepEqual(validation.computeHybridNetPnl('100', '5', '2'), { mode: 'auto', value: '93.00' })
      assert.deepEqual(validation.computeHybridNetPnl('100', '5', '-2'), { mode: 'auto', value: '97.00' })
      assert.deepEqual(validation.computeHybridNetPnl('0', '0', '0'), { mode: 'auto', value: '0.00' })
      assert.deepEqual(validation.computeHybridNetPnl('100.1234', '0.1234', '0'), { mode: 'auto', value: '100.00' })
      assert.deepEqual(validation.computeHybridNetPnl('100.1235', '0', '0'), { mode: 'auto', value: '100.1235' })
      assert.deepEqual(validation.computeHybridNetPnl('100', '5', ''), { mode: 'manual' })
      assert.deepEqual(validation.computeHybridNetPnl('100', '', '2'), { mode: 'manual' })
      assert.deepEqual(validation.computeHybridNetPnl('', '5', '2'), { mode: 'manual' })
      assert.deepEqual(validation.computeHybridNetPnl('', '', ''), { mode: 'manual' })
      assert.deepEqual(validation.computeHybridNetPnl('100', '-1', '2'), { mode: 'manual' })

      // Auto mode overrides stale manual netPnl cleanly in payload
      const autoPayload = validation.buildTradeCreatePayload({
        ...validManual,
        grossPnl: '100',
        fees: '5',
        swapFee: '2',
        netPnl: '999',
      })
      assert.equal(autoPayload.netPnl, '93.00')
    } finally {
      await close()
    }
  })

  it('posts V4 JSON payload with Bearer token and accepts nullable response fields', async () => {
    const { tradesApi, dashboardApi, tradeDetailsFormat, authSession, close } = await loadModules()
    try {
      authSession.setSession({
        accessToken: 'token-abc',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: USER,
      })

      let captured = null
      globalThis.fetch = async (url, init) => {
        captured = { url: String(url), init }
        return new Response(
          JSON.stringify(
            makeDetailResponse({
              entryPrice: null,
              fees: null,
              swapFee: null,
              openedAt: null,
              tradeDate: null,
            }),
          ),
          {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          },
        )
      }

      const result = await tradesApi.createTrade({
        accountId: ACTIVE_USD_ID,
        instrument: 'EURUSD',
        side: 'BUY',
        status: 'OPEN',
        quantity: '100',
      })
      assert.equal(result.ok, true)
      assert.equal(result.status, 201)
      assert.equal(result.data.entryPrice, null)
      assert.equal(result.data.fees, null)
      assert.equal(result.data.swapFee, null)
      assert.equal(result.data.openedAt, null)
      assert.equal(captured.init.method, 'POST')
      assert.equal(captured.init.headers.Authorization, 'Bearer token-abc')
      assert.deepEqual(JSON.parse(captured.init.body), {
        accountId: ACTIVE_USD_ID,
        instrument: 'EURUSD',
        side: 'BUY',
        status: 'OPEN',
        quantity: '100',
      })

      // RecentTradeItem validator accepts nullable entryPrice/fees/swapFee/openedAt
      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({
            accountId: ACTIVE_USD_ID,
            currency: 'USD',
            trades: [
              {
                id: CREATED_TRADE_ID,
                tradeNumber: 1,
                instrument: 'EURUSD',
                assetClass: 'FOREX',
                side: 'BUY',
                status: 'OPEN',
                strategyId: null,
                strategyName: null,
                entryPrice: null,
                exitPrice: null,
                quantity: '100.00000000',
                fees: null,
                swapFee: null,
                plannedRisk: null,
                netPnl: null,
                rMultiple: null,
                openedAt: null,
                closedAt: null,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      const recent = await dashboardApi.getRecentTrades(ACTIVE_USD_ID)
      assert.equal(recent.ok, true)
      assert.equal(recent.data.trades[0].entryPrice, null)
      assert.equal(recent.data.trades[0].fees, null)
      assert.equal(recent.data.trades[0].swapFee, null)
      assert.equal(recent.data.trades[0].openedAt, null)

      // sumFeesAndSwap partial-null semantics (scale 4)
      assert.equal(tradeDetailsFormat.sumFeesAndSwap(null, null), null)
      assert.equal(tradeDetailsFormat.sumFeesAndSwap('5.00', null), '5.0000')
      assert.equal(tradeDetailsFormat.sumFeesAndSwap(null, '-2.25'), '-2.2500')
      assert.equal(tradeDetailsFormat.sumFeesAndSwap('5.00', '-2.25'), '2.7500')
    } finally {
      await close()
    }
  })
})

describe('Optional screenshot staging and retry without duplicate trade', () => {
  it('groups batches by category+timeframe and skips already uploaded items on retry', async () => {
    const { pendingScreenshots, close } = await loadModules()
    try {
      const f1 = new File(['a'], 'entry1.png', { type: 'image/png' })
      const f2 = new File(['b'], 'exit1.png', { type: 'image/png' })
      const items = [
        {
          localId: '1',
          category: 'ENTRY',
          timeframe: '15m',
          file: f1,
          previewUrl: null,
          status: 'pending',
          errorMessage: null,
        },
        {
          localId: '2',
          category: 'EXIT',
          timeframe: '1H',
          file: f2,
          previewUrl: null,
          status: 'pending',
          errorMessage: null,
        },
      ]

      const calls = []
      const firstOutcome = await pendingScreenshots.uploadPendingScreenshotBatches(
        CREATED_TRADE_ID,
        items,
        async (tradeId, category, timeframe, files) => {
          calls.push({ tradeId, category, timeframe, count: files.length })
          if (category === 'EXIT') {
            return { ok: false, code: 'NETWORK_ERROR', message: 'Upload timeout' }
          }
          return { ok: true, status: 201, data: {} }
        },
      )

      assert.equal(firstOutcome.uploadedCount, 1)
      assert.equal(firstOutcome.failedCount, 1)
      assert.equal(firstOutcome.updatedItems[0].status, 'uploaded')
      assert.equal(firstOutcome.updatedItems[1].status, 'failed')

      // Retry should ONLY upload EXIT batch, never re-upload ENTRY
      calls.length = 0
      const retryOutcome = await pendingScreenshots.uploadPendingScreenshotBatches(
        CREATED_TRADE_ID,
        firstOutcome.updatedItems,
        async (tradeId, category, timeframe, files) => {
          calls.push({ tradeId, category, timeframe, count: files.length })
          return { ok: true, status: 201, data: {} }
        },
      )

      assert.deepEqual(calls, [
        { tradeId: CREATED_TRADE_ID, category: 'EXIT', timeframe: '1H', count: 1 },
      ])
      assert.equal(retryOutcome.uploadedCount, 1)
      assert.equal(retryOutcome.failedCount, 0)
      assert.equal(retryOutcome.updatedItems[0].status, 'uploaded')
      assert.equal(retryOutcome.updatedItems[1].status, 'uploaded')
    } finally {
      await close()
    }
  })
})

describe('V4 AddTradePage SSR rendering contracts', () => {
  it('shows 5 required fields, disables closing fields for OPEN, removes Asset Class and previews', async () => {
    const { AddTradePage, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(AddTradePage, {
          user: USER,
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            accounts: ACCOUNTS,
            strategies: STRATEGIES,
          },
        }),
      )

      // Removed fields and previews
      assert.doesNotMatch(html, />Asset Class/)
      assert.doesNotMatch(html, /Gross P&amp;L \(Calculated\)/)
      assert.doesNotMatch(html, /Net P&amp;L \(Calculated\)/)
      assert.doesNotMatch(html, /R Multiple \(Calculated\)/)
      assert.doesNotMatch(html, /Old Archived/)

      // Exactly 5 required '*' markers
      const requiredLabels = [...html.matchAll(/class="trades-field__label">([^<]*\*)/g)].map((m) =>
        m[1].trim(),
      )
      assert.deepEqual(requiredLabels, [
        'Instrument *',
        'Side *',
        'Status *',
        'Trading Account *',
        'Quantity *',
      ])

      // OPEN disables all 5 closing fields
      for (const field of ['exitPrice', 'closedAt', 'grossPnl', 'netPnl', 'rMultiple']) {
        assert.match(
          html,
          new RegExp(`id="[^"]*-${field}"[^>]*disabled=""`),
          `Expected ${field} to be disabled when status is OPEN`,
        )
      }

      // Optional Entry and Exit screenshot panels with timeframes
      assert.match(html, /Entry Screenshots/)
      assert.match(html, /Exit Screenshots/)
      assert.match(html, />1m</)
      assert.match(html, />15m</)
      assert.match(html, />4H</)
      assert.match(html, />1D</)
      assert.match(html, />Save Trade<\/button>/)
      assert.match(html, />Cancel<\/button>/)
    } finally {
      await close()
    }
  })

  it('enables all 5 closing fields independently when status is CLOSED', async () => {
    const { AddTradePage, validation, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(AddTradePage, {
          user: USER,
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            accounts: [ACCOUNTS[0]],
            strategies: [],
            values: {
              ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
              status: 'CLOSED',
            },
          },
        }),
      )

      for (const field of ['exitPrice', 'closedAt', 'grossPnl', 'netPnl', 'rMultiple']) {
        const tag = html.match(new RegExp(`<input[^>]*id="[^"]*-${field}"[^>]*>`))
        assert.ok(tag, `Expected ${field} input to be rendered`)
        assert.doesNotMatch(tag[0], /disabled=""/, `Expected ${field} to be enabled for CLOSED`)
      }
      assert.match(html, /placeholder="Manual \(negative allowed\)"/)
      assert.match(html, /placeholder="Manual \(e\.g\. 2\.5 or -1\)"/)
    } finally {
      await close()
    }
  })

  it('locks trade form and shows retry without duplicate trade when screenshot upload fails after save', async () => {
    const { AddTradePage, close } = await loadModules()
    try {
      const failedItem = {
        localId: 'ss-1',
        category: 'ENTRY',
        timeframe: '15m',
        file: new File(['img'], 'entry-chart.png', { type: 'image/png' }),
        previewUrl: null,
        status: 'failed',
        errorMessage: 'Network error',
      }
      const html = renderToStaticMarkup(
        React.createElement(AddTradePage, {
          user: USER,
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            accounts: [ACCOUNTS[0]],
            strategies: [],
            createdTrade: makeDetailResponse(),
            pendingScreenshots: [failedItem],
            screenshotFailureMessage:
              'Trade #1 (EURUSD) was saved, but 1 screenshot failed to upload.',
          },
        }),
      )

      assert.match(html, /Trade #1 \(EURUSD\) was saved/)
      assert.match(html, />Retry Screenshot Uploads<\/button>/)
      assert.match(html, />Continue to Trade Details<\/button>/)
      assert.doesNotMatch(html, />Save Trade<\/button>/)
      assert.match(html, /id="[^"]*-instrument"[^>]*disabled=""/)
    } finally {
      await close()
    }
  })

  it('validates optional Stop Loss / Take Profit and strict 8/4 decimal precision with trailing zeros', async () => {
    const { validation, AddTradePage, close } = await loadModules()
    try {
      const eligible = [ACCOUNTS[0]]
      const base = {
        ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
        instrument: 'AAPL',
        side: 'BUY',
        status: 'CLOSED',
        quantity: '1',
      }

      // Valid exact max scales and trailing zeros beyond scale
      const validPrec = {
        ...base,
        entryPrice: '1.12345678',
        exitPrice: '1.250000000',
        quantity: '1.123456780',
        stopLoss: '1.05000001',
        takeProfit: '1.40000002',
        fees: '100.00000',
        swapFee: '-2.12340',
        plannedRisk: '50.123400',
        grossPnl: '100.1234',
        netPnl: '-50.56780',
        rMultiple: '-1.23450',
      }
      assert.deepEqual(validation.validateTradeCreateForm(validPrec, eligible), {})
      const payload = validation.buildTradeCreatePayload(validPrec)
      assert.equal(payload.stopLoss, '1.05000001')
      assert.equal(payload.takeProfit, '1.40000002')

      // Blank SL/TP omitted on create
      assert.equal('stopLoss' in validation.buildTradeCreatePayload(base), false)
      assert.equal('takeProfit' in validation.buildTradeCreatePayload(base), false)

      // Zero/negative SL/TP and excess non-zero decimal digits rejected
      const badPrec = validation.validateTradeCreateForm(
        {
          ...base,
          entryPrice: '1.123456789',
          exitPrice: '1.123456789',
          quantity: '1.123456789',
          stopLoss: '0',
          takeProfit: '1.123456789',
          fees: '1.12345',
          swapFee: '-1.12345',
          plannedRisk: '1.12345',
          grossPnl: '100.12345',
          netPnl: '-100.12345',
          rMultiple: '1.12345',
        },
        eligible,
      )
      for (const k of [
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
        assert.ok(badPrec[k], `Expected precision/value error for ${k}`)
      }

      // SSR: Stop Loss and Take Profit render enabled on OPEN trades too
      const openHtml = renderToStaticMarkup(
        React.createElement(AddTradePage, {
          user: USER,
          onCancel: () => {},
          onSaved: () => {},
          initialState: { status: 'ready', accounts: eligible, strategies: [] },
        }),
      )
      for (const field of ['stopLoss', 'takeProfit']) {
        const tag = openHtml.match(new RegExp(`<input[^>]*id="[^"]*-${field}"[^>]*>`))
        assert.ok(tag, `Expected ${field} input to be rendered on AddTradePage`)
        assert.doesNotMatch(tag[0], /disabled=""/, `Expected ${field} to be enabled on OPEN`)
      }
    } finally {
      await close()
    }
  })

  it('D-01 regression: rejects blank/invalid status without coercing to CLOSED and preserves OPEN/CLOSED', async () => {
    const { validation, AddTradePage, close } = await loadModules()
    try {
      const eligible = [ACCOUNTS[0]]
      const base = {
        ...validation.createInitialTradeCreateFormValues(ACTIVE_USD_ID),
        instrument: 'EURUSD',
        side: 'BUY',
        quantity: '0.10',
      }

      // OPEN remains OPEN; CLOSED remains CLOSED
      assert.deepEqual(validation.validateTradeCreateForm({ ...base, status: 'OPEN' }, eligible), {})
      assert.equal(validation.buildTradeCreatePayload({ ...base, status: 'OPEN' }).status, 'OPEN')
      assert.deepEqual(validation.validateTradeCreateForm({ ...base, status: 'CLOSED' }, eligible), {})
      assert.equal(validation.buildTradeCreatePayload({ ...base, status: 'CLOSED' }).status, 'CLOSED')

      // Empty and invalid status values are rejected (never treated as CLOSED)
      for (const badStatus of ['', '   ', 'PENDING', 'INVALID']) {
        const errors = validation.validateTradeCreateForm({ ...base, status: badStatus }, eligible)
        assert.equal(errors.status, 'Status is required (OPEN or CLOSED).')
      }

      // Invalid status initial state shows error alert and keeps OPEN/CLOSED options only
      const badStatusHtml = renderToStaticMarkup(
        React.createElement(AddTradePage, {
          user: USER,
          onCancel: () => {},
          onSaved: () => {},
          initialState: {
            status: 'ready',
            accounts: eligible,
            strategies: [],
            values: { ...base, status: '' },
            fieldErrors: { status: 'Status is required (OPEN or CLOSED).' },
          },
        }),
      )
      assert.match(badStatusHtml, /Status is required \(OPEN or CLOSED\)\./)
      assert.doesNotMatch(badStatusHtml, /<option[^>]*value="CLOSED"[^>]*selected=""/)
    } finally {
      await close()
    }
  })
})
