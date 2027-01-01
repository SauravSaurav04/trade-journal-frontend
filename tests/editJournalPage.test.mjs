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
    const editJournalModule = await server.ssrLoadModule('/src/pages/EditJournalPage.tsx')
    const validationModule = await server.ssrLoadModule('/src/utils/tradeEditValidation.ts')
    const selectionModule = await server.ssrLoadModule('/src/utils/journalSelection.ts')
    const screenshotValModule = await server.ssrLoadModule('/src/utils/screenshotValidation.ts')

    return {
      EditJournalPage: editJournalModule.EditJournalPage,
      createTradeEditFormValues: validationModule.createTradeEditFormValues,
      validateTradeEditForm: validationModule.validateTradeEditForm,
      buildTradeUpdatePayload: validationModule.buildTradeUpdatePayload,
      selectPrimaryScreenshot: selectionModule.selectPrimaryScreenshot,
      validateScreenshotBatch: screenshotValModule.validateScreenshotBatch,
      buildPastedScreenshotFilename: screenshotValModule.buildPastedScreenshotFilename,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const TRADE_ID = '22222222-2222-2222-2222-222222222222'
const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const STRATEGY_ID = '33333333-3333-3333-3333-333333333333'

const SAMPLE_USER = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  firstName: 'Saurav',
  lastName: 'Kumar',
  email: 'saurav@example.com',
  role: 'USER',
}

function makeTradeDetail(overrides = {}) {
  return {
    id: TRADE_ID,
    accountId: ACCOUNT_ID,
    accountName: 'Main Live',
    accountArchived: false,
    currency: 'USD',
    tradeNumber: 38,
    instrument: 'EURUSD',
    assetClass: 'FOREX',
    side: 'BUY',
    status: 'CLOSED',
    strategyId: STRATEGY_ID,
    strategyName: 'London Breakout',
    entryPrice: '1.08000000',
    exitPrice: '1.08600000',
    quantity: '1.00000000',
    stopLoss: '1.07800000',
    takeProfit: '1.08600000',
    fees: '5.0000',
    swapFee: '-1.5000',
    plannedRisk: '100.0000',
    grossPnl: '300.0000',
    netPnl: '296.5000',
    rMultiple: '2.9650',
    openedAt: '2026-12-30T08:00:00Z',
    closedAt: '2026-12-30T10:30:00Z',
    tradeDate: '2026-12-30T10:30:00Z',
    notes: 'Original trade notes.',
    createdAt: '2026-12-30T08:00:00Z',
    updatedAt: '2026-12-30T10:30:00Z',
    ...overrides,
  }
}

function createEmptyCounts() {
  return {
    '1m': 0,
    '3m': 0,
    '5m': 0,
    '15m': 0,
    '30m': 0,
    '1H': 0,
    '4H': 0,
    '1D': 0,
  }
}

function makeScreenshotsResponse(screenshots = []) {
  const entryCounts = createEmptyCounts()
  const exitCounts = createEmptyCounts()
  let entryTotal = 0
  let exitTotal = 0

  for (const shot of screenshots) {
    if (shot.category === 'ENTRY') {
      entryCounts[shot.timeframe] += 1
      entryTotal += 1
    } else {
      exitCounts[shot.timeframe] += 1
      exitTotal += 1
    }
  }

  return {
    tradeId: TRADE_ID,
    screenshots,
    entryCounts,
    exitCounts,
    entryTotal,
    exitTotal,
  }
}

