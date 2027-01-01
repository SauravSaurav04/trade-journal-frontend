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
    const journalPageModule = await server.ssrLoadModule('/src/pages/JournalPage.tsx')
    const journalSelectionModule = await server.ssrLoadModule('/src/utils/journalSelection.ts')
    const tradeListModule = await server.ssrLoadModule('/src/components/journal/JournalTradeList.tsx')
    const tradeCardModule = await server.ssrLoadModule('/src/components/journal/JournalTradeCard.tsx')
    const orchestratorModule = await server.ssrLoadModule('/src/services/tradesOrchestrator.ts')

    return {
      JournalPage: journalPageModule.JournalPage,
      resolveDefaultJournalTradeId: journalSelectionModule.resolveDefaultJournalTradeId,
      JournalTradeList: tradeListModule.JournalTradeList,
      JournalTradeCard: tradeCardModule.JournalTradeCard,
      createTradesOrchestrator: orchestratorModule.createTradesOrchestrator,
      TRADES_SEARCH_MAX_LENGTH: orchestratorModule.TRADES_SEARCH_MAX_LENGTH,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_1 = '11111111-1111-1111-1111-111111111111'
const ACCOUNT_2 = '99999999-9999-9999-9999-999999999999'
const TRADE_WIN_ID = '22222222-2222-2222-2222-222222222222'
const TRADE_LOSS_ID = '33333333-3333-3333-3333-333333333333'
const TRADE_BE_ID = '44444444-4444-4444-4444-444444444444'
const TRADE_OPEN_ID = '55555555-5555-5555-5555-555555555555'
const OTHER_TRADE_ID = '66666666-6666-6666-6666-666666666666'

const SAMPLE_USER = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  firstName: 'Saurav',
  lastName: 'Kumar',
  email: 'saurav@example.com',
  role: 'USER',
}

