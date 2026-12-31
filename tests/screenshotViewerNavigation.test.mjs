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
    const navModule = await server.ssrLoadModule('/src/utils/screenshotNavigation.ts')
    const lightboxModule = await server.ssrLoadModule(
      '/src/components/trades/ScreenshotLightboxModal.tsx',
    )
    const managerModule = await server.ssrLoadModule('/src/services/screenshotPreviewManager.ts')

    return {
      buildSectionNavigationList: navModule.buildSectionNavigationList,
      resolveAdjacentScreenshotId: navModule.resolveAdjacentScreenshotId,
      resolveIdAfterDelete: navModule.resolveIdAfterDelete,
      ScreenshotLightboxModal: lightboxModule.ScreenshotLightboxModal,
      createScreenshotPreviewManager: managerModule.createScreenshotPreviewManager,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const TRADE_ID = '11111111-1111-1111-1111-111111111111'

function makeShot(id, category, timeframe, createdAt, filename = `${id}.png`) {
  return {
    id,
    tradeId: TRADE_ID,
    category,
    timeframe,
    originalFilename: filename,
    contentType: 'image/png',
    fileSize: 102400,
    width: 1920,
    height: 1080,
    createdAt,
    contentUrl: `/api/v1/trades/${TRADE_ID}/screenshots/${id}/content`,
  }
}

describe('Independent cross-timeframe screenshot navigation', () => {
  it('orders Entry and Exit independently across 1m -> 3m -> 5m -> 15m -> 30m -> 1H -> 4H -> 1D and skips empty timeframes', async () => {
    const { buildSectionNavigationList, close } = await loadModules()
    try {
      // Deliberately scrambled order + same-timestamp tie within 1m
      const screenshots = [
        makeShot('e-15m-2', 'ENTRY', '15m', '2026-12-30T10:20:00Z'),
        makeShot('x-1D-1', 'EXIT', '1D', '2026-12-30T12:00:00Z'),
        makeShot('e-1m-1', 'ENTRY', '1m', '2026-12-30T10:00:00Z'),
        makeShot('e-1m-2', 'ENTRY', '1m', '2026-12-30T10:00:00Z'),
        makeShot('x-3m-1', 'EXIT', '3m', '2026-12-30T11:00:00Z'),
        makeShot('e-5m-1', 'ENTRY', '5m', '2026-12-30T10:05:00Z'),
        makeShot('e-15m-1', 'ENTRY', '15m', '2026-12-30T10:15:00Z'),
        makeShot('x-4H-1', 'EXIT', '4H', '2026-12-30T11:30:00Z'),
        makeShot('x-3m-2', 'EXIT', '3m', '2026-12-30T11:01:00Z'),
        makeShot('e-1D-1', 'ENTRY', '1D', '2026-12-30T10:59:00Z'),
        makeShot('e-30m-1', 'ENTRY', '30m', '2026-12-30T10:30:00Z'),
        makeShot('e-1H-1', 'ENTRY', '1H', '2026-12-30T10:40:00Z'),
        makeShot('e-4H-1', 'ENTRY', '4H', '2026-12-30T10:50:00Z'),
        makeShot('e-3m-1', 'ENTRY', '3m', '2026-12-30T10:02:00Z'),
      ]

      const entryList = buildSectionNavigationList(screenshots, 'ENTRY')
      assert.deepEqual(
        entryList.map((s) => s.id),
        [
          'e-1m-1',
          'e-1m-2',
          'e-3m-1',
          'e-5m-1',
          'e-15m-1',
          'e-15m-2',
          'e-30m-1',
          'e-1H-1',
          'e-4H-1',
          'e-1D-1',
        ],
      )
      assert.ok(entryList.every((s) => s.category === 'ENTRY'))

      const exitList = buildSectionNavigationList(screenshots, 'EXIT')
      assert.deepEqual(
        exitList.map((s) => s.id),
        ['x-3m-1', 'x-3m-2', 'x-4H-1', 'x-1D-1'],
      )
      assert.ok(exitList.every((s) => s.category === 'EXIT'))
    } finally {
      await close()
    }
  })

  it('navigates forward and backward across timeframes without wrapping at boundaries', async () => {
    const { buildSectionNavigationList, resolveAdjacentScreenshotId, close } = await loadModules()
    try {
      const entry = buildSectionNavigationList(
        [
          makeShot('e-1m-1', 'ENTRY', '1m', '2026-12-30T10:00:00Z'),
          makeShot('e-1m-2', 'ENTRY', '1m', '2026-12-30T10:01:00Z'),
          makeShot('e-5m-1', 'ENTRY', '5m', '2026-12-30T10:05:00Z'),
          makeShot('e-15m-1', 'ENTRY', '15m', '2026-12-30T10:15:00Z'),
          makeShot('e-15m-2', 'ENTRY', '15m', '2026-12-30T10:16:00Z'),
        ],
        'ENTRY',
      )

      // Boundary at first: ArrowLeft does not wrap
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-1m-1', 'prev'), null)

      // Forward sequence across timeframes
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-1m-1', 'next'), 'e-1m-2')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-1m-2', 'next'), 'e-5m-1')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-5m-1', 'next'), 'e-15m-1')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-15m-1', 'next'), 'e-15m-2')

      // Boundary at last: ArrowRight does not wrap
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-15m-2', 'next'), null)

      // Backward sequence across timeframes
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-15m-2', 'prev'), 'e-15m-1')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-15m-1', 'prev'), 'e-5m-1')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-5m-1', 'prev'), 'e-1m-2')
      assert.equal(resolveAdjacentScreenshotId(entry, 'e-1m-2', 'prev'), 'e-1m-1')
    } finally {
      await close()
    }
  })

  it('resolves safe viewer target when deleting the currently displayed screenshot', async () => {
    const { buildSectionNavigationList, resolveIdAfterDelete, close } = await loadModules()
    try {
      const list = buildSectionNavigationList(
        [
          makeShot('s1', 'ENTRY', '1m', '2026-12-30T10:00:00Z'),
          makeShot('s2', 'ENTRY', '5m', '2026-12-30T10:05:00Z'),
          makeShot('s3', 'ENTRY', '15m', '2026-12-30T10:15:00Z'),
        ],
        'ENTRY',
      )

      // Deleting first or middle moves to next available screenshot
      assert.equal(resolveIdAfterDelete(list, 's1'), 's2')
      assert.equal(resolveIdAfterDelete(list, 's2'), 's3')

      // Deleting last falls back to previous screenshot
      assert.equal(resolveIdAfterDelete(list, 's3'), 's2')

      // Deleting the only screenshot closes the viewer (returns null)
      assert.equal(resolveIdAfterDelete([list[0]], 's1'), null)
    } finally {
      await close()
    }
  })

  it('handles rapid navigation while previews load without duplicate fetches or wrong URLs', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const calls = []
      const pending = new Map()
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: (_tradeId, id) => {
          calls.push(id)
          return new Promise((resolve) => {
            pending.set(id, resolve)
          })
        },
        createObjectUrl: (blob) => `blob:rapid/${blob.size}`,
        revokeObjectUrl: () => {},
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_ID)
      // Simulate rapid ArrowRight: s1 -> s2 -> s3 -> back to s2
      manager.ensureLoaded(TRADE_ID, ['s1'])
      manager.ensureLoaded(TRADE_ID, ['s2'])
      manager.ensureLoaded(TRADE_ID, ['s3'])
      manager.ensureLoaded(TRADE_ID, ['s2'])
      await new Promise((r) => setTimeout(r, 10))

      // Zero duplicate fetches
      assert.deepEqual(calls, ['s1', 's2', 's3'])

      // Resolve out of order: s3 (3 bytes) then s2 (2 bytes) then s1 (1 byte)
      pending.get('s3')({
        ok: true,
        status: 200,
        data: { blob: new Blob(['333'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      pending.get('s2')({
        ok: true,
        status: 200,
        data: { blob: new Blob(['22'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      pending.get('s1')({
        ok: true,
        status: 200,
        data: { blob: new Blob(['1'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      await new Promise((r) => setTimeout(r, 10))

      // Every ID maps strictly to its own Blob URL
      assert.equal(latest.urls.s1, 'blob:rapid/1')
      assert.equal(latest.urls.s2, 'blob:rapid/2')
      assert.equal(latest.urls.s3, 'blob:rapid/3')
      assert.deepEqual(manager.getInFlightIds(), [])
    } finally {
      await close()
    }
  })
})

describe('Full-screen ScreenshotLightboxModal rendering', () => {
  it('renders full-viewport viewer metadata, position X of Y, boundary disabled buttons, and image', async () => {
    const { ScreenshotLightboxModal, close } = await loadModules()
    try {
      const firstHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot('e-1m-1', 'ENTRY', '1m', '2026-12-30T10:00:00Z', 'entry-1m.png'),
          imageUrl: 'blob:test/entry-1m',
          currentIndex: 0,
          totalCount: 5,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
          onDownload: () => {},
          onDelete: () => {},
        }),
      )

      assert.ok(firstHtml.includes('class="td-ss-viewer"'))
      assert.ok(firstHtml.includes('data-ss-viewer-category="ENTRY"'))
      assert.ok(firstHtml.includes('data-ss-viewer-timeframe="1m"'))
      assert.ok(firstHtml.includes('1 of 5'))
      assert.ok(firstHtml.includes('Entry Analysis'))
      assert.ok(firstHtml.includes('entry-1m.png'))
      assert.ok(firstHtml.includes('src="blob:test/entry-1m"'))
      assert.ok(firstHtml.includes('class="td-ss-viewer__img"'))
      // First item: Previous disabled, Next enabled
      assert.match(firstHtml, /aria-label="Previous screenshot"[^>]*disabled=""/)
      assert.doesNotMatch(firstHtml, /aria-label="Next screenshot"[^>]*disabled=""/)
      // Keyboard hints shown
      assert.ok(firstHtml.includes('Previous'))
      assert.ok(firstHtml.includes('Next'))
      assert.ok(firstHtml.includes('Close'))

      const lastHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot('x-15m-2', 'EXIT', '15m', '2026-12-30T10:15:00Z', 'exit-15m.png'),
          imageUrl: 'blob:test/exit-15m',
          currentIndex: 4,
          totalCount: 5,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
          onDownload: () => {},
          onDelete: () => {},
        }),
      )

      assert.ok(lastHtml.includes('data-ss-viewer-category="EXIT"'))
      assert.ok(lastHtml.includes('data-ss-viewer-timeframe="15m"'))
      assert.ok(lastHtml.includes('5 of 5'))
      assert.ok(lastHtml.includes('Exit Analysis'))
      // Last item: Previous enabled, Next disabled
      assert.doesNotMatch(lastHtml, /aria-label="Previous screenshot"[^>]*disabled=""/)
      assert.match(lastHtml, /aria-label="Next screenshot"[^>]*disabled=""/)
    } finally {
      await close()
    }
  })

  it('renders loading and retry states cleanly in the full-screen viewer', async () => {
    const { ScreenshotLightboxModal, close } = await loadModules()
    try {
      const loadingHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot('s1', 'ENTRY', '5m', '2026-12-30T10:05:00Z'),
          imageUrl: null,
          isLoading: true,
          hasError: false,
          currentIndex: 0,
          totalCount: 1,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
          onDownload: () => {},
          onDelete: () => {},
        }),
      )
      assert.ok(loadingHtml.includes('Loading screenshot preview...'))

      const retryHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot('s1', 'ENTRY', '5m', '2026-12-30T10:05:00Z'),
          imageUrl: null,
          isLoading: false,
          hasError: true,
          currentIndex: 0,
          totalCount: 1,
          onClose: () => {},
          onPrev: () => {},
          onNext: () => {},
          onDownload: () => {},
          onDelete: () => {},
          onRetry: () => {},
        }),
      )
      assert.ok(retryHtml.includes('Preview unavailable'))
      assert.ok(retryHtml.includes('Retry'))
    } finally {
      await close()
    }
  })
})
