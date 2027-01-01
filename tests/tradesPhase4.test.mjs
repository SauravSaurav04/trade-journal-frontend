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
    const columns = await server.ssrLoadModule('/src/constants/tradeColumns.ts')
    const orchestrator = await server.ssrLoadModule('/src/services/tradesOrchestrator.ts')
    const hook = await server.ssrLoadModule('/src/hooks/useTradesData.ts')
    const toolbarModule = await server.ssrLoadModule('/src/components/trades/TradesToolbar.tsx')
    const tableModule = await server.ssrLoadModule('/src/components/trades/TradesTable.tsx')
    const paginationModule = await server.ssrLoadModule('/src/components/trades/TradesPagination.tsx')

    return {
      columns,
      orchestrator,
      SEARCH_DEBOUNCE_MS: hook.SEARCH_DEBOUNCE_MS,
      TradesToolbar: toolbarModule.TradesToolbar,
      TradesTable: tableModule.TradesTable,
      TradesPagination: paginationModule.TradesPagination,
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
  await new Promise((resolve) => setTimeout(resolve, 15))
}

const ACCOUNT_A = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Real USD',
  broker: 'IC Markets',
  accountType: 'FUNDED',
  currency: 'USD',
  initialBalance: '10000.0000',
  archived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

const ACCOUNT_B = {
  id: '22222222-2222-2222-2222-222222222222',
  name: 'Paper EUR',
  broker: null,
  accountType: 'PAPER',
  currency: 'EUR',
  initialBalance: '5000.0000',
  archived: false,
  createdAt: '2026-02-01T00:00:00Z',
  updatedAt: '2026-02-01T00:00:00Z',
}

function makeTrade(overrides = {}) {
  return {
    id: '33333333-3333-3333-3333-333333333333',
    tradeNumber: 38,
    instrument: 'EURUSD',
    assetClass: 'FOREX',
    side: 'BUY',
    status: 'CLOSED',
    strategyId: '44444444-4444-4444-4444-444444444444',
    strategyName: 'London Breakout',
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
    ...overrides,
  }
}

function makePageResponse(accountId, overrides = {}) {
  return {
    accountId,
    currency: accountId === ACCOUNT_B.id ? 'EUR' : 'USD',
    accountArchived: false,
    period: { dateRange: 'ALL_TIME', timezone: 'UTC', from: null, to: null },
    search: null,
    sortBy: 'TRADE_NUMBER',
    sortDir: 'DESC',
    page: 0,
    size: 10,
    totalElements: 38,
    totalPages: 4,
    trades: [makeTrade()],
    ...overrides,
  }
}

describe('Phase 4 column visibility configuration', () => {
  it('defines 12 default columns + 6 optional columns without Actions', async () => {
    const { columns, close } = await loadModules()
    try {
      const defaults = columns.TRADE_COLUMN_DEFINITIONS.filter((c) => !c.optional)
      const optionals = columns.TRADE_COLUMN_DEFINITIONS.filter((c) => c.optional)
      assert.equal(defaults.length, 12)
      assert.equal(optionals.length, 6)
      assert.equal(columns.DEFAULT_VISIBLE_TRADE_COLUMNS.length, 12)
      assert.ok(!columns.TRADE_COLUMN_DEFINITIONS.some((c) => c.key === 'actions'))

      // Toggle optional column on preserves canonical order
      const withStrategy = columns.toggleVisibleColumn(
        columns.createDefaultVisibleColumns(),
        'strategyName',
      )
      assert.equal(withStrategy.length, 13)
      assert.equal(withStrategy[12], 'strategyName')

      // Cannot hide the last remaining column
      const single = ['instrument']
      assert.deepEqual(columns.toggleVisibleColumn(single, 'instrument'), ['instrument'])
    } finally {
      await close()
    }
  })
})

