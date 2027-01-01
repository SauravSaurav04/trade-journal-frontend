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
    const selectionModule = await server.ssrLoadModule('/src/utils/journalSelection.ts')
    const navModule = await server.ssrLoadModule('/src/utils/screenshotNavigation.ts')
    const contentModule = await server.ssrLoadModule('/src/components/journal/JournalTradeContent.tsx')
    const headerModule = await server.ssrLoadModule('/src/components/journal/JournalTradeHeader.tsx')
    const summaryModule = await server.ssrLoadModule('/src/components/journal/JournalTradeSummary.tsx')
    const cardModule = await server.ssrLoadModule('/src/components/journal/JournalScreenshotCard.tsx')
    const viewerModule = await server.ssrLoadModule('/src/components/journal/JournalScreenshotViewer.tsx')
    const previewModule = await server.ssrLoadModule('/src/services/screenshotPreviewManager.ts')

    return {
      resolveAdjacentTradeIds: selectionModule.resolveAdjacentTradeIds,
      selectPrimaryScreenshot: selectionModule.selectPrimaryScreenshot,
      buildSectionNavigationList: navModule.buildSectionNavigationList,
      resolveAdjacentScreenshotId: navModule.resolveAdjacentScreenshotId,
      JournalTradeContent: contentModule.JournalTradeContent,
      JournalTradeHeader: headerModule.JournalTradeHeader,
      JournalTradeSummary: summaryModule.JournalTradeSummary,
      JournalScreenshotCard: cardModule.JournalScreenshotCard,
      JournalScreenshotViewer: viewerModule.JournalScreenshotViewer,
      createScreenshotPreviewManager: previewModule.createScreenshotPreviewManager,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const TRADE_1 = '11111111-1111-1111-1111-111111111111'
const TRADE_2 = '22222222-2222-2222-2222-222222222222'
const TRADE_3 = '33333333-3333-3333-3333-333333333333'

function makeTradeDetail(overrides = {}) {
  return {
    id: TRADE_1,
    accountId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    accountName: 'Main Live',
    accountArchived: false,
    currency: 'USD',
    tradeNumber: 38,
    instrument: 'EURUSD',
    assetClass: 'FOREX',
    side: 'BUY',
    status: 'CLOSED',
    strategyId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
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
    notes: 'Clean pullback entry.\nHeld to target.',
    createdAt: '2026-12-30T08:00:00Z',
    updatedAt: '2026-12-30T10:30:00Z',
    ...overrides,
  }
}

function makeShot(overrides = {}) {
  return {
    id: 'shot-1',
    tradeId: TRADE_1,
    category: 'ENTRY',
    timeframe: '15m',
    originalFilename: 'chart.png',
    contentType: 'image/png',
    fileSize: 120000,
    width: 1920,
    height: 1080,
    createdAt: '2026-12-30T08:00:00Z',
    contentUrl: `/api/v1/trades/${TRADE_1}/screenshots/shot-1/content`,
    ...overrides,
  }
}

describe('Phase 4 Trade Header, Summary & Center Trade Details', () => {
  it('renders Trade Header with metadata, prev/next disabled states, and placeholder more-options', async () => {
    const { JournalTradeHeader, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(JournalTradeHeader, {
          trade: makeTradeDetail(),
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: TRADE_2,
          onNextTrade: () => {},
        }),
      )

      assert.match(html, />EURUSD</)
      assert.match(html, /dash-trade-badge--buy[^>]*>BUY</)
      assert.match(html, /td-status-badge--closed[^>]*>CLOSED</)
      assert.match(html, /Trade #38/)
      assert.match(html, /Dec 30, 2026/)
      assert.match(html, /<button[^>]*disabled=""[^>]*aria-label="Previous trade"/)
      assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*aria-label="Next trade"/)
      assert.match(html, /aria-label="More options \(coming soon\)"/)
    } finally {
      await close()
    }
  })

  it('renders 4 summary cards with exact currency, Planned R:R (3), and empty Discipline', async () => {
    const { JournalTradeSummary, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(JournalTradeSummary, { trade: makeTradeDetail() }),
      )

      assert.match(html, /data-journal-summary-card="pnl"[^>]*>.*?\+\$296\.50/s)
      assert.match(html, /data-journal-summary-card="risk"[^>]*>.*?\$100\.00/s)
      // (1.0860 - 1.0800) / (1.0800 - 1.0780) = 3.00 -> 1 : 3
      assert.match(html, /data-journal-summary-card="rr"[^>]*>.*?1 : 3/s)
      assert.match(html, /data-journal-summary-card="discipline"[^>]*>.*?—/s)

      // OPEN trade without SL/TP shows unavailable dashes and never invents Discipline
      const openHtml = renderToStaticMarkup(
        React.createElement(JournalTradeSummary, {
          trade: makeTradeDetail({
            status: 'OPEN',
            exitPrice: null,
            stopLoss: null,
            takeProfit: null,
            plannedRisk: null,
            grossPnl: null,
            netPnl: null,
            rMultiple: null,
            closedAt: null,
          }),
        }),
      )
      assert.match(openHtml, /data-journal-summary-card="pnl"[^>]*>.*?—/s)
      assert.match(openHtml, /data-journal-summary-card="risk"[^>]*>.*?—/s)
      assert.match(openHtml, /data-journal-summary-card="rr"[^>]*>.*?—/s)
      assert.match(openHtml, /data-journal-summary-card="discipline"[^>]*>.*?—/s)
    } finally {
      await close()
    }
  })

  it('renders full Center details, empty journal sections, trade notes, and read-only screenshot cards with zero management buttons', async () => {
    const { JournalTradeContent, close } = await loadModules()
    try {
      const entry1m = makeShot({ id: 'entry-1m', category: 'ENTRY', timeframe: '1m', createdAt: '2026-12-30T08:01:00Z' })
      const entry5m = makeShot({ id: 'entry-5m', category: 'ENTRY', timeframe: '5m', createdAt: '2026-12-30T08:05:00Z' })
      const exit15m = makeShot({ id: 'exit-15m', category: 'EXIT', timeframe: '15m', createdAt: '2026-12-30T10:30:00Z' })

      const html = renderToStaticMarkup(
        React.createElement(JournalTradeContent, {
          tradeId: TRADE_1,
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: TRADE_2,
          initialState: {
            detailStatus: 'ready',
            trade: makeTradeDetail(),
            screenshotsStatus: 'ready',
            screenshots: [entry5m, entry1m, exit15m],
            previewUrls: {
              'entry-1m': 'blob:entry-1m',
              'exit-15m': 'blob:exit-15m',
            },
          },
        }),
      )

      // Trade info & outcome
      assert.match(html, /data-journal-field="entryPrice"[^>]*>.*?1\.08/s)
      assert.match(html, /data-journal-field="exitPrice"[^>]*>.*?1\.086/s)
      assert.match(html, /data-journal-field="duration"[^>]*>.*?2h 30m/s)
      assert.match(html, /\(credit\)/)
      assert.match(html, /td-result-pill--win[^>]*>WIN</)
      assert.match(html, /2\.965R/)

      // Strategy & Setup (actual strategy + dashes for unavailable fields)
      assert.match(html, /London Breakout/)
      assert.match(html, /data-journal-field="timeframe"[^>]*>.*?—/s)
      assert.match(html, /data-journal-field="marketStructure"[^>]*>.*?—/s)
      assert.match(html, /data-journal-field="setupDescription"[^>]*>.*?—/s)

      // Empty sections contain no dummy tags/points
      assert.match(html, /data-journal-empty="entry-reason"/)
      assert.match(html, /data-journal-empty="exit-reason"/)
      assert.match(html, /data-journal-empty="emotions"/)
      assert.match(html, /data-journal-empty="mistakes"/)

      // Notes rendered from existing notes field
      assert.match(html, /data-journal-notes="populated"/)
      assert.match(html, /Clean pullback entry\./)

      // Entry picks 1m (lowest available), Exit picks 15m (lowest available)
      assert.match(html, /data-journal-screenshot-card="ENTRY"[^>]*data-journal-screenshot-timeframe="1m"/)
      assert.match(html, /data-journal-screenshot-card="EXIT"[^>]*data-journal-screenshot-timeframe="15m"/)
      assert.match(html, /src="blob:entry-1m"/)
      assert.match(html, /src="blob:exit-15m"/)

      // Strictly read-only: NO upload/add/delete/edit/download-all buttons
      assert.doesNotMatch(html, /Add Screenshot/i)
      assert.doesNotMatch(html, /Upload/i)
      assert.doesNotMatch(html, /Delete/i)
      assert.doesNotMatch(html, /Download All/i)
    } finally {
      await close()
    }
  })

  it('renders empty notes, loading, not-found, and error states cleanly', async () => {
    const { JournalTradeContent, close } = await loadModules()
    try {
      const emptyNotesHtml = renderToStaticMarkup(
        React.createElement(JournalTradeContent, {
          tradeId: TRADE_1,
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: null,
          initialState: {
            detailStatus: 'ready',
            trade: makeTradeDetail({ notes: '   ' }),
            screenshotsStatus: 'ready',
            screenshots: [],
          },
        }),
      )
      assert.match(emptyNotesHtml, /No journal notes recorded for this trade\./)
      assert.match(emptyNotesHtml, /data-journal-shot-empty="ENTRY"/)
      assert.match(emptyNotesHtml, /data-journal-shot-empty="EXIT"/)

      const loadingHtml = renderToStaticMarkup(
        React.createElement(JournalTradeContent, {
          tradeId: TRADE_1,
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: null,
          initialState: { detailStatus: 'loading' },
        }),
      )
      assert.match(loadingHtml, /Loading trade details/)

      const notFoundHtml = renderToStaticMarkup(
        React.createElement(JournalTradeContent, {
          tradeId: TRADE_1,
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: null,
          initialState: { detailStatus: 'not-found' },
        }),
      )
      assert.match(notFoundHtml, /Trade not found/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(JournalTradeContent, {
          tradeId: TRADE_1,
          timezone: 'UTC',
          prevTradeId: null,
          nextTradeId: null,
          initialState: { detailStatus: 'error', detailError: 'Server unreachable' },
        }),
      )
      assert.match(errorHtml, /Server unreachable/)
      assert.match(errorHtml, />Retry</)
    } finally {
      await close()
    }
  })

  it('resolves Previous/Next trade navigation strictly within active filtered list', async () => {
    const { resolveAdjacentTradeIds, close } = await loadModules()
    try {
      const list = [{ id: TRADE_1 }, { id: TRADE_2 }, { id: TRADE_3 }]
      assert.deepEqual(resolveAdjacentTradeIds(list, TRADE_1), { prevTradeId: null, nextTradeId: TRADE_2 })
      assert.deepEqual(resolveAdjacentTradeIds(list, TRADE_2.toUpperCase()), { prevTradeId: TRADE_1, nextTradeId: TRADE_3 })
      assert.deepEqual(resolveAdjacentTradeIds(list, TRADE_3), { prevTradeId: TRADE_2, nextTradeId: null })
      assert.deepEqual(resolveAdjacentTradeIds(list, '99999999-9999-9999-9999-999999999999'), { prevTradeId: null, nextTradeId: null })
      assert.deepEqual(resolveAdjacentTradeIds([], TRADE_1), { prevTradeId: null, nextTradeId: null })
    } finally {
      await close()
    }
  })
})

