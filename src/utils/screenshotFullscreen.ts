export interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void> | void
  webkitRequestFullscreen?: () => Promise<void> | void
}

export interface FullscreenDocumentLike {
  fullscreenElement?: Element | FullscreenElementLike | null
  webkitFullscreenElement?: Element | FullscreenElementLike | null
  exitFullscreen?: () => Promise<void> | void
  webkitExitFullscreen?: () => Promise<void> | void
  addEventListener: (type: string, listener: EventListener) => void
  removeEventListener: (type: string, listener: EventListener) => void
}

export interface FullscreenViewerControllerDeps {
  getDocument: () => FullscreenDocumentLike | null | undefined
  getTarget: () => FullscreenElementLike | null | undefined
  onFullscreenChange?: (isFullscreen: boolean) => void
  now?: () => number
}

export type EscapeHandleResult = 'exited-fullscreen' | 'suppressed' | 'closed-viewer'

export interface FullscreenViewerController {
  attach: () => void
  detach: () => void
  isFullscreen: () => boolean
  requestFullscreen: () => Promise<boolean>
  exitFullscreen: () => Promise<boolean>
  handleEscapeKey: (onCloseViewer: () => void) => EscapeHandleResult
  cleanupOnClose: () => void
}

const SAME_TURN_ESCAPE_SUPPRESS_MS = 100

/**
 * Manages the browser Native Fullscreen API lifecycle for the screenshot viewer.
 *
 * Implements Option A Escape semantics:
 * - First Escape press exits native fullscreen and keeps the viewer open.
 * - Second Escape press (when no longer in fullscreen) closes the viewer.
 *
 * Falls back gracefully to the CSS full-viewport viewer whenever the Fullscreen
 * API is unavailable, unsupported, or rejected by the browser.
 */
export function createFullscreenViewerController(
  deps: FullscreenViewerControllerDeps,
): FullscreenViewerController {
  const getNow = deps.now ?? (() => Date.now())

  let attached = false
  let requestInFlight = false
  let lastKnownFullscreen = false
  let lastFullscreenExitAt = -Infinity

  function getActiveFullscreenElement(): Element | FullscreenElementLike | null {
    const doc = deps.getDocument()
    if (!doc) {
      return null
    }
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
  }

  function isTargetFullscreen(): boolean {
    const target = deps.getTarget()
    const active = getActiveFullscreenElement()
    if (!active) {
      return false
    }
    return target ? active === target : true
  }

  const handleFullscreenChange: EventListener = () => {
    const nowFullscreen = Boolean(getActiveFullscreenElement())
    if (lastKnownFullscreen && !nowFullscreen) {
      lastFullscreenExitAt = getNow()
    }
    lastKnownFullscreen = nowFullscreen
    deps.onFullscreenChange?.(nowFullscreen)
  }

  async function requestFullscreen(): Promise<boolean> {
    const target = deps.getTarget()
    if (!target) {
      return false
    }
    if (isTargetFullscreen() || requestInFlight) {
      return false
    }

    const requestFn = target.requestFullscreen ?? target.webkitRequestFullscreen
    if (typeof requestFn !== 'function') {
      return false
    }

    requestInFlight = true
    try {
      await Promise.resolve(requestFn.call(target))
      lastKnownFullscreen = Boolean(getActiveFullscreenElement())
      return true
    } catch {
      // Gracefully fall back to CSS full-viewport viewer when denied/unavailable.
      lastKnownFullscreen = Boolean(getActiveFullscreenElement())
      return false
    } finally {
      requestInFlight = false
    }
  }

  async function exitFullscreen(): Promise<boolean> {
    const doc = deps.getDocument()
    const active = getActiveFullscreenElement()
    if (!doc || !active) {
      return false
    }

    const exitFn = doc.exitFullscreen ?? doc.webkitExitFullscreen
    if (typeof exitFn !== 'function') {
      return false
    }

    try {
      await Promise.resolve(exitFn.call(doc))
      return true
    } catch {
      return false
    }
  }

  return {
    attach() {
      if (attached) {
        return
      }
      const doc = deps.getDocument()
      if (!doc) {
        return
      }
      lastKnownFullscreen = Boolean(getActiveFullscreenElement())
      doc.addEventListener('fullscreenchange', handleFullscreenChange)
      doc.addEventListener('webkitfullscreenchange', handleFullscreenChange)
      attached = true
    },

    detach() {
      if (!attached) {
        return
      }
      const doc = deps.getDocument()
      if (doc) {
        doc.removeEventListener('fullscreenchange', handleFullscreenChange)
        doc.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      }
      attached = false
    },

    isFullscreen() {
      return Boolean(getActiveFullscreenElement())
    },

    requestFullscreen,
    exitFullscreen,

    handleEscapeKey(onCloseViewer: () => void): EscapeHandleResult {
      if (getActiveFullscreenElement()) {
        // First Escape exits native fullscreen without closing the viewer.
        lastFullscreenExitAt = getNow()
        void exitFullscreen()
        return 'exited-fullscreen'
      }
      if (getNow() - lastFullscreenExitAt < SAME_TURN_ESCAPE_SUPPRESS_MS) {
        // Prevent browsers that emit Escape keydown immediately after
        // fullscreenchange from closing the viewer on the first Escape press.
        return 'suppressed'
      }
      onCloseViewer()
      return 'closed-viewer'
    },

    cleanupOnClose() {
      if (isTargetFullscreen()) {
        void exitFullscreen()
      }
    },
  }
}