function makeAccount(overrides = {}) {
  return {
    id: ACCOUNT_1,
    name: 'Main Live',
    broker: 'IC Markets',
    accountType: 'LIVE',
    currency: 'USD',
    initialBalance: '10000.0000',
    archived: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function makeSampleTrades() {
  return [
    {
      id: TRADE_WIN_ID,
      tradeNumber: 38,
      instrument: 'EURUSD',
      assetClass: 'FOREX',
      side: 'BUY',
      status: 'CLOSED',
      strategyId: null,
      strategyName: 'Breakout',
      entryPrice: '1.06862000',
      exitPrice: '1.06950000',
      quantity: '1.00000000',
      stopLoss: '1.06800000',
      takeProfit: '1.07000000',
      fees: '2.5000',
      swapFee: '0.0000',
      plannedRisk: '100.0000',
      grossPnl: '252.5000',
      netPnl: '250.0000',
      rMultiple: '2.5000',
      openedAt: '2026-12-30T08:00:00Z',
      closedAt: '2026-12-30T11:45:00Z',
      tradeDate: '2026-12-30T11:45:00Z',
    },
    {
      id: TRADE_LOSS_ID,
      tradeNumber: 37,
      instrument: 'GBPJPY_LONG_SYMBOL_NAME_TEST',
      assetClass: 'FOREX',
      side: 'SELL',
      status: 'CLOSED',
      strategyId: null,
      strategyName: null,
      entryPrice: '198.50000000',
      exitPrice: '199.10000000',
      quantity: '0.50000000',
      stopLoss: '199.00000000',
      takeProfit: '197.00000000',
      fees: '3.0000',
      swapFee: '0.5000',
      plannedRisk: '100.0000',
      grossPnl: '-116.5000',
      netPnl: '-120.0000',
      rMultiple: '-1.2000',
      openedAt: '2026-12-29T08:00:00Z',
      closedAt: '2026-12-29T10:00:00Z',
      tradeDate: '2026-12-29T10:00:00Z',
    },
    {
      id: TRADE_BE_ID,
      tradeNumber: 36,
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
      openedAt: '2026-12-28T08:00:00Z',
      closedAt: '2026-12-28T10:00:00Z',
      tradeDate: '2026-12-28T10:00:00Z',
    },
    {
      id: TRADE_OPEN_ID,
      tradeNumber: 35,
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
      swapFee: '0.0000',
      plannedRisk: null,
      grossPnl: null,
      netPnl: null,
      rMultiple: null,
      openedAt: '2026-12-27T09:00:00Z',
      closedAt: null,
      tradeDate: '2026-12-27T09:00:00Z',
    },
  ]
}

function makePageResponse(overrides = {}) {
  const trades = overrides.trades ?? makeSampleTrades()
  return {
    accountId: ACCOUNT_1,
    currency: 'USD',
    accountArchived: false,
    period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
    search: null,
    sortBy: 'TRADE_NUMBER',
    sortDir: 'DESC',
    page: 0,
    size: 10,
    totalElements: trades.length,
    totalPages: trades.length > 0 ? 1 : 0,
    trades,
    ...overrides,
  }
}

describe('Phase 3 JournalTradeCard rendering', () => {
  it('renders winning BUY, losing SELL, break-even, and OPEN cards with exact tone classes', async () => {
    const { JournalTradeCard, close } = await loadModules()
    try {
      const [win, loss, be, open] = makeSampleTrades()

      const winHtml = renderToStaticMarkup(
        React.createElement(JournalTradeCard, {
          trade: win,
          currency: 'USD',
          timezone: 'UTC',
          isSelected: true,
          onSelect: () => {},
        }),
      )
      assert.match(winHtml, /journal-card--selected/)
      assert.match(winHtml, /aria-pressed="true"/)
      assert.match(winHtml, /data-selected="true"/)
      assert.match(winHtml, />EURUSD</)
      assert.match(winHtml, />#38</)
      assert.match(winHtml, /dash-trade-badge--buy[^>]*>BUY</)
      assert.match(winHtml, /Dec 30, 2026/)
      assert.match(winHtml, /trades-table__pnl--positive[^>]*>\+\$250\.00</)
      assert.match(winHtml, /trades-table__pnl--positive[^>]*>\+1 : 2\.50</)

      const lossHtml = renderToStaticMarkup(
        React.createElement(JournalTradeCard, {
          trade: loss,
          currency: 'USD',
          timezone: 'UTC',
          isSelected: false,
          onSelect: () => {},
        }),
      )
      assert.doesNotMatch(lossHtml, /journal-card--selected/)
      assert.match(lossHtml, /aria-pressed="false"/)
      assert.match(lossHtml, /title="GBPJPY_LONG_SYMBOL_NAME_TEST"/)
      assert.match(lossHtml, /dash-trade-badge--sell[^>]*>SELL</)
      assert.match(lossHtml, /trades-table__pnl--negative[^>]*>-\$120\.00</)
      assert.match(lossHtml, /trades-table__pnl--negative[^>]*>-1 : 1\.20</)

      const beHtml = renderToStaticMarkup(
        React.createElement(JournalTradeCard, {
          trade: be,
          currency: 'USD',
          timezone: 'UTC',
          isSelected: false,
          onSelect: () => {},
        }),
      )
      assert.match(beHtml, /trades-table__pnl--neutral[^>]*>\$0\.00</)
      assert.match(beHtml, /trades-table__pnl--neutral[^>]*>0 : 0</)

      const openHtml = renderToStaticMarkup(
        React.createElement(JournalTradeCard, {
          trade: open,
          currency: 'USD',
          timezone: 'UTC',
          isSelected: false,
          onSelect: () => {},
        }),
      )
      assert.match(openHtml, /Net P&amp;L unavailable/)
      assert.match(openHtml, /Average R:R unavailable/)
      assert.match(openHtml, /trades-table__cell--muted/)
    } finally {
      await close()
    }
  })
})

describe('Phase 3 JournalTradeList states & pagination', () => {
  it('renders search box, selected trade (case-insensitive UUID), and multi-page pagination', async () => {
    const { JournalTradeList, TRADES_SEARCH_MAX_LENGTH, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          tradesState: {
            status: 'success',
            data: makePageResponse({ totalElements: 24, totalPages: 3, page: 1, size: 10 }),
            error: null,
          },
          selectedAccountId: ACCOUNT_1,
          selectedTradeId: TRADE_WIN_ID.toUpperCase(),
          currency: 'USD',
          timezone: 'UTC',
          searchInput: 'EUR',
          searchQuery: 'EUR',
          page: 1,
          size: 10,
          onSearchChange: () => {},
          onSearchSubmit: () => {},
          onSearchClear: () => {},
          onSelectTrade: () => {},
          onPageChange: () => {},
          onPageSizeChange: () => {},
        }),
      )

      assert.match(html, new RegExp(`maxLength="${TRADES_SEARCH_MAX_LENGTH}"`))
      assert.match(html, /aria-label="Clear search"/)
      assert.match(html, /data-journal-list-status="ready"/)
      assert.match(html, /data-journal-trade-card="22222222-2222-2222-2222-222222222222"[^>]*data-selected="true"/)
      assert.match(html, /Showing 11 – 14 of 24 trades/)
      assert.match(html, /Page 2 of 3/)
      assert.match(html, /10 \/ page/)
      assert.match(html, /25 \/ page/)
      assert.match(html, /50 \/ page/)
      assert.match(html, /100 \/ page/)
      assert.match(html, /aria-label="Previous page"/)
      assert.match(html, /aria-label="Next page"/)
    } finally {
      await close()
    }
  })

  it('renders loading, empty (with and without search), awaiting-custom, and error states', async () => {
    const { JournalTradeList, close } = await loadModules()
    try {
      const baseProps = {
        selectedAccountId: ACCOUNT_1,
        selectedTradeId: null,
        currency: 'USD',
        timezone: 'UTC',
        searchInput: '',
        searchQuery: '',
        page: 0,
        size: 10,
        onSearchChange: () => {},
        onSearchSubmit: () => {},
        onSearchClear: () => {},
        onSelectTrade: () => {},
        onPageChange: () => {},
        onPageSizeChange: () => {},
        onRetry: () => {},
      }

      const loadingHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          tradesState: { status: 'loading', data: null, error: null },
        }),
      )
      assert.match(loadingHtml, /data-journal-list-status="loading"/)
      assert.match(loadingHtml, /journal-card-skeleton/)

      // Mismatched account data forces loading state to avoid flashing old account trades
      const switchingHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          selectedAccountId: ACCOUNT_2,
          tradesState: { status: 'success', data: makePageResponse(), error: null },
        }),
      )
      assert.match(switchingHtml, /data-journal-list-status="loading"/)

      const emptyHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          tradesState: { status: 'success', data: makePageResponse({ trades: [] }), error: null },
        }),
      )
      assert.match(emptyHtml, /data-journal-list-status="empty"/)
      assert.match(emptyHtml, /No trades found/)
      assert.match(emptyHtml, /No trades match the selected account and date range\./)

      const emptySearchHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          searchInput: '#999',
          searchQuery: '#999',
          tradesState: { status: 'success', data: makePageResponse({ trades: [] }), error: null },
        }),
      )
      assert.match(emptySearchHtml, /No trades match &quot;#999&quot;/)

      const customHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          awaitingCustomDates: true,
          tradesState: { status: 'idle', data: null, error: null },
        }),
      )
      assert.match(customHtml, /data-journal-list-status="awaiting-custom"/)
      assert.match(customHtml, /Select custom dates/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(JournalTradeList, {
          ...baseProps,
          tradesState: { status: 'error', data: null, error: 'Network error' },
        }),
      )
      assert.match(errorHtml, /data-journal-list-status="error"/)
      assert.match(errorHtml, /Network error/)
      assert.match(errorHtml, />Retry</)
    } finally {
      await close()
    }
  })
})

