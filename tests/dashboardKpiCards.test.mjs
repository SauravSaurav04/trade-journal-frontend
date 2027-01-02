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
    const format = await server.ssrLoadModule('/src/utils/dashboardFormat.ts')
    const kpiModule = await server.ssrLoadModule('/src/components/dashboard/DashboardKpiCards.tsx')
    const orchestrator = await server.ssrLoadModule('/src/services/dashboardOrchestrator.ts')
    const pageModule = await server.ssrLoadModule('/src/pages/DashboardPage.tsx')
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')

    return {
      format,
      DashboardKpiCards: kpiModule.DashboardKpiCards,
      orchestrator,
      DashboardPage: pageModule.DashboardPage,
      authSession: authSession.authSession,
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
    totalSwapFees: '0.0000',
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
    },
    ...overrides,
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
  return {
    accountId,
    currency,
    trades: [],
  }
}

function extractKpiValue(html, kpiId) {
  const match = new RegExp(`data-kpi-value="${kpiId}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

function extractKpiSubtitle(html, kpiId) {
  const match = new RegExp(`data-kpi-subtitle="${kpiId}"[^>]*>([^<]*)<`).exec(html)
  return match ? match[1] : null
}

function extractKpiCardTag(html, kpiId) {
  const match = new RegExp(`<article[^>]*data-kpi="${kpiId}"[^>]*>`).exec(html)
  return match ? match[0] : null
}

async function flushAsync() {
  await new Promise((resolve) => setTimeout(resolve, 20))
}

afterEach(() => {
  restoreEnvironment()
})

describe('dashboard decimal formatting utilities', () => {
  it('formats currencies without floating-point precision loss', async () => {
    const { format, close } = await loadModules()
    try {
      assert.equal(format.formatCurrencyDecimal('1245.5000', 'USD'), '+$1,245.50')
      assert.equal(format.formatCurrencyDecimal('-320.2500', 'EUR'), '-€320.25')
      assert.equal(format.formatCurrencyDecimal('500.0000', 'GBP'), '+£500.00')
      assert.equal(format.formatCurrencyDecimal('12500.0000', 'INR'), '+₹12,500.00')
      assert.equal(format.formatCurrencyDecimal('12500.0000', 'JPY'), '+¥12,500')
      assert.equal(format.formatCurrencyDecimal('12500.2500', 'JPY'), '+¥12,500.25')
      assert.equal(format.formatCurrencyDecimal('150.7500', 'CHF'), '+CHF 150.75')
      assert.equal(format.formatCurrencyDecimal('-150.7500', 'CHF'), '-CHF 150.75')

      // Preserves sub-cent precision rather than rounding
      assert.equal(format.formatCurrencyDecimal('1245.5678', 'USD'), '+$1,245.5678')
      assert.equal(format.formatCurrencyDecimal('0.0025', 'USD'), '+$0.0025')

      // Preserves digits beyond Number.MAX_SAFE_INTEGER (9007199254740991)
      assert.equal(
        format.formatCurrencyDecimal('9007199254740993.1234', 'USD'),
        '+$9,007,199,254,740,993.1234',
      )

      // Zero and negative zero display as unsigned zero
      assert.equal(format.formatCurrencyDecimal('0.0000', 'USD'), '$0.00')
      assert.equal(format.formatCurrencyDecimal('-0.0000', 'USD'), '$0.00')
      assert.equal(format.getDecimalSign('0.0000'), 'zero')
      assert.equal(format.getDecimalSign('-0.0000'), 'zero')
      assert.equal(format.getDecimalSign('0.0001'), 'positive')
      assert.equal(format.getDecimalSign('-0.0001'), 'negative')
      assert.equal(format.getDecimalSign(null), 'none')

      // Fallback for missing or non-ISO currency codes
      assert.equal(format.formatCurrencyDecimal('42.5000', null), '+42.50')
      assert.equal(format.formatCurrencyDecimal('42.5000', 'BTC'), '+BTC 42.50')
      assert.equal(format.formatCurrencyDecimal(null, 'USD'), '—')
    } finally {
      await close()
    }
  })

  it('formats percentages, ratios, nulls, and infinite profit factor safely', async () => {
    const { format, close } = await loadModules()
    try {
      assert.equal(format.formatPercentDecimal('58.33'), '58.33%')
      assert.equal(format.formatPercentDecimal('50'), '50.00%')
      assert.equal(format.formatPercentDecimal('0.00'), '0.00%')
      assert.equal(format.formatPercentDecimal('58.3333'), '58.3333%')
      assert.equal(format.formatPercentDecimal(null), '—')

      assert.equal(format.formatRatioDecimal('1.30'), '1.30')
      assert.equal(format.formatRatioDecimal('2'), '2.00')
      assert.equal(format.formatRatioDecimal('2.2751'), '2.2751')
      assert.equal(format.formatRatioDecimal(null), '—')

      assert.deepEqual(format.formatProfitFactor(null, true), {
        display: '∞',
        isInfinite: true,
        isUnavailable: false,
      })
      assert.deepEqual(format.formatProfitFactor('999.00', true), {
        display: '∞',
        isInfinite: true,
        isUnavailable: false,
      })
      assert.deepEqual(format.formatProfitFactor(null, false), {
        display: '—',
        isInfinite: false,
        isUnavailable: true,
      })
      assert.deepEqual(format.formatProfitFactor('2.27', false), {
        display: '2.27',
        isInfinite: false,
        isUnavailable: false,
      })
    } finally {
      await close()
    }
  })
})

describe('DashboardKpiCards component', () => {
  it('displays all four KPI values from the exact backend summary response', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: { status: 'success', data: makeSummary(ACCOUNT_USD_ID), error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_USD_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractKpiValue(html, 'net-pnl'), '+$1,245.50')
      assert.equal(extractKpiSubtitle(html, 'net-pnl'), '14 trades · 12 closed · 2 open')
      assert.match(extractKpiCardTag(html, 'net-pnl'), /dash-kpi-card--positive/)

      assert.equal(extractKpiValue(html, 'win-rate'), '58.33%')
      assert.equal(extractKpiValue(html, 'rr-ratio'), '1.30')
      assert.equal(extractKpiValue(html, 'profit-factor'), '2.27')
      assert.match(html, /aria-busy="false"/)
    } finally {
      await close()
    }
  })

  it('applies positive, negative, and zero Net P&L treatments accurately', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const positiveHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '0.0025',
              totalTrades: 1,
              totalClosedTrades: 1,
              openTradesCount: 0,
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(positiveHtml, 'net-pnl'), '+$0.0025')
      assert.equal(extractKpiSubtitle(positiveHtml, 'net-pnl'), '1 trade · 1 closed · 0 open')
      assert.match(extractKpiCardTag(positiveHtml, 'net-pnl'), /dash-kpi-card--positive/)

      // Mixed trade count example (4 total: 3 closed, 1 open)
      const mixedHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '60.0000',
              totalTrades: 4,
              totalClosedTrades: 3,
              openTradesCount: 1,
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(mixedHtml, 'net-pnl'), '+$60.00')
      assert.equal(extractKpiSubtitle(mixedHtml, 'net-pnl'), '4 trades · 3 closed · 1 open')

      const negativeHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, { netPnl: '-412.7500' }),
            error: null,
          },
          currency: 'EUR',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(negativeHtml, 'net-pnl'), '-€412.75')
      assert.match(extractKpiCardTag(negativeHtml, 'net-pnl'), /dash-kpi-card--negative/)

      const zeroHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '0.0000',
              winRate: null,
              riskRewardRatio: null,
              profitFactor: null,
              profitFactorInfinite: false,
              totalTrades: 0,
              totalClosedTrades: 0,
              openTradesCount: 0,
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(zeroHtml, 'net-pnl'), '$0.00')
      assert.equal(extractKpiSubtitle(zeroHtml, 'net-pnl'), '0 trades · 0 closed · 0 open')
      assert.match(extractKpiCardTag(zeroHtml, 'net-pnl'), /dash-kpi-card--neutral/)
      assert.doesNotMatch(extractKpiCardTag(zeroHtml, 'net-pnl'), /dash-kpi-card--muted/)
    } finally {
      await close()
    }
  })

  it('displays em dash for null KPI values and never displays null as zero', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              netPnl: '0.0000',
              winRate: null,
              riskRewardRatio: null,
              profitFactor: null,
              profitFactorInfinite: false,
              totalClosedTrades: 0,
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractKpiValue(html, 'net-pnl'), '$0.00')
      assert.equal(extractKpiValue(html, 'win-rate'), '—')
      assert.equal(extractKpiValue(html, 'rr-ratio'), '—')
      assert.equal(extractKpiValue(html, 'profit-factor'), '—')

      assert.match(extractKpiCardTag(html, 'win-rate'), /dash-kpi-card--muted/)
      assert.match(extractKpiCardTag(html, 'rr-ratio'), /dash-kpi-card--muted/)
      assert.match(extractKpiCardTag(html, 'profit-factor'), /dash-kpi-card--muted/)
      assert.equal(extractKpiSubtitle(html, 'win-rate'), 'No closed trades')
      assert.equal(extractKpiSubtitle(html, 'rr-ratio'), 'No closed trades')
      assert.equal(extractKpiSubtitle(html, 'profit-factor'), 'No closed trades')
    } finally {
      await close()
    }
  })

  it('displays infinity symbol when profitFactorInfinite is true', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, {
              profitFactor: null,
              profitFactorInfinite: true,
              riskRewardRatio: null,
              winRate: '100.00',
            }),
            error: null,
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.equal(extractKpiValue(html, 'profit-factor'), '∞')
      assert.equal(extractKpiSubtitle(html, 'profit-factor'), 'No losing trades')
      assert.match(extractKpiCardTag(html, 'profit-factor'), /dash-kpi-card--gold/)
      assert.match(html, /aria-label="Infinity"/)
      assert.equal(extractKpiValue(html, 'rr-ratio'), '—')
      assert.equal(extractKpiSubtitle(html, 'rr-ratio'), 'Needs wins &amp; losses')
    } finally {
      await close()
    }
  })

  it('renders loading skeletons without stale KPI values', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: { status: 'loading', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /aria-busy="true"/)
      assert.equal(extractKpiValue(html, 'net-pnl'), null)
      assert.equal(extractKpiValue(html, 'win-rate'), null)
      assert.equal(extractKpiValue(html, 'rr-ratio'), null)
      assert.equal(extractKpiValue(html, 'profit-factor'), null)
      assert.equal((html.match(/dash-kpi-card--loading/g) ?? []).length, 4)
    } finally {
      await close()
    }
  })

  it('renders unavailable state on summary API error and prompts when awaiting custom dates', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const errorHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'error',
            data: null,
            error: 'Unable to load summary.',
          },
          currency: 'USD',
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(errorHtml, 'net-pnl'), '—')
      assert.equal(extractKpiSubtitle(errorHtml, 'net-pnl'), 'Unavailable')
      assert.equal(extractKpiValue(errorHtml, 'win-rate'), '—')
      assert.equal(extractKpiValue(errorHtml, 'rr-ratio'), '—')
      assert.equal(extractKpiValue(errorHtml, 'profit-factor'), '—')
      assert.match(errorHtml, /data-kpi-status="error"/)

      const customIdleHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: { status: 'idle', data: null, error: null },
          currency: 'USD',
          awaitingCustomDates: true,
        }),
      )
      assert.equal(extractKpiValue(customIdleHtml, 'net-pnl'), '—')
      assert.equal(extractKpiSubtitle(customIdleHtml, 'net-pnl'), 'Select custom dates')
    } finally {
      await close()
    }
  })

  it('guards against mismatched accountId in summary data by showing skeletons', async () => {
    const { DashboardKpiCards, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: {
            status: 'success',
            data: makeSummary(ACCOUNT_USD_ID, { netPnl: '9999.0000' }),
            error: null,
          },
          currency: 'EUR',
          selectedAccountId: ACCOUNT_EUR_ID,
          awaitingCustomDates: false,
        }),
      )

      assert.match(html, /aria-busy="true"/)
      assert.doesNotMatch(html, /9,999/)
      assert.equal(extractKpiValue(html, 'net-pnl'), null)
    } finally {
      await close()
    }
  })
})

describe('DashboardPage and orchestrator integration for KPI cards', () => {
  it('does not render fabricated KPI values in the initial/no-account state', async () => {
    const { DashboardPage, orchestrator, authSession, close } = await loadModules()
    try {
      authSession.setSession({
        accessToken: 'test-token',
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

      const pageHtml = renderToStaticMarkup(
        React.createElement(DashboardPage, {
          user: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            firstName: 'Alex',
            lastName: 'Trader',
            email: 'alex@example.com',
            role: 'USER',
          },
        }),
      )
      assert.doesNotMatch(pageHtml, /data-kpi-value=/)

      // Orchestrator with zero accounts exposes noAccounts empty state and never calls summary
      let summaryCalled = false
      const snapshots = []
      const orch = orchestrator.createDashboardOrchestrator(
        (state) => snapshots.push(state),
        {
          getTradingAccounts: async () => ({ ok: true, data: { accounts: [] } }),
          getSummary: async () => {
            summaryCalled = true
            return { ok: true, data: makeSummary(ACCOUNT_USD_ID) }
          },
          getPnlCurve: async () => ({ ok: true, data: makeCurve(ACCOUNT_USD_ID) }),
          getTradePnlCurve: async () => ({ ok: true, data: makeTradePnlCurve(ACCOUNT_USD_ID) }),
          getTradeOutcomes: async () => ({ ok: true, data: makeOutcomes(ACCOUNT_USD_ID) }),
          getRecentTrades: async () => ({ ok: true, data: makeRecentTrades(ACCOUNT_USD_ID) }),
        },
      )

      await orch.loadAccounts()
      const finalState = orch.getState()
      const emptyStates = orchestrator.computeDashboardEmptyStates(finalState)
      assert.equal(summaryCalled, false)
      assert.equal(emptyStates.noAccounts, true)
      assert.equal(finalState.selectedAccountId, null)
      assert.equal(finalState.summary.data, null)
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('clears stale KPIs while switching accounts and updates with the new account currency', async () => {
    const { DashboardKpiCards, orchestrator, close } = await loadModules()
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
              return {
                ok: true,
                data: makeSummary(ACCOUNT_USD_ID, {
                  currency: 'USD',
                  netPnl: '1245.5000',
                  winRate: '58.33',
                  riskRewardRatio: '1.30',
                  profitFactor: '2.27',
                }),
              }
            }
            return eurDeferred.promise
          },
          getPnlCurve: async (params) => ({
            ok: true,
            data: makeCurve(params.accountId, params.accountId === ACCOUNT_EUR_ID ? 'EUR' : 'USD'),
          }),
          getTradePnlCurve: async (params) => ({
            ok: true,
            data: makeTradePnlCurve(
              params.accountId,
              params.accountId === ACCOUNT_EUR_ID ? 'EUR' : 'USD',
            ),
          }),
          getTradeOutcomes: async (params) => ({
            ok: true,
            data: makeOutcomes(params.accountId, params.accountId === ACCOUNT_EUR_ID ? 'EUR' : 'USD'),
          }),
          getRecentTrades: async (accountId) => ({
            ok: true,
            data: makeRecentTrades(accountId, accountId === ACCOUNT_EUR_ID ? 'EUR' : 'USD'),
          }),
        },
      )

      await orch.loadAccounts()
      const usdSelected = latestState.accounts.find((a) => a.id === latestState.selectedAccountId)
      const usdHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: usdSelected?.currency ?? null,
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(usdHtml, 'net-pnl'), '+$1,245.50')

      // Switch to EUR account; while pending, stale USD value must not be visible
      orch.selectAccount(ACCOUNT_EUR_ID)
      const eurSelected = latestState.accounts.find((a) => a.id === latestState.selectedAccountId)
      const pendingHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: eurSelected?.currency ?? null,
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(pendingHtml, /aria-busy="true"/)
      assert.doesNotMatch(pendingHtml, /1,245\.50/)

      eurDeferred.resolve({
        ok: true,
        data: makeSummary(ACCOUNT_EUR_ID, {
          currency: 'EUR',
          netPnl: '-320.2500',
          winRate: '40.00',
          riskRewardRatio: '0.95',
          profitFactor: '0.78',
        }),
      })
      await flushAsync()

      const eurHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: eurSelected?.currency ?? null,
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(eurHtml, 'net-pnl'), '-€320.25')
      assert.equal(extractKpiValue(eurHtml, 'win-rate'), '40.00%')
      assert.equal(extractKpiValue(eurHtml, 'rr-ratio'), '0.95')
      assert.equal(extractKpiValue(eurHtml, 'profit-factor'), '0.78')
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('clears stale KPIs while changing date range and updates with empty-period values', async () => {
    const { DashboardKpiCards, orchestrator, close } = await loadModules()
    try {
      const monthDeferred = createDeferred()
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
              return {
                ok: true,
                data: makeSummary(ACCOUNT_USD_ID, {
                  netPnl: '250.0000',
                  winRate: '100.00',
                  riskRewardRatio: null,
                  profitFactor: null,
                  profitFactorInfinite: true,
                  totalClosedTrades: 2,
                }),
              }
            }
            return monthDeferred.promise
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
      const todayHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(todayHtml, 'net-pnl'), '+$250.00')
      assert.equal(extractKpiValue(todayHtml, 'profit-factor'), '∞')

      // Change date range to LAST_30_DAYS; stale TODAY KPIs must clear to skeletons
      orch.setDateRange('LAST_30_DAYS')
      const loadingHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.match(loadingHtml, /aria-busy="true"/)
      assert.doesNotMatch(loadingHtml, /250\.00/)
      assert.doesNotMatch(loadingHtml, /∞/)

      monthDeferred.resolve({
        ok: true,
        data: makeSummary(ACCOUNT_USD_ID, {
          period: {
            dateRange: 'LAST_30_DAYS',
            timezone: 'UTC',
            from: '2026-11-30T00:00:00Z',
            to: '2026-12-30T00:00:00Z',
          },
          netPnl: '0.0000',
          winRate: null,
          riskRewardRatio: null,
          profitFactor: null,
          profitFactorInfinite: false,
          totalClosedTrades: 0,
        }),
      })
      await flushAsync()

      const emptyPeriodHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(emptyPeriodHtml, 'net-pnl'), '$0.00')
      assert.equal(extractKpiValue(emptyPeriodHtml, 'win-rate'), '—')
      assert.equal(extractKpiValue(emptyPeriodHtml, 'rr-ratio'), '—')
      assert.equal(extractKpiValue(emptyPeriodHtml, 'profit-factor'), '—')
      orch.dispose()
    } finally {
      await close()
    }
  })

  it('preserves summary error state and clears error cleanly on retry', async () => {
    const { DashboardKpiCards, orchestrator, close } = await loadModules()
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
              return { ok: false, code: 'SERVER_ERROR', message: 'Summary endpoint failed.' }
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
      assert.equal(latestState.summary.status, 'error')
      assert.equal(latestState.summary.error, 'Summary endpoint failed.')

      const errorHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(errorHtml, 'net-pnl'), '—')
      assert.equal(extractKpiSubtitle(errorHtml, 'net-pnl'), 'Unavailable')

      await orch.refreshAll()
      assert.equal(latestState.summary.status, 'success')
      const recoveredHtml = renderToStaticMarkup(
        React.createElement(DashboardKpiCards, {
          summary: latestState.summary,
          currency: 'USD',
          selectedAccountId: latestState.selectedAccountId,
          awaitingCustomDates: false,
        }),
      )
      assert.equal(extractKpiValue(recoveredHtml, 'net-pnl'), '+$1,245.50')
      orch.dispose()
    } finally {
      await close()
    }
  })
})