describe('Phase 4 Screenshot Selection & Fullscreen Viewer', () => {
  it('selects lowest available timeframe (1m->1D) and latest createdAt within that timeframe independently for ENTRY/EXIT', async () => {
    const { selectPrimaryScreenshot, close } = await loadModules()
    try {
      const shots = [
        makeShot({ id: 'entry-15m', category: 'ENTRY', timeframe: '15m', createdAt: '2026-12-30T08:00:00Z' }),
        makeShot({ id: 'entry-3m-old', category: 'ENTRY', timeframe: '3m', createdAt: '2026-12-30T08:01:00Z' }),
        makeShot({ id: 'entry-3m-new', category: 'ENTRY', timeframe: '3m', createdAt: '2026-12-30T08:05:00Z' }),
        makeShot({ id: 'entry-1H', category: 'ENTRY', timeframe: '1H', createdAt: '2026-12-30T09:00:00Z' }),
        makeShot({ id: 'exit-4H', category: 'EXIT', timeframe: '4H', createdAt: '2026-12-30T10:00:00Z' }),
        makeShot({ id: 'exit-15m', category: 'EXIT', timeframe: '15m', createdAt: '2026-12-30T10:05:00Z' }),
      ]

      // 1m missing -> picks 3m; multiple 3m -> picks latest createdAt
      assert.equal(selectPrimaryScreenshot(shots, 'ENTRY')?.id, 'entry-3m-new')
      // EXIT picks 15m independently of ENTRY's 3m
      assert.equal(selectPrimaryScreenshot(shots, 'EXIT')?.id, 'exit-15m')
      // Empty list returns null
      assert.equal(selectPrimaryScreenshot([], 'ENTRY'), null)
      // Category with no shots returns null
      assert.equal(selectPrimaryScreenshot([shots[0]], 'EXIT'), null)
    } finally {
      await close()
    }
  })

  it('builds separate ENTRY and EXIT viewer sequences skipping missing timeframes with no wraparound', async () => {
    const { buildSectionNavigationList, resolveAdjacentScreenshotId, close } = await loadModules()
    try {
      const shots = [
        makeShot({ id: 'entry-1H', category: 'ENTRY', timeframe: '1H', createdAt: '2026-12-30T08:00:00Z' }),
        makeShot({ id: 'exit-1m', category: 'EXIT', timeframe: '1m', createdAt: '2026-12-30T08:01:00Z' }),
        makeShot({ id: 'entry-5m', category: 'ENTRY', timeframe: '5m', createdAt: '2026-12-30T08:02:00Z' }),
        makeShot({ id: 'entry-1D', category: 'ENTRY', timeframe: '1D', createdAt: '2026-12-30T08:03:00Z' }),
      ]

      const entryList = buildSectionNavigationList(shots, 'ENTRY')
      assert.deepEqual(entryList.map((s) => `${s.timeframe}:${s.id}`), [
        '5m:entry-5m',
        '1H:entry-1H',
        '1D:entry-1D',
      ])
      assert.equal(resolveAdjacentScreenshotId(entryList, 'entry-5m', 'prev'), null)
      assert.equal(resolveAdjacentScreenshotId(entryList, 'entry-5m', 'next'), 'entry-1H')
      assert.equal(resolveAdjacentScreenshotId(entryList, 'entry-1H', 'next'), 'entry-1D')
      assert.equal(resolveAdjacentScreenshotId(entryList, 'entry-1D', 'next'), null)

      const exitList = buildSectionNavigationList(shots, 'EXIT')
      assert.deepEqual(exitList.map((s) => s.id), ['exit-1m'])
    } finally {
      await close()
    }
  })

  it('renders JournalScreenshotViewer with timeframe label, counter, boundary-disabled arrows, and zero edit controls', async () => {
    const { JournalScreenshotViewer, close } = await loadModules()
    try {
      const firstHtml = renderToStaticMarkup(
        React.createElement(JournalScreenshotViewer, {
          screenshot: makeShot({ id: 'entry-5m', category: 'ENTRY', timeframe: '5m' }),
          imageUrl: 'blob:entry-5m',
          currentIndex: 0,
          totalCount: 3,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
        }),
      )
      assert.match(firstHtml, /data-journal-viewer-category="ENTRY"/)
      assert.match(firstHtml, /data-journal-viewer-tf-label="5m"/)
      assert.match(firstHtml, /1 \/ 3/)
      assert.match(firstHtml, /<button[^>]*disabled=""[^>]*aria-label="Previous screenshot"/)
      assert.doesNotMatch(firstHtml, /<button[^>]*disabled=""[^>]*aria-label="Next screenshot"/)
      assert.match(firstHtml, /aria-label="Close screenshot viewer"/)
      assert.doesNotMatch(firstHtml, /Delete/i)
      assert.doesNotMatch(firstHtml, /Upload/i)

      const lastHtml = renderToStaticMarkup(
        React.createElement(JournalScreenshotViewer, {
          screenshot: makeShot({ id: 'exit-1D', category: 'EXIT', timeframe: '1D' }),
          imageUrl: 'blob:exit-1D',
          currentIndex: 2,
          totalCount: 3,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
        }),
      )
      assert.match(lastHtml, /data-journal-viewer-category="EXIT"/)
      assert.match(lastHtml, /data-journal-viewer-tf-label="1D"/)
      assert.match(lastHtml, /3 \/ 3/)
      assert.doesNotMatch(lastHtml, /<button[^>]*disabled=""[^>]*aria-label="Previous screenshot"/)
      assert.match(lastHtml, /<button[^>]*disabled=""[^>]*aria-label="Next screenshot"/)
    } finally {
      await close()
    }
  })

  it('aborts in-flight preview fetches and revokes Blob URLs when switching trades', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const revoked = []
      const aborted = []
      let resolveSecond = null

      const manager = createScreenshotPreviewManager({
        createObjectUrl: (blob) => `blob:${blob.name ?? 'img'}`,
        revokeObjectUrl: (url) => revoked.push(url),
        fetchBlob: (tradeId, shotId, opts) => {
          if (opts?.signal) {
            opts.signal.addEventListener('abort', () => aborted.push(`${tradeId}:${shotId}`))
          }
          if (tradeId === TRADE_1) {
            return Promise.resolve({
              ok: true,
              status: 200,
              data: { blob: { name: 't1-entry' }, filename: 'a.png', contentType: 'image/png' },
            })
          }
          return new Promise((resolve) => {
            resolveSecond = () =>
              resolve({
                ok: true,
                status: 200,
                data: { blob: { name: 't2-entry' }, filename: 'b.png', contentType: 'image/png' },
              })
          })
        },
        onChange: () => {},
      })

      manager.activate(TRADE_1)
      manager.ensureLoaded(TRADE_1, ['shot-1'])
      await new Promise((r) => setTimeout(r, 10))
      assert.equal(manager.getUrl('shot-1'), 'blob:t1-entry')

      // Switch to Trade 2 -> revokes Trade 1 blob URL
      manager.activate(TRADE_2)
      assert.ok(revoked.includes('blob:t1-entry'))
      assert.equal(manager.getUrl('shot-1'), undefined)

      // Start slow fetch on Trade 2, then dispose -> aborts cleanly
      manager.ensureLoaded(TRADE_2, ['shot-2'])
      await new Promise((r) => setTimeout(r, 10))
      manager.dispose()
      assert.ok(aborted.includes(`${TRADE_2}:shot-2`))
      resolveSecond?.()
    } finally {
      await close()
    }
  })
})
