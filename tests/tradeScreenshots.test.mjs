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
    const validation = await server.ssrLoadModule('/src/utils/screenshotValidation.ts')
    const screenshotsApi = await server.ssrLoadModule('/src/services/screenshotsApi.ts')
    const workspaceModule = await server.ssrLoadModule(
      '/src/components/trades/TradeScreenshotsWorkspace.tsx',
    )
    const pageModule = await server.ssrLoadModule('/src/pages/TradeDetailsPage.tsx')

    return {
      validation,
      screenshotsApi,
      TradeScreenshotsWorkspace: workspaceModule.TradeScreenshotsWorkspace,
      TradeDetailsPage: pageModule.TradeDetailsPage,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const TRADE_ID = '22222222-2222-2222-2222-222222222222'
const USER = {
  id: 'u-1',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@gmail.com',
  role: 'USER',
}

function makeTrade() {
  return {
    id: TRADE_ID,
    accountId: '11111111-1111-1111-1111-111111111111',
    accountName: 'Real',
    accountArchived: false,
    currency: 'USD',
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
    stopLoss: '1.06762000',
    takeProfit: '1.07062000',
    fees: '0.8000',
    swapFee: '0.0000',
    plannedRisk: '10.0000',
    grossPnl: '5.8500',
    netPnl: '5.0500',
    rMultiple: '0.5050',
    openedAt: '2026-12-30T10:15:00Z',
    closedAt: '2026-12-30T11:02:00Z',
    tradeDate: '2026-12-30T11:02:00Z',
    notes: null,
    createdAt: '2026-12-30T10:15:05Z',
    updatedAt: '2026-12-30T11:02:10Z',
  }
}

function makeCounts(overrides = {}) {
  return {
    '1m': 0,
    '3m': 0,
    '5m': 0,
    '15m': 0,
    '30m': 0,
    '1H': 0,
    '4H': 0,
    '1D': 0,
    ...overrides,
  }
}

function makeListResponse(overrides = {}) {
  return {
    tradeId: TRADE_ID,
    screenshots: [
      {
        id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        tradeId: TRADE_ID,
        category: 'ENTRY',
        timeframe: '5m',
        originalFilename: 'eurusd-entry-5m.png',
        contentType: 'image/png',
        fileSize: 245760,
        width: 1920,
        height: 1080,
        createdAt: '2026-12-30T10:16:00Z',
        contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/content`,
      },
      {
        id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        tradeId: TRADE_ID,
        category: 'EXIT',
        timeframe: '1H',
        originalFilename: 'eurusd-exit-1h.jpg',
        contentType: 'image/jpeg',
        fileSize: 1572864,
        width: 1280,
        height: 720,
        createdAt: '2026-12-30T11:03:00Z',
        contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/content`,
      },
    ],
    entryCounts: makeCounts({ '5m': 1 }),
    exitCounts: makeCounts({ '1H': 1 }),
    entryTotal: 1,
    exitTotal: 1,
    ...overrides,
  }
}

describe('Screenshot validation and formatting helpers', () => {
  it('validates allowed formats, empty files, and 10 MB limit', async () => {
    const { validation, close } = await loadModules()
    try {
      assert.deepEqual(
        validation.validateScreenshotFile({ name: 'chart.png', size: 1024, type: 'image/png' }),
        { ok: true },
      )
      assert.deepEqual(
        validation.validateScreenshotFile({ name: 'chart.JPG', size: 2048, type: 'image/jpeg' }),
        { ok: true },
      )
      assert.deepEqual(
        validation.validateScreenshotFile({ name: 'chart.jpeg', size: 2048, type: 'image/jpg' }),
        { ok: true },
      )

      const empty = validation.validateScreenshotFile({ name: 'empty.png', size: 0, type: 'image/png' })
      assert.equal(empty.ok, false)

      const tooBig = validation.validateScreenshotFile({
        name: 'huge.png',
        size: 10 * 1024 * 1024 + 1,
        type: 'image/png',
      })
      assert.equal(tooBig.ok, false)

      const badMime = validation.validateScreenshotFile({
        name: 'vector.svg',
        size: 512,
        type: 'image/svg+xml',
      })
      assert.equal(badMime.ok, false)

      const badExt = validation.validateScreenshotFile({
        name: 'doc.pdf',
        size: 512,
        type: '',
      })
      assert.equal(badExt.ok, false)

      assert.equal(validation.formatFileSize(512), '512 B')
      assert.equal(validation.formatFileSize(245760), '240 KB')
      assert.equal(validation.formatFileSize(1572864), '1.50 MB')
      assert.equal(validation.formatResolution(1920, 1080), '1920 × 1080')
      assert.equal(validation.formatResolution(null, null), '—')
    } finally {
      await close()
    }
  })

  it('extracts PNG/JPEG images from clipboard paste data and reports invalid content', async () => {
    const { validation, close } = await loadModules()
    try {
      const pngFile = new File(['pngdata'], 'image.png', { type: 'image/png' })
      const jpgFile = new File(['jpgdata'], 'snip.jpg', { type: 'image/jpeg' })
      const extracted = validation.extractClipboardImages(
        {
          items: [
            { kind: 'file', type: 'image/png', getAsFile: () => pngFile },
            { kind: 'file', type: 'image/jpeg', getAsFile: () => jpgFile },
          ],
          files: [],
        },
        'ENTRY',
        '5m',
      )

      assert.equal(extracted.files.length, 2)
      assert.equal(extracted.rejectedCount, 0)
      assert.match(extracted.files[0].name, /^entry-5m-\d{8}-\d{6}\.png$/)
      assert.equal(extracted.files[1].name, 'snip.jpg')

      // Unsupported file type (e.g., GIF)
      const unsupported = validation.extractClipboardImages(
        {
          items: [{ kind: 'file', type: 'image/gif', getAsFile: () => null }],
          files: [],
        },
        'EXIT',
        '1H',
      )
      assert.equal(unsupported.files.length, 0)
      assert.equal(unsupported.rejectedCount, 1)
      assert.deepEqual(unsupported.unsupportedTypes, ['image/gif'])

      // Plain text only
      const textOnly = validation.extractClipboardImages(
        {
          items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }],
          files: [],
        },
        'ENTRY',
        '1m',
      )
      assert.equal(textOnly.files.length, 0)
      assert.equal(textOnly.rejectedCount, 0)
      assert.equal(textOnly.hasAnyContent, true)
    } finally {
      await close()
    }
  })

  it('validates screenshot list response payload shape strictly', async () => {
    const { screenshotsApi, close } = await loadModules()
    try {
      assert.equal(screenshotsApi.isTradeScreenshotListResponse(makeListResponse()), true)
      assert.equal(screenshotsApi.isTradeScreenshotListResponse({}), false)
      assert.equal(
        screenshotsApi.isTradeScreenshotListResponse(makeListResponse({ entryCounts: {} })),
        false,
      )
    } finally {
      await close()
    }
  })
})

