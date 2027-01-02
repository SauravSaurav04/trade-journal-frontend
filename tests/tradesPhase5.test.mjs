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
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')
    const tradesApi = await server.ssrLoadModule('/src/services/tradesApi.ts')
    const validation = await server.ssrLoadModule('/src/utils/tradeEditValidation.ts')
    const detailModule = await server.ssrLoadModule('/src/components/trades/TradeDetailModal.tsx')
    const editModule = await server.ssrLoadModule('/src/components/trades/TradeEditModal.tsx')
    const tableModule = await server.ssrLoadModule('/src/components/trades/TradesTable.tsx')
    const toolbarModule = await server.ssrLoadModule('/src/components/trades/TradesToolbar.tsx')

    return {
      authSession: authSession.authSession,
      tradesApi,
      validation,
      TradeDetailModal: detailModule.TradeDetailModal,
      TradeEditModal: editModule.TradeEditModal,
      TradesTable: tableModule.TradesTable,
      TradesToolbar: toolbarModule.TradesToolbar,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const TRADE_ID = '22222222-2222-2222-2222-222222222222'

function makeDetail(overrides = {}) {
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
    stopLoss: '1.06800000',
    takeProfit: '1.06950000',
    fees: '0.8000',
    swapFee: '-0.1200',
    plannedRisk: '10.0000',
    grossPnl: '5.9300',
    netPnl: '5.2500',
    rMultiple: '0.5250',
    openedAt: '2026-12-30T08:15:00Z',
    closedAt: '2026-12-30T11:45:00Z',
    tradeDate: '2026-12-30T11:45:00Z',
    notes: 'Clean breakout retest.',
    createdAt: '2026-12-30T08:15:05Z',
    updatedAt: '2026-12-30T11:45:10Z',
    ...overrides,
  }
}

function makeOpenDetail(overrides = {}) {
  return makeDetail({
    status: 'OPEN',
    exitPrice: null,
    grossPnl: null,
    netPnl: null,
    rMultiple: null,
    closedAt: null,
    tradeDate: '2026-12-30T08:15:00Z',
    strategyId: null,
    strategyName: null,
    notes: null,
    ...overrides,
  })
}

afterEach(() => {
  restoreEnvironment()
})

