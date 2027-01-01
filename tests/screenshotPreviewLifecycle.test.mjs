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
    const apiClientModule = await server.ssrLoadModule('/src/services/apiClient.ts')
    const managerModule = await server.ssrLoadModule('/src/services/screenshotPreviewManager.ts')
    const panelModule = await server.ssrLoadModule(
      '/src/components/trades/ScreenshotSectionPanel.tsx',
    )
    const lightboxModule = await server.ssrLoadModule(
      '/src/components/trades/ScreenshotLightboxModal.tsx',
    )
    const workspaceModule = await server.ssrLoadModule(
      '/src/components/trades/TradeScreenshotsWorkspace.tsx',
    )

    return {
      apiClient: apiClientModule.apiClient,
      createScreenshotPreviewManager: managerModule.createScreenshotPreviewManager,
      ScreenshotSectionPanel: panelModule.ScreenshotSectionPanel,
      ScreenshotLightboxModal: lightboxModule.ScreenshotLightboxModal,
      TradeScreenshotsWorkspace: workspaceModule.TradeScreenshotsWorkspace,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushMicrotasks() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve()
  }
}

function makeAbortError(message = 'The operation was aborted.') {
  const err = new Error(message)
  err.name = 'AbortError'
  return err
}

const TRADE_1 = '11111111-1111-1111-1111-111111111111'
const TRADE_2 = '22222222-2222-2222-2222-222222222222'

function makeShot(overrides = {}) {
  return {
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    tradeId: TRADE_1,
    category: 'ENTRY',
    timeframe: '5m',
    originalFilename: 'chart.png',
    contentType: 'image/png',
    fileSize: 20480,
    width: 1280,
    height: 720,
    createdAt: '2026-12-30T10:15:00Z',
    contentUrl: `/api/v1/trades/${TRADE_1}/screenshots/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/content`,
    ...overrides,
  }
}

describe('apiClient.getBlob abort handling', () => {
  it('returns ABORTED (never unhandled rejection) before headers, during response.blob(), and maps stream errors to NETWORK_ERROR', async () => {
    const server = await createServer({
      logLevel: 'silent',
      envFile: false,
      define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('http://localhost:8080') },
      server: { middlewareMode: true },
      appType: 'custom',
    })
    const origFetch = globalThis.fetch
    try {
      const { apiClient } = await server.ssrLoadModule('/src/services/apiClient.ts')

      // Case 1: Abort before headers
      globalThis.fetch = async () => {
        throw makeAbortError()
      }
      const beforeHeaders = await apiClient.getBlob('/api/v1/trades/x/screenshots/1/content')
      assert.equal(beforeHeaders.ok, false)
      assert.equal(beforeHeaders.code, 'ABORTED')

      // Case 2: Abort while reading response.blob() after HTTP 200
      const controller = new AbortController()
      globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ 'Content-Type': 'image/png' }),
        blob: async () => {
          controller.abort()
          throw makeAbortError('Body stream aborted')
        },
      })
      const duringBlob = await apiClient.getBlob('/api/v1/trades/x/screenshots/1/content', {
        signal: controller.signal,
      })
      assert.equal(duringBlob.ok, false)
      assert.equal(duringBlob.code, 'ABORTED')

      // Case 3: Non-abort error while reading response.blob() returns NETWORK_ERROR
      globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ 'Content-Type': 'image/png' }),
        blob: async () => {
          throw new TypeError('network stream reset')
        },
      })
      const streamError = await apiClient.getBlob('/api/v1/trades/x/screenshots/1/content')
      assert.equal(streamError.ok, false)
      assert.equal(streamError.code, 'NETWORK_ERROR')
    } finally {
      globalThis.fetch = origFetch
      await server.close()
    }
  })
})