describe('Screenshots & Analysis workspace rendering', () => {
  it('renders independent Entry Analysis and Exit Analysis sections with all 8 timeframes and no Paste button', async () => {
    const { TradeScreenshotsWorkspace, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeScreenshotsWorkspace, {
          tradeId: TRADE_ID,
          tradeNumber: 38,
          instrument: 'EURUSD',
          initialState: {
            status: 'ready',
            data: makeListResponse(),
            activePasteCategory: 'ENTRY',
            entryTimeframe: '5m',
            exitTimeframe: '1H',
          },
        }),
      )

      assert.ok(html.includes('Entry Analysis'))
      assert.ok(html.includes('Exit Analysis'))
      assert.ok(html.includes('data-ss-section="ENTRY"'))
      assert.ok(html.includes('data-ss-section="EXIT"'))
      assert.ok(html.includes('data-ss-active-paste="true"'))
      assert.ok(html.includes('Paste target · Ctrl+V'))

      for (const tf of ['1m', '3m', '5m', '15m', '30m', '1H', '4H', '1D']) {
        const matches = html.match(new RegExp(`data-ss-timeframe="${tf}"`, 'g'))
        assert.equal(matches?.length, 2, `Expected timeframe ${tf} in both Entry and Exit sections`)
      }

      assert.ok(html.includes('eurusd-entry-5m.png'))
      assert.ok(html.includes('240 KB · 1920 × 1080'))
      assert.ok(html.includes('eurusd-exit-1h.jpg'))
      assert.ok(html.includes('1.50 MB · 1280 × 720'))
      assert.ok(html.includes('Add Screenshots'))
      assert.ok(html.includes('Download All'))
      assert.doesNotMatch(html, /Paste Screenshot/i)
    } finally {
      await close()
    }
  })

  it('enables the Screenshots & Analysis tab on TradeDetailsPage and preserves header', async () => {
    const { TradeDetailsPage, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(TradeDetailsPage, {
          tradeId: TRADE_ID,
          user: USER,
          timezone: 'UTC',
          onBackToTrades: () => {},
          initialState: { status: 'ready', trade: makeTrade(), activeTab: 'overview' },
        }),
      )

      assert.ok(html.includes('Trade #38 – EURUSD'))
      assert.ok(html.includes('Screenshots &amp; Analysis'))
      assert.doesNotMatch(html, /class="td-tab td-tab--disabled"/)
    } finally {
      await close()
    }
  })
})