describe('Phase 3 JournalPage 3-column shell, filters & placeholders', () => {
  it('renders 3-column layout, active Journal sidebar, AccountSelector, DateRangeSelector, and placeholders only', async () => {
    const { JournalPage, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: TRADE_WIN_ID,
          initialState: {
            accountsStatus: 'success',
            accounts: [makeAccount()],
            selectedAccountId: ACCOUNT_1,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'success', data: makePageResponse(), error: null },
          },
        }),
      )

      // Sidebar active on Journal
      assert.match(html, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)

      // Header filters & user profile
      assert.match(html, /Trading Account/)
      assert.match(html, /Main Live \(IC Markets · LIVE · USD\)/)
      assert.match(html, /Date Range/)
      assert.match(html, />UTC</)
      assert.match(html, /<option value="ALL_TIME" selected="">All Time<\/option>/)
      assert.match(html, /Saurav Kumar/)

      // 3-column structure (Left, Center, Right all active)
      assert.match(html, /data-journal-workspace="true"/)
      assert.match(html, /data-journal-list-status="ready"/)
      assert.match(html, /data-journal-center="true"/)
      assert.match(html, /data-journal-right="true"/)

      // Center mounts trade details loading state during SSR for selected valid trade
      assert.match(html, /Loading trade details/)

      // Right column renders empty review sections and action buttons
      assert.match(html, /My Trade Review/)
      assert.match(html, /AI Trade Review/)
      assert.match(html, /What Went Well \(AI\)/)
      assert.match(html, /What Can Be Improved \(AI\)/)
      assert.match(html, />Export CSV</)
      assert.match(html, />Edit Journal</)
    } finally {
      await close()
    }
  })

  it('handles invalid trade ID, empty trades, archived account banner, and no-accounts state gracefully', async () => {
    const { JournalPage, close } = await loadModules()
    try {
      const invalidIdHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: 'not-a-uuid',
          initialState: {
            accountsStatus: 'success',
            accounts: [makeAccount()],
            selectedAccountId: ACCOUNT_1,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'success', data: makePageResponse(), error: null },
          },
        }),
      )
      assert.match(invalidIdHtml, /Invalid trade ID/)
      assert.match(invalidIdHtml, /data-journal-list-status="ready"/)

      const externalValidIdHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: OTHER_TRADE_ID,
          initialState: {
            accountsStatus: 'success',
            accounts: [makeAccount()],
            selectedAccountId: ACCOUNT_1,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'success', data: makePageResponse(), error: null },
          },
        }),
      )
      assert.match(externalValidIdHtml, /data-journal-center="true"/)
      assert.match(externalValidIdHtml, /Loading trade details/)

      const emptyTradesHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: null,
          initialState: {
            accountsStatus: 'success',
            accounts: [makeAccount()],
            selectedAccountId: ACCOUNT_1,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'success', data: makePageResponse({ trades: [] }), error: null },
          },
        }),
      )
      assert.match(emptyTradesHtml, /No trades to display/)
      assert.match(emptyTradesHtml, /data-journal-list-status="empty"/)

      const archivedHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: TRADE_WIN_ID,
          initialState: {
            accountsStatus: 'success',
            accounts: [makeAccount({ archived: true })],
            selectedAccountId: ACCOUNT_1,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: {
              status: 'success',
              data: makePageResponse({ accountArchived: true }),
              error: null,
            },
          },
        }),
      )
      assert.match(archivedHtml, /archived and read-only/)

      const noAccountsHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: SAMPLE_USER,
          selectedTradeId: null,
          initialState: {
            accountsStatus: 'success',
            accounts: [],
            selectedAccountId: null,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'idle', data: null, error: null },
          },
        }),
      )
      assert.match(noAccountsHtml, /No trading accounts yet/)
      assert.doesNotMatch(noAccountsHtml, /data-journal-workspace="true"/)
    } finally {
      await close()
    }
  })
})