describe('screenshotPreviewManager lifecycle behavior', () => {
  it('loads previews once without duplicate fetches and creates a single Blob URL', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const calls = []
      const created = []
      const revoked = []
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async (tradeId, id) => {
          calls.push(`${tradeId}:${id}`)
          return {
            ok: true,
            status: 200,
            data: { blob: new Blob(['png'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
          }
        },
        createObjectUrl: () => {
          const url = `blob:test/${created.length + 1}`
          created.push(url)
          return url
        },
        revokeObjectUrl: (url) => revoked.push(url),
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      manager.ensureLoaded(TRADE_1, ['s1'])
      manager.ensureLoaded(TRADE_1, ['s1']) // duplicate call while pending
      await flushMicrotasks()
      manager.ensureLoaded(TRADE_1, ['s1']) // duplicate call after resolved

      assert.deepEqual(calls, [`${TRADE_1}:s1`])
      assert.equal(created.length, 1)
      assert.equal(revoked.length, 0)
      assert.equal(latest.urls.s1, 'blob:test/1')
      assert.equal(latest.loading.s1, undefined)
      assert.equal(latest.errors.s1, undefined)
      assert.deepEqual(manager.getInFlightIds(), [])
    } finally {
      await close()
    }
  })

  it('cleans up in-flight tracking after failures and allows retry after abort or error', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      let attempt = 0
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async () => {
          attempt += 1
          if (attempt === 1) {
            return { ok: false, code: 'ABORTED', message: 'aborted' }
          }
          if (attempt === 2) {
            throw new Error('unexpected rejection')
          }
          return {
            ok: true,
            status: 200,
            data: { blob: new Blob(['ok'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
          }
        },
        createObjectUrl: () => 'blob:test/recovered',
        revokeObjectUrl: () => {},
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      // Attempt 1: ABORTED -> not stuck in-flight, not stuck loading
      manager.ensureLoaded(TRADE_1, ['s1'])
      await flushMicrotasks()
      assert.deepEqual(manager.getInFlightIds(), [])
      assert.equal(latest.loading.s1, undefined)
      assert.equal(latest.errors.s1, undefined)

      // Attempt 2: thrown rejection -> marks error, clears in-flight & loading
      manager.ensureLoaded(TRADE_1, ['s1'])
      await flushMicrotasks()
      assert.deepEqual(manager.getInFlightIds(), [])
      assert.equal(latest.loading.s1, undefined)
      assert.equal(latest.errors.s1, true)

      // Attempt 3: explicit retry succeeds
      manager.retry(TRADE_1, 's1')
      await flushMicrotasks()
      assert.deepEqual(manager.getInFlightIds(), [])
      assert.equal(latest.urls.s1, 'blob:test/recovered')
      assert.equal(latest.errors.s1, undefined)
      assert.equal(latest.loading.s1, undefined)
    } finally {
      await close()
    }
  })

  it('does not abort unrelated previews when switching timeframes, switching Entry/Exit, or uploading', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const deferredById = new Map()
      const signalsById = new Map()
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async (_tradeId, id, options) => {
          const d = createDeferred()
          deferredById.set(id, d)
          signalsById.set(id, options.signal)
          return d.promise
        },
        createObjectUrl: (blob) => `blob:test/${blob.size}-${Math.random()}`,
        revokeObjectUrl: () => {},
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      // Start Entry 5m fetch
      manager.ensureLoaded(TRADE_1, ['entry-5m'])
      await flushMicrotasks()
      // Switch Entry timeframe to 15m (different visible IDs)
      manager.ensureLoaded(TRADE_1, ['entry-15m'])
      await flushMicrotasks()
      // Switch to Exit 1H and upload another Entry screenshot
      manager.ensureLoaded(TRADE_1, ['exit-1h', 'entry-5m-new'])
      await flushMicrotasks()

      // None of the earlier requests were aborted!
      assert.equal(signalsById.get('entry-5m').aborted, false)
      assert.equal(signalsById.get('entry-15m').aborted, false)
      assert.equal(signalsById.get('exit-1h').aborted, false)
      assert.equal(signalsById.get('entry-5m-new').aborted, false)

      // All complete cleanly
      for (const d of deferredById.values()) {
        d.resolve({
          ok: true,
          status: 200,
          data: { blob: new Blob(['img'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
        })
      }
      await flushMicrotasks()

      assert.ok(latest.urls['entry-5m'])
      assert.ok(latest.urls['entry-15m'])
      assert.ok(latest.urls['exit-1h'])
      assert.ok(latest.urls['entry-5m-new'])
      assert.deepEqual(manager.getInFlightIds(), [])
    } finally {
      await close()
    }
  })

  it('aborts only the deleted screenshot while pending and prevents late response resurrection', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const deferredById = new Map()
      const signalsById = new Map()
      const revoked = []
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async (_tradeId, id, options) => {
          const d = createDeferred()
          deferredById.set(id, d)
          signalsById.set(id, options.signal)
          return d.promise
        },
        createObjectUrl: () => `blob:test/${Math.random()}`,
        revokeObjectUrl: (url) => revoked.push(url),
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      manager.ensureLoaded(TRADE_1, ['keep', 'remove'])
      await flushMicrotasks()

      // Delete 'remove' while both are pending
      manager.cancelAndRemove('remove')
      assert.equal(signalsById.get('remove').aborted, true)
      assert.equal(signalsById.get('keep').aborted, false)
      assert.deepEqual(manager.getInFlightIds(), ['keep'])

      // Late resolution for deleted screenshot must NOT resurrect URL
      deferredById.get('remove').resolve({
        ok: true,
        status: 200,
        data: { blob: new Blob(['gone'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      deferredById.get('keep').resolve({
        ok: true,
        status: 200,
        data: { blob: new Blob(['stay'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      await flushMicrotasks()

      assert.equal(latest.urls.remove, undefined)
      assert.ok(latest.urls.keep)
      assert.deepEqual(manager.getInFlightIds(), [])
    } finally {
      await close()
    }
  })

  it('prevents stale responses after trade change or unmount and revokes orphaned Blob URLs', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const d1 = createDeferred()
      const created = []
      const revoked = []
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async (tradeId) => {
          if (tradeId === TRADE_1) return d1.promise
          return {
            ok: true,
            status: 200,
            data: { blob: new Blob(['t2'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
          }
        },
        createObjectUrl: () => {
          const url = `blob:test/${created.length + 1}`
          created.push(url)
          return url
        },
        revokeObjectUrl: (url) => revoked.push(url),
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      manager.ensureLoaded(TRADE_1, ['s1'])
      await flushMicrotasks()

      // Switch to TRADE_2 while TRADE_1 request is still in flight
      manager.activate(TRADE_2)
      manager.ensureLoaded(TRADE_2, ['s2'])
      await flushMicrotasks()

      // Late TRADE_1 response resolves
      d1.resolve({
        ok: true,
        status: 200,
        data: { blob: new Blob(['t1'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
      })
      await flushMicrotasks()

      assert.equal(latest.urls.s1, undefined)
      assert.ok(latest.urls.s2)

      // Dispose revokes TRADE_2 URL and clears in-flight
      manager.dispose()
      assert.deepEqual(revoked, [latest.urls.s2])
      assert.deepEqual(manager.getInFlightIds(), [])
    } finally {
      await close()
    }
  })

  it('handles image decoding errors by revoking the broken Blob URL and allowing retry', async () => {
    const { createScreenshotPreviewManager, close } = await loadModules()
    try {
      const created = []
      const revoked = []
      let latest = { urls: {}, loading: {}, errors: {} }

      const manager = createScreenshotPreviewManager({
        fetchBlob: async () => ({
          ok: true,
          status: 200,
          data: { blob: new Blob(['img'], { type: 'image/png' }), filename: null, contentType: 'image/png' },
        }),
        createObjectUrl: () => {
          const url = `blob:test/${created.length + 1}`
          created.push(url)
          return url
        },
        revokeObjectUrl: (url) => revoked.push(url),
        onChange: (snap) => {
          latest = snap
        },
      })

      manager.activate(TRADE_1)
      manager.ensureLoaded(TRADE_1, ['s1'])
      await flushMicrotasks()
      assert.equal(latest.urls.s1, 'blob:test/1')

      // Simulate <img onError>
      manager.markRenderError('s1')
      assert.equal(latest.urls.s1, undefined)
      assert.equal(latest.errors.s1, true)
      assert.deepEqual(revoked, ['blob:test/1'])

      // Retry creates a fresh URL and clears error
      manager.retry(TRADE_1, 's1')
      await flushMicrotasks()
      assert.equal(latest.urls.s1, 'blob:test/2')
      assert.equal(latest.errors.s1, undefined)
    } finally {
      await close()
    }
  })
})

describe('Gallery and Lightbox fallback / recovery rendering', () => {
  it('renders Preview unavailable with Retry button instead of infinite loading in Lightbox', async () => {
    const { ScreenshotLightboxModal, close } = await loadModules()
    try {
      const unavailableHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot(),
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
      assert.ok(unavailableHtml.includes('Preview unavailable'))
      assert.ok(unavailableHtml.includes('Retry'))
      assert.ok(!unavailableHtml.includes('Loading screenshot preview...'))

      const missingWithoutErrorHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot(),
          imageUrl: null,
          isLoading: false,
          hasError: false,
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
      assert.ok(missingWithoutErrorHtml.includes('Preview unavailable'))
      assert.ok(missingWithoutErrorHtml.includes('Retry'))

      const loadingHtml = renderToStaticMarkup(
        React.createElement(ScreenshotLightboxModal, {
          screenshot: makeShot(),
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
    } finally {
      await close()
    }
  })

  it('omits lazy loading on Blob URL thumbnails and renders Retry on unavailable cards', async () => {
    const { ScreenshotSectionPanel, close } = await loadModules()
    try {
      const shot = makeShot()
      const loadedHtml = renderToStaticMarkup(
        React.createElement(ScreenshotSectionPanel, {
          category: 'ENTRY',
          title: 'Entry Analysis',
          subtitle: 'Sub',
          selectedTimeframe: '5m',
          isActivePasteTarget: true,
          countsByTimeframe: { '1m': 0, '3m': 0, '5m': 1, '15m': 0, '30m': 0, '1H': 0, '4H': 0, '1D': 0 },
          totalCount: 1,
          screenshots: [shot],
          previewUrls: { [shot.id]: 'blob:test/1' },
          previewLoading: {},
          previewErrors: {},
          uploadProgress: null,
          errorMessage: null,
          noticeMessage: null,
          isDownloading: false,
          onActivateSection: () => {},
          onSelectTimeframe: () => {},
          onSelectFiles: () => {},
          onOpenScreenshot: () => {},
          onRequestDelete: () => {},
          onRetryPreview: () => {},
          onPreviewImageError: () => {},
          onDownloadAll: () => {},
          onDismissError: () => {},
          onDismissNotice: () => {},
        }),
      )
      assert.ok(loadedHtml.includes('src="blob:test/1"'))
      assert.ok(!loadedHtml.includes('loading="lazy"'))

      const failedHtml = renderToStaticMarkup(
        React.createElement(ScreenshotSectionPanel, {
          category: 'ENTRY',
          title: 'Entry Analysis',
          subtitle: 'Sub',
          selectedTimeframe: '5m',
          isActivePasteTarget: true,
          countsByTimeframe: { '1m': 0, '3m': 0, '5m': 1, '15m': 0, '30m': 0, '1H': 0, '4H': 0, '1D': 0 },
          totalCount: 1,
          screenshots: [shot],
          previewUrls: {},
          previewLoading: {},
          previewErrors: { [shot.id]: true },
          uploadProgress: null,
          errorMessage: null,
          noticeMessage: null,
          isDownloading: false,
          onActivateSection: () => {},
          onSelectTimeframe: () => {},
          onSelectFiles: () => {},
          onOpenScreenshot: () => {},
          onRequestDelete: () => {},
          onRetryPreview: () => {},
          onPreviewImageError: () => {},
          onDownloadAll: () => {},
          onDismissError: () => {},
          onDismissNotice: () => {},
        }),
      )
      assert.ok(failedHtml.includes('Preview unavailable'))
      assert.ok(failedHtml.includes('Retry'))
      assert.ok(!failedHtml.includes('Loading preview...'))
    } finally {
      await close()
    }
  })
})