describe('Phase 4 tradesOrchestrator combined behavior & race safety', () => {
  it('defaults to ALL_TIME, TRADE_NUMBER DESC, page 0, size 10 and preserves unrelated filters', async () => {
    const { orchestrator, SEARCH_DEBOUNCE_MS, close } = await loadModules()
    assert.equal(SEARCH_DEBOUNCE_MS, 300)

    const recordedCalls = []
    let latestState = null

    const store = orchestrator.createTradesOrchestrator(
      (s) => {
        latestState = s
      },
      {
        getTradingAccounts: async () => ({ ok: true, status: 200, data: { accounts: [ACCOUNT_A, ACCOUNT_B] } }),
        getTrades: async (params) => {
          recordedCalls.push(params)
          return { ok: true, status: 200, data: makePageResponse(params.accountId, { page: params.page ?? 0 }) }
        },
      },
    )

    try {
      await store.loadAccounts()
      assert.equal(recordedCalls.length, 1)
      assert.deepEqual(recordedCalls[0], {
        accountId: ACCOUNT_A.id,
        dateRange: 'ALL_TIME',
        timezone: 'UTC',
        fromDate: undefined,
        toDate: undefined,
        search: undefined,
        sortBy: 'TRADE_NUMBER',
        sortDir: 'DESC',
        page: 0,
        size: 10,
      })

      // Move to page 2
      store.setPage(2)
      await flushAsync()
      assert.equal(recordedCalls[1].page, 2)

      // Search resets page to 0 while keeping dateRange, sort, size
      store.setSearch('#38')
      await flushAsync()
      assert.equal(recordedCalls[2].search, '#38')
      assert.equal(recordedCalls[2].page, 0)
      assert.equal(recordedCalls[2].dateRange, 'ALL_TIME')
      assert.equal(recordedCalls[2].sortBy, 'TRADE_NUMBER')

      // Sort cycles 3 states on default column: DESC -> ASC -> DESC (default)
      store.setPage(1)
      await flushAsync()
      store.toggleSort('TRADE_NUMBER')
      await flushAsync()
      assert.equal(recordedCalls[4].sortBy, 'TRADE_NUMBER')
      assert.equal(recordedCalls[4].sortDir, 'ASC')
      assert.equal(recordedCalls[4].search, '#38')
      assert.equal(recordedCalls[4].page, 0)

      store.setPage(1)
      await flushAsync()
      store.toggleSort('TRADE_NUMBER')
      await flushAsync()
      assert.equal(recordedCalls[6].sortBy, 'TRADE_NUMBER')
      assert.equal(recordedCalls[6].sortDir, 'DESC')
      assert.equal(recordedCalls[6].search, '#38')
      assert.equal(recordedCalls[6].page, 0)

      // 3-state sorting cycle on non-default column: DESC -> ASC -> TRADE_NUMBER DESC
      store.toggleSort('NET_PNL')
      await flushAsync()
      assert.equal(recordedCalls[7].sortBy, 'NET_PNL')
      assert.equal(recordedCalls[7].sortDir, 'DESC')
      assert.equal(recordedCalls[7].search, '#38')

      store.setPage(1)
      await flushAsync()
      store.toggleSort('NET_PNL')
      await flushAsync()
      assert.equal(recordedCalls[9].sortBy, 'NET_PNL')
      assert.equal(recordedCalls[9].sortDir, 'ASC')
      assert.equal(recordedCalls[9].page, 0)

      store.setPage(1)
      await flushAsync()
      store.toggleSort('NET_PNL')
      await flushAsync()
      assert.equal(recordedCalls[11].sortBy, 'TRADE_NUMBER')
      assert.equal(recordedCalls[11].sortDir, 'DESC')
      assert.equal(recordedCalls[11].search, '#38')
      assert.equal(recordedCalls[11].page, 0)

      // Re-select NET_PNL DESC to verify combined filter preservation
      store.toggleSort('NET_PNL')
      await flushAsync()
      assert.equal(recordedCalls[12].sortBy, 'NET_PNL')
      assert.equal(recordedCalls[12].sortDir, 'DESC')

      // Date range change resets page to 0 while keeping search & sort
      store.setDateRange('LAST_30_DAYS')
      await flushAsync()
      assert.equal(recordedCalls[13].dateRange, 'LAST_30_DAYS')
      assert.equal(recordedCalls[13].search, '#38')
      assert.equal(recordedCalls[13].sortBy, 'NET_PNL')
      assert.equal(recordedCalls[13].page, 0)

      // Account switch resets page to 0 while keeping search, dateRange, sort
      store.selectAccount(ACCOUNT_B.id)
      await flushAsync()
      assert.equal(recordedCalls[14].accountId, ACCOUNT_B.id)
      assert.equal(recordedCalls[14].search, '#38')
      assert.equal(recordedCalls[14].dateRange, 'LAST_30_DAYS')
      assert.equal(recordedCalls[14].sortBy, 'NET_PNL')
      assert.equal(recordedCalls[14].page, 0)

      // Page size change resets page to 0
      store.setPage(2)
      await flushAsync()
      store.setPageSize(25)
      await flushAsync()
      assert.equal(recordedCalls[16].size, 25)
      assert.equal(recordedCalls[16].page, 0)
      assert.equal(latestState.size, 25)
    } finally {
      store.dispose()
      await close()
    }
  })

  it('cancels stale requests when switching accounts rapidly', async () => {
    const { orchestrator, close } = await loadModules()
    const slowA = createDeferred()
    let callIndex = 0
    let abortedFirst = false
    let latestState = null

    const store = orchestrator.createTradesOrchestrator(
      (s) => {
        latestState = s
      },
      {
        getTradingAccounts: async () => ({ ok: true, status: 200, data: { accounts: [ACCOUNT_A, ACCOUNT_B] } }),
        getTrades: async (params, options) => {
          callIndex += 1
          if (callIndex === 1) {
            options?.signal?.addEventListener('abort', () => {
              abortedFirst = true
            })
            return slowA.promise
          }
          return {
            ok: true,
            status: 200,
            data: makePageResponse(params.accountId, {
              trades: [makeTrade({ instrument: 'GBPUSD' })],
            }),
          }
        },
      },
    )

    try {
      const loadPromise = store.loadAccounts()
      await flushAsync()
      store.selectAccount(ACCOUNT_B.id)
      await flushAsync()

      assert.equal(abortedFirst, true)
      assert.equal(latestState.trades.data?.accountId, ACCOUNT_B.id)
      assert.equal(latestState.trades.data?.trades[0].instrument, 'GBPUSD')

      // Resolving stale Account A response must be ignored
      slowA.resolve({
        ok: true,
        status: 200,
        data: makePageResponse(ACCOUNT_A.id, { trades: [makeTrade({ instrument: 'STALE' })] }),
      })
      await loadPromise
      await flushAsync()

      assert.equal(latestState.trades.data?.accountId, ACCOUNT_B.id)
      assert.equal(latestState.trades.data?.trades[0].instrument, 'GBPUSD')
    } finally {
      store.dispose()
      await close()
    }
  })

  it('validates custom date ranges and formats pagination labels/items', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      assert.equal(orchestrator.buildTradesPageRangeLabel(0, 10, 10, 38), 'Showing 1 – 10 of 38 trades')
      assert.equal(orchestrator.buildTradesPageRangeLabel(3, 10, 8, 38), 'Showing 31 – 38 of 38 trades')
      assert.equal(orchestrator.buildTradesPageRangeLabel(0, 10, 1, 1), 'Showing 1 – 1 of 1 trade')
      assert.equal(orchestrator.buildTradesPageRangeLabel(0, 10, 0, 0), 'Showing 0 trades')

      assert.deepEqual(orchestrator.getPaginationItems(0, 4), [0, 1, 2, 3])
      assert.deepEqual(orchestrator.getPaginationItems(5, 12), [0, 'ellipsis', 4, 5, 6, 'ellipsis', 11])
      assert.deepEqual(orchestrator.getPaginationItems(0, 0), [])
    } finally {
      await close()
    }
  })

  it('cycles every sortable column through DESC -> ASC -> default TRADE_NUMBER DESC', async () => {
    const { orchestrator, close } = await loadModules()
    try {
      for (const field of ['NET_PNL', 'INSTRUMENT', 'TRADE_DATE', 'STRATEGY', 'R_MULTIPLE']) {
        const first = orchestrator.computeNextSort('TRADE_NUMBER', 'DESC', field)
        assert.deepEqual(first, { sortBy: field, sortDir: 'DESC' })

        const second = orchestrator.computeNextSort(first.sortBy, first.sortDir, field)
        assert.deepEqual(second, { sortBy: field, sortDir: 'ASC' })

        const third = orchestrator.computeNextSort(second.sortBy, second.sortDir, field)
        assert.deepEqual(third, { sortBy: 'TRADE_NUMBER', sortDir: 'DESC' })
      }

      // Switching directly from another column in ASC starts the new column at DESC
      assert.deepEqual(orchestrator.computeNextSort('NET_PNL', 'ASC', 'INSTRUMENT'), {
        sortBy: 'INSTRUMENT',
        sortDir: 'DESC',
      })
    } finally {
      await close()
    }
  })
})