describe('Phase 3 default selection & filter orchestration', () => {
  it('auto-selects first trade only on /journal with loaded non-empty trades', async () => {
    const { resolveDefaultJournalTradeId, close } = await loadModules()
    try {
      const pageData = makePageResponse()

      // Auto-selects first trade on /journal
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: null,
          awaitingCustomDates: false,
          tradesStatus: 'success',
          pageData,
        }),
        TRADE_WIN_ID,
      )

      // Stays on /journal when no trades exist
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: null,
          awaitingCustomDates: false,
          tradesStatus: 'success',
          pageData: makePageResponse({ trades: [] }),
        }),
        null,
      )

      // Never overrides a valid selected trade ID
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: TRADE_LOSS_ID,
          awaitingCustomDates: false,
          tradesStatus: 'success',
          pageData,
        }),
        null,
      )

      // Never overrides an explicit invalid trade ID in URL
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: 'invalid-uuid',
          awaitingCustomDates: false,
          tradesStatus: 'success',
          pageData,
        }),
        null,
      )

      // Waits when awaiting custom dates or still loading
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: null,
          awaitingCustomDates: true,
          tradesStatus: 'success',
          pageData,
        }),
        null,
      )
      assert.equal(
        resolveDefaultJournalTradeId({
          selectedTradeId: null,
          awaitingCustomDates: false,
          tradesStatus: 'loading',
          pageData: null,
        }),
        null,
      )
    } finally {
      await close()
    }
  })

  it('combines account, date range, UTC timezone, and search (#tradeNumber & instrument) through existing orchestrator', async () => {
    const { createTradesOrchestrator, close } = await loadModules()
    try {
      const queries = []
      const orch = createTradesOrchestrator(() => {}, {
        getTradingAccounts: async () => ({
          ok: true,
          status: 200,
          data: {
            accounts: [makeAccount(), makeAccount({ id: ACCOUNT_2, name: 'Funded' })],
          },
        }),
        getTrades: async (params) => {
          queries.push(params)
          return {
            ok: true,
            status: 200,
            data: makePageResponse({ accountId: params.accountId }),
          }
        },
      })

      await orch.loadAccounts()
      assert.equal(queries.length, 1)
      assert.equal(queries[0].accountId, ACCOUNT_1)
      assert.equal(queries[0].dateRange, 'ALL_TIME')
      assert.equal(queries[0].timezone, 'UTC')
      assert.equal(queries[0].sortBy, 'TRADE_NUMBER')
      assert.equal(queries[0].sortDir, 'DESC')

      orch.setSearch('#38')
      await Promise.resolve()
      assert.equal(queries.at(-1).search, '#38')
      assert.equal(queries.at(-1).accountId, ACCOUNT_1)
      assert.equal(queries.at(-1).dateRange, 'ALL_TIME')

      orch.selectAccount(ACCOUNT_2)
      await Promise.resolve()
      assert.equal(queries.at(-1).accountId, ACCOUNT_2)
      assert.equal(queries.at(-1).search, '#38')
      assert.equal(queries.at(-1).dateRange, 'ALL_TIME')

      orch.setDateRange('LAST_30_DAYS')
      await Promise.resolve()
      assert.equal(queries.at(-1).dateRange, 'LAST_30_DAYS')
      assert.equal(queries.at(-1).accountId, ACCOUNT_2)
      assert.equal(queries.at(-1).search, '#38')

      orch.dispose()
    } finally {
      await close()
    }
  })
})
