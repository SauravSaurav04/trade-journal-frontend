import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createServer } from 'vite'

async function loadModules() {
  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const fsModule = await server.ssrLoadModule('/src/utils/screenshotFullscreen.ts')
    const navModule = await server.ssrLoadModule('/src/utils/screenshotNavigation.ts')
    return {
      createFullscreenViewerController: fsModule.createFullscreenViewerController,
      buildSectionNavigationList: navModule.buildSectionNavigationList,
      resolveAdjacentScreenshotId: navModule.resolveAdjacentScreenshotId,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createFakeFullscreenEnv({ requestBehavior = 'resolve' } = {}) {
  const listeners = new Map()
  let requestCalls = 0
  let exitCalls = 0
  let currentClock = 1000

  const doc = {
    fullscreenElement: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    emit(type) {
      for (const fn of listeners.get(type) ?? []) {
        fn({ type })
      }
    },
    async exitFullscreen() {
      exitCalls += 1
      doc.fullscreenElement = null
      doc.emit('fullscreenchange')
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0
    },
  }

  const target = {
    async requestFullscreen() {
      requestCalls += 1
      if (requestBehavior === 'reject') {
        throw new Error('Permissions check failed')
      }
      if (requestBehavior === 'pending') {
        return new Promise(() => {})
      }
      doc.fullscreenElement = target
      doc.emit('fullscreenchange')
    },
  }

  return {
    doc,
    target,
    getRequestCalls: () => requestCalls,
    getExitCalls: () => exitCalls,
    advanceClock: (ms) => {
      currentClock += ms
    },
    now: () => currentClock,
  }
}

describe('Native Fullscreen viewer controller (Option A Escape semantics)', () => {
  it('requests native fullscreen when opening a screenshot and prevents duplicate requests', async () => {
    const { createFullscreenViewerController, close } = await loadModules()
    try {
      const env = createFakeFullscreenEnv()
      const transitions = []
      const controller = createFullscreenViewerController({
        getDocument: () => env.doc,
        getTarget: () => env.target,
        onFullscreenChange: (active) => transitions.push(active),
        now: env.now,
      })

      controller.attach()
      const entered = await controller.requestFullscreen()
      assert.equal(entered, true)
      assert.equal(controller.isFullscreen(), true)
      assert.equal(env.getRequestCalls(), 1)
      assert.deepEqual(transitions, [true])

      // Duplicate call while already fullscreen is ignored
      const duplicate = await controller.requestFullscreen()
      assert.equal(duplicate, false)
      assert.equal(env.getRequestCalls(), 1)

      controller.detach()
    } finally {
      await close()
    }
  })

  it('first Escape exits fullscreen without closing viewer; second Escape closes viewer', async () => {
    const { createFullscreenViewerController, close } = await loadModules()
    try {
      const env = createFakeFullscreenEnv()
      let closedCount = 0
      const controller = createFullscreenViewerController({
        getDocument: () => env.doc,
        getTarget: () => env.target,
        now: env.now,
      })

      controller.attach()
      await controller.requestFullscreen()
      assert.equal(controller.isFullscreen(), true)

      // First Escape: exits fullscreen, viewer stays open
      const firstResult = controller.handleEscapeKey(() => {
        closedCount += 1
      })
      await Promise.resolve()
      assert.equal(firstResult, 'exited-fullscreen')
      assert.equal(env.getExitCalls(), 1)
      assert.equal(controller.isFullscreen(), false)
      assert.equal(closedCount, 0)

      // Immediate duplicate Escape in same tick is suppressed
      const immediate = controller.handleEscapeKey(() => {
        closedCount += 1
      })
      assert.equal(immediate, 'suppressed')
      assert.equal(closedCount, 0)

      // Second deliberate Escape closes the viewer
      env.advanceClock(250)
      const secondResult = controller.handleEscapeKey(() => {
        closedCount += 1
      })
      assert.equal(secondResult, 'closed-viewer')
      assert.equal(closedCount, 1)

      controller.detach()
    } finally {
      await close()
    }
  })

  it('synchronizes external fullscreen exit without closing viewer', async () => {
    const { createFullscreenViewerController, close } = await loadModules()
    try {
      const env = createFakeFullscreenEnv()
      const transitions = []
      let closedCount = 0
      const controller = createFullscreenViewerController({
        getDocument: () => env.doc,
        getTarget: () => env.target,
        onFullscreenChange: (active) => transitions.push(active),
        now: env.now,
      })

      controller.attach()
      await controller.requestFullscreen()

      // Simulate browser button / external exit firing fullscreenchange
      env.doc.fullscreenElement = null
      env.doc.emit('fullscreenchange')
      assert.equal(controller.isFullscreen(), false)
      assert.deepEqual(transitions, [true, false])
      assert.equal(closedCount, 0)

      // Subsequent Escape after external exit closes the viewer
      env.advanceClock(250)
      assert.equal(
        controller.handleEscapeKey(() => {
          closedCount += 1
        }),
        'closed-viewer',
      )
      assert.equal(closedCount, 1)

      controller.detach()
    } finally {
      await close()
    }
  })

  it('falls back gracefully when requestFullscreen() is rejected or unavailable', async () => {
    const { createFullscreenViewerController, close } = await loadModules()
    try {
      // Case 1: Rejected promise
      const rejectedEnv = createFakeFullscreenEnv({ requestBehavior: 'reject' })
      const rejectedController = createFullscreenViewerController({
        getDocument: () => rejectedEnv.doc,
        getTarget: () => rejectedEnv.target,
        now: rejectedEnv.now,
      })
      rejectedController.attach()
      const enteredRejected = await rejectedController.requestFullscreen()
      assert.equal(enteredRejected, false)
      assert.equal(rejectedController.isFullscreen(), false)
      rejectedController.detach()

      // Case 2: API missing entirely
      const unsupportedEnv = createFakeFullscreenEnv()
      delete unsupportedEnv.target.requestFullscreen
      const unsupportedController = createFullscreenViewerController({
        getDocument: () => unsupportedEnv.doc,
        getTarget: () => unsupportedEnv.target,
        now: unsupportedEnv.now,
      })
      const enteredUnsupported = await unsupportedController.requestFullscreen()
      assert.equal(enteredUnsupported, false)
      assert.equal(unsupportedController.isFullscreen(), false)

      // Escape still closes CSS fallback viewer directly
      let closed = false
      assert.equal(
        unsupportedController.handleEscapeKey(() => {
          closed = true
        }),
        'closed-viewer',
      )
      assert.equal(closed, true)
    } finally {
      await close()
    }
  })

  it('prevents duplicate in-flight fullscreen requests and cleans up listeners & active fullscreen on close', async () => {
    const { createFullscreenViewerController, close } = await loadModules()
    try {
      const pendingEnv = createFakeFullscreenEnv({ requestBehavior: 'pending' })
      const pendingController = createFullscreenViewerController({
        getDocument: () => pendingEnv.doc,
        getTarget: () => pendingEnv.target,
        now: pendingEnv.now,
      })
      void pendingController.requestFullscreen()
      const second = await pendingController.requestFullscreen()
      assert.equal(second, false)
      assert.equal(pendingEnv.getRequestCalls(), 1)

      const env = createFakeFullscreenEnv()
      const controller = createFullscreenViewerController({
        getDocument: () => env.doc,
        getTarget: () => env.target,
        now: env.now,
      })
      controller.attach()
      assert.equal(env.doc.listenerCount('fullscreenchange'), 1)
      assert.equal(env.doc.listenerCount('webkitfullscreenchange'), 1)

      await controller.requestFullscreen()
      assert.equal(controller.isFullscreen(), true)

      controller.cleanupOnClose()
      await Promise.resolve()
      assert.equal(controller.isFullscreen(), false)
      assert.equal(env.getExitCalls(), 1)

      controller.detach()
      assert.equal(env.doc.listenerCount('fullscreenchange'), 0)
      assert.equal(env.doc.listenerCount('webkitfullscreenchange'), 0)
    } finally {
      await close()
    }
  })

  it('preserves independent Entry/Exit navigation both inside and outside native fullscreen', async () => {
    const {
      createFullscreenViewerController,
      buildSectionNavigationList,
      resolveAdjacentScreenshotId,
      close,
    } = await loadModules()
    try {
      const shots = [
        { id: 'e1', tradeId: 't', category: 'ENTRY', timeframe: '1m', originalFilename: '1.png', contentType: 'image/png', fileSize: 100, width: 100, height: 100, createdAt: '2026-12-30T10:00:00Z', contentUrl: '/1' },
        { id: 'e2', tradeId: 't', category: 'ENTRY', timeframe: '5m', originalFilename: '2.png', contentType: 'image/png', fileSize: 100, width: 100, height: 100, createdAt: '2026-12-30T10:05:00Z', contentUrl: '/2' },
        { id: 'x1', tradeId: 't', category: 'EXIT', timeframe: '1m', originalFilename: '3.png', contentType: 'image/png', fileSize: 100, width: 100, height: 100, createdAt: '2026-12-30T10:10:00Z', contentUrl: '/3' },
      ]
      const env = createFakeFullscreenEnv()
      const controller = createFullscreenViewerController({
        getDocument: () => env.doc,
        getTarget: () => env.target,
        now: env.now,
      })

      controller.attach()
      const entryNav = buildSectionNavigationList(shots, 'ENTRY')

      // Inside native fullscreen
      await controller.requestFullscreen()
      assert.equal(controller.isFullscreen(), true)
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e1', 'next'), 'e2')
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e2', 'next'), null)
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e2', 'prev'), 'e1')
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e1', 'prev'), null)

      // Outside native fullscreen (after first Escape)
      controller.handleEscapeKey(() => {})
      await Promise.resolve()
      assert.equal(controller.isFullscreen(), false)
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e1', 'next'), 'e2')
      assert.equal(resolveAdjacentScreenshotId(entryNav, 'e2', 'prev'), 'e1')

      controller.detach()
    } finally {
      await close()
    }
  })
})