describe('Phase 5 tradesApi PATCH & CSV export integration', () => {
  it('sends PATCH /api/v1/trades/{id} with auth header and validates updated response', async () => {
    const { tradesApi, authSession, close } = await loadModules()
    let capturedUrl = ''
    let capturedMethod = ''
    let capturedAuth = ''
    let capturedBody = ''

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedMethod = init?.method ?? ''
      capturedAuth = init?.headers?.Authorization ?? ''
      capturedBody = String(init?.body ?? '')
      return new Response(JSON.stringify(makeDetail({ notes: 'Updated note' })), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      authSession.setSession({
        accessToken: 'jwt-p5',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { id: 'u1', firstName: 'Saurav', lastName: 'K', email: 's@e.com', role: 'USER' },
      })

      const result = await tradesApi.updateTrade(TRADE_ID, {
        notes: 'Updated note',
        swapFee: '-0.2500',
        stopLoss: null,
      })

      assert.equal(result.ok, true)
      assert.equal(capturedMethod, 'PATCH')
      assert.equal(capturedUrl, `http://localhost:8080/api/v1/trades/${TRADE_ID}`)
      assert.equal(capturedAuth, 'Bearer jwt-p5')
      assert.deepEqual(JSON.parse(capturedBody), {
        notes: 'Updated note',
        swapFee: '-0.2500',
        stopLoss: null,
      })
      assert.equal(result.data.notes, 'Updated note')

      const badId = await tradesApi.updateTrade('invalid', { notes: 'x' })
      assert.equal(badId.ok, false)
      assert.equal(badId.code, 'VALIDATION_ERROR')
    } finally {
      authSession.clearSession()
      await close()
    }
  })

  it('maps PATCH 409 Conflict and 400 fieldErrors cleanly', async () => {
    const { tradesApi, authSession, close } = await loadModules()
    try {
      authSession.setSession({
        accessToken: 'jwt-p5',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { id: 'u1', firstName: 'S', lastName: 'K', email: 's@e.com', role: 'USER' },
      })

      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({
            status: 409,
            error: 'Conflict',
            message: 'Closed trades cannot be reopened.',
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        )

      const conflict = await tradesApi.updateTrade(TRADE_ID, { status: 'OPEN' })
      assert.equal(conflict.ok, false)
      assert.equal(conflict.code, 'CONFLICT')
      assert.equal(conflict.message, 'Closed trades cannot be reopened.')

      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({
            status: 400,
            error: 'Bad Request',
            message: 'Validation failed.',
            fieldErrors: [{ field: 'fees', message: 'fees must not be negative.' }],
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        )

      const badReq = await tradesApi.updateTrade(TRADE_ID, { fees: '-1' })
      assert.equal(badReq.ok, false)
      assert.equal(badReq.code, 'VALIDATION_ERROR')
      assert.deepEqual(badReq.fieldErrors, [
        { field: 'fees', message: 'fees must not be negative.' },
      ])
    } finally {
      authSession.clearSession()
      await close()
    }
  })

  it('exports CSV via GET /api/v1/trades/export without pagination params and parses filename', async () => {
    const { tradesApi, authSession, close } = await loadModules()
    let capturedUrl = ''
    let capturedAccept = ''

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedAccept = init?.headers?.Accept ?? ''
      return new Response('Trade #,Instrument\r\n38,EURUSD\r\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=UTF-8',
          'Content-Disposition': 'attachment; filename="trades-real-2026-12-31.csv"',
        },
      })
    }

    try {
      authSession.setSession({
        accessToken: 'jwt-csv',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { id: 'u1', firstName: 'S', lastName: 'K', email: 's@e.com', role: 'USER' },
      })

      const result = await tradesApi.exportTradesCsv({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        timezone: 'UTC',
        fromDate: '2026-12-01',
        toDate: '2026-12-31',
        search: 'eur',
        sortBy: 'NET_PNL',
        sortDir: 'ASC',
      })

      assert.equal(result.ok, true)
      assert.equal(result.data.filename, 'trades-real-2026-12-31.csv')
      assert.match(capturedAccept, /text\/csv/)
      assert.ok(capturedUrl.startsWith('http://localhost:8080/api/v1/trades/export?'))
      assert.match(capturedUrl, /search=eur/)
      assert.match(capturedUrl, /sortBy=NET_PNL/)
      assert.match(capturedUrl, /sortDir=ASC/)
      assert.doesNotMatch(capturedUrl, /[?&](page|size)=/)

      globalThis.fetch = async () =>
        new Response(JSON.stringify({ status: 404, message: 'Trading account was not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      const failed = await tradesApi.exportTradesCsv({ accountId: ACCOUNT_ID })
      assert.equal(failed.ok, false)
      assert.equal(failed.code, 'NOT_FOUND')
    } finally {
      authSession.clearSession()
      await close()
    }
  })
})

describe('Phase 5 edit form validation & PATCH payload builder', () => {
  it('validates OPEN, OPEN->CLOSED, forbidden CLOSED->OPEN, negative swap credits, and invalid inputs', async () => {
    const { validation, close } = await loadModules()
    try {
      const openTrade = makeOpenDetail()
      const openForm = validation.createTradeEditFormValues(openTrade)
      assert.deepEqual(validation.validateTradeEditForm(openForm, openTrade), {})

      // V4: Closing OPEN trade without exitPrice / closedAt is valid (independently optional)
      const validMinimalClose = { ...openForm, status: 'CLOSED', exitPrice: '', closedAtLocal: '' }
      assert.deepEqual(validation.validateTradeEditForm(validMinimalClose, openTrade), {})

      // Valid OPEN -> CLOSED transition with negative swap fee credit
      const validClose = {
        ...openForm,
        status: 'CLOSED',
        exitPrice: '1.07000',
        closedAtLocal: '2026-12-31T12:00',
        swapFee: '-0.50',
      }
      assert.deepEqual(validation.validateTradeEditForm(validClose, openTrade), {})

      // Negative fees / plannedRisk / zero entryPrice rejected
      const badInputs = {
        ...openForm,
        fees: '-1.00',
        plannedRisk: '-5',
        entryPrice: '0',
        instrument: '   ',
      }
      const inputErrors = validation.validateTradeEditForm(badInputs, openTrade)
      assert.ok(inputErrors.fees)
      assert.ok(inputErrors.plannedRisk)
      assert.ok(inputErrors.entryPrice)
      assert.ok(inputErrors.instrument)

      // CLOSED -> OPEN rejected
      const closedTrade = makeDetail()
      const closedForm = validation.createTradeEditFormValues(closedTrade)
      const reopenErrors = validation.validateTradeEditForm(
        { ...closedForm, status: 'OPEN' },
        closedTrade,
      )
      assert.equal(reopenErrors.status, 'Closed trades cannot be reopened.')
    } finally {
      await close()
    }
  })

  it('builds minimal PATCH payloads with explicit nulls and excludes immutable fields', async () => {
    const { validation, close } = await loadModules()
    try {
      const closedTrade = makeDetail()
      const form = validation.createTradeEditFormValues(closedTrade)

      // No changes -> empty payload
      assert.deepEqual(validation.buildTradeUpdatePayload(form, closedTrade), {})

      // Change notes, clear stopLoss & plannedRisk, update swapFee
      const updated = {
        ...form,
        stopLoss: '',
        plannedRisk: '',
        swapFee: '0.35',
        notes: 'Revised execution note',
      }
      const payload = validation.buildTradeUpdatePayload(updated, closedTrade)
      assert.deepEqual(payload, {
        stopLoss: null,
        plannedRisk: null,
        swapFee: '0.35',
        netPnl: '4.78',
        notes: 'Revised execution note',
      })
      assert.equal('tradeNumber' in payload, false)
      assert.equal('accountId' in payload, false)
      assert.equal('userId' in payload, false)
      assert.equal('strategyId' in payload, false)
    } finally {
      await close()
    }
  })
})

describe('Phase 5 TradeDetailModal, TradeEditModal, Table & Toolbar rendering', () => {
  it('renders CLOSED, OPEN, archived, loading, and error states in TradeDetailModal', async () => {
    const { TradeDetailModal, close } = await loadModules()
    try {
      const closedHtml = renderToStaticMarkup(
        React.createElement(TradeDetailModal, {
          tradeId: TRADE_ID,
          timezone: 'UTC',
          onClose: () => {},
          onRequestEdit: () => {},
          initialDetail: makeDetail(),
        }),
      )
      assert.ok(closedHtml.includes('Trade #38 — EURUSD'))
      assert.ok(closedHtml.includes('London Breakout'))
      assert.ok(closedHtml.includes('Clean breakout retest.'))
      assert.ok(closedHtml.includes('+$5.93'))
      assert.ok(closedHtml.includes('+$5.25'))
      assert.ok(closedHtml.includes('(credit)'))
      assert.ok(closedHtml.includes('0.525R'))
      assert.ok(closedHtml.includes('+1 : 0.53'))

      const openHtml = renderToStaticMarkup(
        React.createElement(TradeDetailModal, {
          tradeId: TRADE_ID,
          timezone: 'UTC',
          onClose: () => {},
          initialDetail: makeOpenDetail({ accountArchived: true }),
        }),
      )
      assert.ok(openHtml.includes('archived and read-only'))
      assert.ok(openHtml.includes('—'))

      const errorHtml = renderToStaticMarkup(
        React.createElement(TradeDetailModal, {
          tradeId: TRADE_ID,
          timezone: 'UTC',
          onClose: () => {},
          initialError: 'Trade was not found.',
        }),
      )
      assert.ok(errorHtml.includes('Trade was not found.'))
      assert.ok(errorHtml.includes('Retry'))
    } finally {
      await close()
    }
  })

  it('enforces OPEN->CLOSED status control, read-only CLOSED status, and archived restrictions in TradeEditModal', async () => {
    const { TradeEditModal, close } = await loadModules()
    try {
      const openHtml = renderToStaticMarkup(
        React.createElement(TradeEditModal, {
          tradeId: TRADE_ID,
          onClose: () => {},
          onSaved: () => {},
          initialDetail: makeOpenDetail(),
        }),
      )
      assert.ok(openHtml.includes('CLOSED (Close Trade)'))
      assert.ok(openHtml.includes('Save Changes'))
      assert.ok(openHtml.includes('never'))
      assert.ok(openHtml.includes('automatically calculated or overwritten on save.'))

      const closedHtml = renderToStaticMarkup(
        React.createElement(TradeEditModal, {
          tradeId: TRADE_ID,
          onClose: () => {},
          onSaved: () => {},
          initialDetail: makeDetail(),
        }),
      )
      assert.doesNotMatch(closedHtml, /<option[^>]*value="OPEN"/)
      assert.ok(closedHtml.includes('Closed trades cannot be reopened'))

      const archivedHtml = renderToStaticMarkup(
        React.createElement(TradeEditModal, {
          tradeId: TRADE_ID,
          onClose: () => {},
          onSaved: () => {},
          initialDetail: makeDetail({ accountArchived: true }),
        }),
      )
      assert.ok(archivedHtml.includes('archived and read-only'))
      assert.doesNotMatch(archivedHtml, /Save Changes/)
    } finally {
      await close()
    }
  })

  it('wires enabled View/Edit buttons on active account and Export CSV button states', async () => {
    const { TradesTable, TradesToolbar, close } = await loadModules()
    try {
      const tableHtml = renderToStaticMarkup(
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
              trades: [makeDetail()],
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
      assert.doesNotMatch(tableHtml, /disabled="" aria-label="View trade 38"/)
      assert.doesNotMatch(tableHtml, /disabled="" aria-label="Edit trade 38"/)

      const toolbarExporting = renderToStaticMarkup(
        React.createElement(TradesToolbar, {
          searchInput: '',
          visibleColumns: ['tradeNumber', 'instrument'],
          isExporting: true,
          onSearchChange: () => {},
          onSearchSubmit: () => {},
          onSearchClear: () => {},
          onToggleColumn: () => {},
          onResetColumns: () => {},
          onExportCsv: () => {},
        }),
      )
      assert.ok(toolbarExporting.includes('Exporting...'))
      assert.match(toolbarExporting, /class="trades-export-btn"[^>]*disabled=""/)
    } finally {
      await close()
    }
  })
})
