import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import type { ApiBlobResponse } from './apiClient.ts'

export interface ScreenshotPreviewSnapshot {
  urls: Record<string, string>
  loading: Record<string, boolean>
  errors: Record<string, boolean>
}

export interface ScreenshotPreviewManagerDeps {
  fetchBlob: (
    tradeId: string,
    screenshotId: string,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<ApiBlobResponse>>
  createObjectUrl?: (blob: Blob) => string
  revokeObjectUrl?: (url: string) => void
  onChange: (snapshot: ScreenshotPreviewSnapshot) => void
}

export interface ScreenshotPreviewManager {
  activate: (tradeId: string) => void
  ensureLoaded: (tradeId: string, screenshotIds: readonly string[]) => void
  retry: (tradeId: string, screenshotId: string) => void
  cancelAndRemove: (screenshotId: string) => void
  markRenderError: (screenshotId: string) => void
  getUrl: (screenshotId: string) => string | undefined
  getInFlightIds: () => string[]
  dispose: () => void
}

/**
 * Manages per-screenshot authenticated Blob URL fetches, cancellation,
 * cleanup, and revocation.
 *
 * - Each screenshot owns an independent AbortController so timeframe switches
 *   or mutations in another section never abort unrelated in-flight previews.
 * - Every in-flight entry is removed reliably in finally() using controller
 *   identity checks so aborted or superseded requests can never leak state or
 *   overwrite a newer retry.
 * - Epoch tracking guarantees stale async responses cannot update state after
 *   trade changes, deletions, or component unmount.
 */
export function createScreenshotPreviewManager(
  deps: ScreenshotPreviewManagerDeps,
): ScreenshotPreviewManager {
  const createUrl = deps.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob))
  const revokeUrl = deps.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url))

  let active = false
  let activeTradeId: string | null = null
  let epoch = 0

  let urls: Record<string, string> = {}
  let loading: Record<string, boolean> = {}
  let errors: Record<string, boolean> = {}
  const inFlightControllers = new Map<string, AbortController>()

  function emit(): void {
    deps.onChange({
      urls: { ...urls },
      loading: { ...loading },
      errors: { ...errors },
    })
  }

  function revokeAndClearAllUrls(): void {
    for (const url of Object.values(urls)) {
      revokeUrl(url)
    }
    urls = {}
  }

  function abortAllInFlight(): void {
    const controllers = Array.from(inFlightControllers.values())
    inFlightControllers.clear()
    for (const controller of controllers) {
      controller.abort()
    }
  }

  function resetInternalState(nextTradeId: string | null): void {
    epoch += 1
    activeTradeId = nextTradeId
    abortAllInFlight()
    revokeAndClearAllUrls()
    loading = {}
    errors = {}
  }

  function startFetch(tradeId: string, screenshotId: string): void {
    if (!active || activeTradeId !== tradeId) {
      return
    }
    if (urls[screenshotId] || inFlightControllers.has(screenshotId)) {
      return
    }

    const requestEpoch = epoch
    const controller = new AbortController()
    inFlightControllers.set(screenshotId, controller)

    const nextLoading = { ...loading, [screenshotId]: true }
    loading = nextLoading
    if (errors[screenshotId]) {
      const nextErrors = { ...errors }
      delete nextErrors[screenshotId]
      errors = nextErrors
    }
    emit()

    const isStillCurrent = () =>
      active &&
      epoch === requestEpoch &&
      activeTradeId === tradeId &&
      inFlightControllers.get(screenshotId) === controller

    Promise.resolve()
      .then(() => deps.fetchBlob(tradeId, screenshotId, { signal: controller.signal }))
      .then((res) => {
        if (!isStillCurrent() || controller.signal.aborted) {
          return
        }
        if (!res.ok) {
          if (res.code !== 'ABORTED') {
            errors = { ...errors, [screenshotId]: true }
          }
          return
        }
        const objectUrl = createUrl(res.data.blob)
        if (!isStillCurrent() || controller.signal.aborted) {
          revokeUrl(objectUrl)
          return
        }
        urls = { ...urls, [screenshotId]: objectUrl }
        if (errors[screenshotId]) {
          const nextErrors = { ...errors }
          delete nextErrors[screenshotId]
          errors = nextErrors
        }
      })
      .catch(() => {
        if (!isStillCurrent() || controller.signal.aborted) {
          return
        }
        errors = { ...errors, [screenshotId]: true }
      })
      .finally(() => {
        if (inFlightControllers.get(screenshotId) === controller) {
          inFlightControllers.delete(screenshotId)
          if (active && epoch === requestEpoch && loading[screenshotId]) {
            const nextLoadingAfter = { ...loading }
            delete nextLoadingAfter[screenshotId]
            loading = nextLoadingAfter
            emit()
          }
        }
      })
  }

  return {
    activate(tradeId: string) {
      const prevTradeId = activeTradeId
      const tradeChanged = prevTradeId !== tradeId
      active = true
      if (tradeChanged) {
        const hadData =
          Object.keys(urls).length > 0 ||
          Object.keys(loading).length > 0 ||
          Object.keys(errors).length > 0 ||
          inFlightControllers.size > 0
        resetInternalState(tradeId)
        if (prevTradeId !== null || hadData) {
          emit()
        }
      }
    },

    ensureLoaded(tradeId: string, screenshotIds: readonly string[]) {
      if (!active || activeTradeId !== tradeId) {
        return
      }
      for (const id of screenshotIds) {
        if (!id || urls[id] || errors[id] || inFlightControllers.has(id)) {
          continue
        }
        startFetch(tradeId, id)
      }
    },

    retry(tradeId: string, screenshotId: string) {
      if (!active || activeTradeId !== tradeId || !screenshotId) {
        return
      }
      const existingController = inFlightControllers.get(screenshotId)
      if (existingController) {
        inFlightControllers.delete(screenshotId)
        existingController.abort()
      }
      if (urls[screenshotId]) {
        revokeUrl(urls[screenshotId])
        const nextUrls = { ...urls }
        delete nextUrls[screenshotId]
        urls = nextUrls
      }
      if (errors[screenshotId]) {
        const nextErrors = { ...errors }
        delete nextErrors[screenshotId]
        errors = nextErrors
      }
      if (loading[screenshotId]) {
        const nextLoading = { ...loading }
        delete nextLoading[screenshotId]
        loading = nextLoading
      }
      startFetch(tradeId, screenshotId)
    },

    cancelAndRemove(screenshotId: string) {
      if (!screenshotId) {
        return
      }
      let changed = false
      const controller = inFlightControllers.get(screenshotId)
      if (controller) {
        inFlightControllers.delete(screenshotId)
        controller.abort()
        changed = true
      }
      if (urls[screenshotId]) {
        revokeUrl(urls[screenshotId])
        const nextUrls = { ...urls }
        delete nextUrls[screenshotId]
        urls = nextUrls
        changed = true
      }
      if (loading[screenshotId]) {
        const nextLoading = { ...loading }
        delete nextLoading[screenshotId]
        loading = nextLoading
        changed = true
      }
      if (errors[screenshotId]) {
        const nextErrors = { ...errors }
        delete nextErrors[screenshotId]
        errors = nextErrors
        changed = true
      }
      if (changed && active) {
        emit()
      }
    },

    markRenderError(screenshotId: string) {
      if (!screenshotId) {
        return
      }
      const controller = inFlightControllers.get(screenshotId)
      if (controller) {
        inFlightControllers.delete(screenshotId)
        controller.abort()
      }
      if (urls[screenshotId]) {
        revokeUrl(urls[screenshotId])
        const nextUrls = { ...urls }
        delete nextUrls[screenshotId]
        urls = nextUrls
      }
      if (loading[screenshotId]) {
        const nextLoading = { ...loading }
        delete nextLoading[screenshotId]
        loading = nextLoading
      }
      errors = { ...errors, [screenshotId]: true }
      if (active) {
        emit()
      }
    },

    getUrl(screenshotId: string) {
      return urls[screenshotId]
    },

    getInFlightIds() {
      return Array.from(inFlightControllers.keys())
    },

    dispose() {
      active = false
      resetInternalState(null)
    },
  }
}