describe('Phase 6 EditJournalPage unified structure & immutable fields', () => {
  it('renders Section A (Trade Information) and Section B (Screenshots & Analysis) with read-only immutable fields', async () => {
    const { EditJournalPage, close } = await loadModules()
    try {
      const screenshots = [
        {
          id: 'shot-entry-1m',
          tradeId: TRADE_ID,
          category: 'ENTRY',
          timeframe: '1m',
          originalFilename: 'entry-chart.png',
          contentType: 'image/png',
          fileSize: 204800,
          width: 1920,
          height: 1080,
          createdAt: '2026-12-30T08:01:00Z',
          contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/shot-entry-1m/content`,
        },
        {
          id: 'shot-exit-5m',
          tradeId: TRADE_ID,
          category: 'EXIT',
          timeframe: '5m',
          originalFilename: 'exit-chart.jpg',
          contentType: 'image/jpeg',
          fileSize: 102400,
          width: 1280,
          height: 720,
          createdAt: '2026-12-30T10:30:00Z',
          contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/shot-exit-5m/content`,
        },
      ]

      const html = renderToStaticMarkup(
        React.createElement(EditJournalPage, {
          tradeId: TRADE_ID,
          user: SAMPLE_USER,
          onBackToJournal: () => {},
          onCancel: () => {},
          initialState: {
            status: 'ready',
            trade: makeTradeDetail(),
            screenshotsInitialState: {
              status: 'ready',
              data: makeScreenshotsResponse(screenshots),
            },
          },
        }),
      )

      // Sidebar active on Journal + Breadcrumb + Save/Cancel buttons
      assert.match(html, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)
      assert.match(html, />Edit Journal</)
      assert.match(html, />Cancel</)
      assert.match(html, />Save Changes</)

      // Section A & Section B both present on the same page
      assert.match(html, /data-edit-journal-section="trade-info"/)
      assert.match(html, /data-edit-journal-section="screenshots"/)

      // Immutable fields rendered strictly read-only (no select/input inside immutable strip)
      assert.match(html, /data-immutable-field="tradeNumber"[^>]*>.*?#38/s)
      assert.match(html, /data-immutable-field="accountName"[^>]*>.*?Main Live/s)
      assert.match(html, /data-immutable-field="currency"[^>]*>.*?USD/s)
      assert.match(html, /data-immutable-field="strategyName"[^>]*>.*?London Breakout/s)
      const immutableMatch = /data-edit-journal-immutable="true"[^>]*>(.*?)<\/section>/s.exec(html)
      assert.ok(immutableMatch, 'Immutable meta strip should be rendered')
      assert.doesNotMatch(immutableMatch[1], /<select\b|<input\b/i)

      // CLOSED trades cannot be reopened (no <select> for status)
      assert.match(html, /CLOSED \(Cannot reopen\)/)
      assert.doesNotMatch(html, /<option value="OPEN"/)

      // No Delete Trade / Void Trade button exists anywhere
      assert.doesNotMatch(html, /Delete Trade/i)
      assert.doesNotMatch(html, /Void Trade/i)

      // Reused TradeScreenshotsWorkspace renders Entry Analysis & Exit Analysis with all 8 timeframes
      assert.match(html, /data-ss-section="ENTRY"/)
      assert.match(html, /data-ss-section="EXIT"/)
      for (const tf of ['1m', '3m', '5m', '15m', '30m', '1H', '4H', '1D']) {
        assert.match(html, new RegExp(`data-ss-timeframe="${tf}"`))
      }
      assert.match(html, /Add Screenshots/)
      assert.match(html, /Download All/)
      assert.match(html, /Paste target · Ctrl\+V/)
      assert.match(html, /Original trade notes\./)
    } finally {
      await close()
    }
  })

  it('allows OPEN -> CLOSED transition, shows save success banner, enforces archived read-only, and handles invalid UUID/errors', async () => {
    const { EditJournalPage, close } = await loadModules()
    try {
      const openHtml = renderToStaticMarkup(
        React.createElement(EditJournalPage, {
          tradeId: TRADE_ID,
          user: SAMPLE_USER,
          onBackToJournal: () => {},
          onCancel: () => {},
          initialState: {
            status: 'ready',
            trade: makeTradeDetail({
              status: 'OPEN',
              exitPrice: null,
              closedAt: null,
              grossPnl: null,
              netPnl: null,
              rMultiple: null,
            }),
            saveNotice: 'Trade #38 (EURUSD) saved successfully.',
            screenshotsInitialState: {
              status: 'ready',
              data: makeScreenshotsResponse([]),
            },
          },
        }),
      )
      assert.match(openHtml, /<option value="OPEN" selected="">OPEN<\/option>/)
      assert.match(openHtml, /<option value="CLOSED">CLOSED \(Close Trade\)<\/option>/)
      assert.match(openHtml, /Trade #38 \(EURUSD\) saved successfully\./)
      assert.match(openHtml, />Back to Journal</)

      const archivedHtml = renderToStaticMarkup(
        React.createElement(EditJournalPage, {
          tradeId: TRADE_ID,
          user: SAMPLE_USER,
          onBackToJournal: () => {},
          onCancel: () => {},
          initialState: {
            status: 'ready',
            trade: makeTradeDetail({ accountArchived: true }),
            screenshotsInitialState: {
              status: 'ready',
              data: makeScreenshotsResponse([
                {
                  id: 'shot-arch-1',
                  tradeId: TRADE_ID,
                  category: 'ENTRY',
                  timeframe: '1m',
                  originalFilename: 'archived-entry.png',
                  contentType: 'image/png',
                  fileSize: 51200,
                  width: 1280,
                  height: 720,
                  createdAt: '2026-12-30T08:05:00Z',
                  contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/shot-arch-1/content`,
                },
              ]),
            },
          },
        }),
      )
      assert.match(archivedHtml, /archived and read-only/)
      assert.doesNotMatch(archivedHtml, />Save Changes</)
      assert.doesNotMatch(archivedHtml, /Add Screenshots/)
      assert.doesNotMatch(archivedHtml, /Paste target · Ctrl\+V/)
      assert.doesNotMatch(archivedHtml, /Delete screenshot/)
      assert.match(archivedHtml, /Download All/)
      assert.match(archivedHtml, /archived-entry\.png/)

      const invalidHtml = renderToStaticMarkup(
        React.createElement(EditJournalPage, {
          tradeId: 'not-a-valid-uuid',
          user: SAMPLE_USER,
          onBackToJournal: () => {},
          onCancel: () => {},
        }),
      )
      assert.match(invalidHtml, /Trade not found/)
      assert.match(invalidHtml, /invalid/i)
      assert.match(invalidHtml, />Back to Journal</)
    } finally {
      await close()
    }
  })
})

describe('Phase 6 validation, immutable PATCH payload & screenshot integration', () => {
  it('excludes immutable accountId/strategyId and rejects reopening CLOSED trades', async () => {
    const {
      createTradeEditFormValues,
      validateTradeEditForm,
      buildTradeUpdatePayload,
      close,
    } = await loadModules()
    try {
      const closedTrade = makeTradeDetail()
      const form = createTradeEditFormValues(closedTrade)
      form.notes = 'Updated execution review notes.'

      const errors = validateTradeEditForm(form, closedTrade)
      assert.deepEqual(errors, {})

      const payload = buildTradeUpdatePayload(form, closedTrade)
      assert.deepEqual(payload, { notes: 'Updated execution review notes.' })
      assert.equal('accountId' in payload, false)
      assert.equal('strategyId' in payload, false)
      assert.equal('tradeNumber' in payload, false)

      // Attempt to reopen CLOSED trade is rejected by validation
      const reopenErrors = validateTradeEditForm({ ...form, status: 'OPEN' }, closedTrade)
      assert.match(reopenErrors.status ?? '', /cannot be reopened/i)
    } finally {
      await close()
    }
  })

  it('validates screenshot formats/sizes, builds pasted filenames, and updates Journal lowest-TF selection after changes', async () => {
    const {
      validateScreenshotBatch,
      buildPastedScreenshotFilename,
      selectPrimaryScreenshot,
      close,
    } = await loadModules()
    try {
      const validPng = new File([new Uint8Array(100)], 'chart.png', { type: 'image/png' })
      const validJpg = new File([new Uint8Array(100)], 'setup.jpg', { type: 'image/jpeg' })
      const badGif = new File([new Uint8Array(100)], 'anim.gif', { type: 'image/gif' })

      const batch = validateScreenshotBatch([validPng, validJpg, badGif])
      assert.equal(batch.validFiles.length, 2)
      assert.equal(batch.errors.length, 1)

      const pastedName = buildPastedScreenshotFilename(
        'ENTRY',
        '15m',
        'image/png',
        0,
        new Date(2026, 11, 30, 9, 5, 12),
      )
      assert.equal(pastedName, 'entry-15m-20261230-090512.png')

      // After adding a 1m screenshot in Edit Journal, Journal switches preview from 5m -> 1m
      const before = [
        {
          id: 'e-5m',
          tradeId: TRADE_ID,
          category: 'ENTRY',
          timeframe: '5m',
          originalFilename: '5m.png',
          contentType: 'image/png',
          fileSize: 1000,
          width: 1280,
          height: 720,
          createdAt: '2026-12-30T08:05:00Z',
          contentUrl: 'u1',
        },
      ]
      assert.equal(selectPrimaryScreenshot(before, 'ENTRY')?.id, 'e-5m')

      const afterUpload = [
        ...before,
        {
          id: 'e-1m',
          tradeId: TRADE_ID,
          category: 'ENTRY',
          timeframe: '1m',
          originalFilename: '1m.png',
          contentType: 'image/png',
          fileSize: 1000,
          width: 1280,
          height: 720,
          createdAt: '2026-12-30T08:06:00Z',
          contentUrl: 'u2',
        },
      ]
      assert.equal(selectPrimaryScreenshot(afterUpload, 'ENTRY')?.id, 'e-1m')
      // EXIT remains completely independent
      assert.equal(selectPrimaryScreenshot(afterUpload, 'EXIT'), null)
    } finally {
      await close()
    }
  })
})