describe('Phase 4 TradesToolbar, TradesTable & TradesPagination rendering', () => {
  it('renders search input, Columns button, and disabled Export CSV placeholder', async () => {
    const { TradesToolbar, columns, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradesToolbar, {
          searchInput: 'EURUSD',
          visibleColumns: columns.createDefaultVisibleColumns(),
          onSearchChange: () => {},
          onSearchSubmit: () => {},
          onSearchClear: () => {},
          onToggleColumn: () => {},
          onResetColumns: () => {},
        }),
      )
      assert.match(html, /Search trades \(e\.g\. EURUSD, #38\)\.\.\./)
      assert.match(html, /Clear search/)
      assert.match(html, />Columns</)
      assert.match(html, /<button[^>]*class="trades-export-btn"[^>]*disabled[^>]*>/)
    } finally {
      await close()
    }
  })

  it('renders sortable headers, optional columns, fixed Actions, and pagination states', async () => {
    const { TradesTable, TradesPagination, columns, close } = await loadModules()
    try {
      const customColumns = ['tradeNumber', 'instrument', 'status', 'assetClass', 'strategyName', 'grossPnl', 'stopLoss', 'takeProfit']
      const tableHtml = renderToStaticMarkup(
        React.createElement(TradesTable, {
          tradesState: { status: 'success', data: makePageResponse(ACCOUNT_A.id), error: null },
          currency: 'USD',
          selectedAccountId: ACCOUNT_A.id,
          timezone: 'UTC',
          visibleColumns: customColumns,
          sortBy: 'GROSS_PNL',
          sortDir: 'ASC',
          onSortChange: () => {},
          footer: React.createElement(TradesPagination, {
            page: 0,
            size: 10,
            rowCount: 10,
            totalElements: 38,
            totalPages: 4,
            onPageChange: () => {},
            onPageSizeChange: () => {},
          }),
        }),
      )

      assert.match(tableHtml, /aria-sort="ascending"/)
      assert.ok(tableHtml.includes('London Breakout'))
      assert.ok(tableHtml.includes('FOREX'))
      assert.ok(tableHtml.includes('+$6.05'))
      assert.ok(tableHtml.includes('1.068'))
      assert.ok(tableHtml.includes('1.0695'))
      assert.ok(tableHtml.includes('ACTIONS'))
      assert.ok(!tableHtml.includes('data-column="fees"'))
      assert.ok(tableHtml.includes('Showing 1 – 10 of 38 trades'))
      assert.ok(tableHtml.includes('Page 1 of 4'))
      assert.match(tableHtml, /disabled="" aria-label="Previous page"/)
      assert.ok(columns.TRADE_COLUMN_DEFINITIONS.length === 18)

      const lastPageHtml = renderToStaticMarkup(
        React.createElement(TradesPagination, {
          page: 3,
          size: 10,
          rowCount: 8,
          totalElements: 38,
          totalPages: 4,
          onPageChange: () => {},
          onPageSizeChange: () => {},
        }),
      )
      assert.match(lastPageHtml, /disabled="" aria-label="Next page"/)
      assert.ok(lastPageHtml.includes('Showing 31 – 38 of 38 trades'))
    } finally {
      await close()
    }
  })
})
