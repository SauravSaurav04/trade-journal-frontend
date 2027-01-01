import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { screenshotsApi } from '../../services/screenshotsApi.ts'
import {
  createScreenshotPreviewManager,
  type ScreenshotPreviewManager,
  type ScreenshotPreviewSnapshot,
} from '../../services/screenshotPreviewManager.ts'
import {
  type ScreenshotCategory,
  type ScreenshotTimeframe,
  type ScreenshotUploadProgress,
  type TradeScreenshotItem,
  type TradeScreenshotListResponse,
} from '../../types/screenshots.ts'
import {
  createFullscreenViewerController,
  type FullscreenViewerController,
} from '../../utils/screenshotFullscreen.ts'
import {
  buildSectionNavigationList,
  resolveAdjacentScreenshotId,
  resolveIdAfterDelete,
} from '../../utils/screenshotNavigation.ts'
import {
  extractClipboardImages,
  validateScreenshotBatch,
} from '../../utils/screenshotValidation.ts'
import { ScreenshotLightboxModal } from './ScreenshotLightboxModal.tsx'
import { ScreenshotSectionPanel } from './ScreenshotSectionPanel.tsx'
import { TradeModalShell } from './TradeModalShell.tsx'

export interface TradeScreenshotsWorkspaceProps {
  tradeId: string
  tradeNumber?: number
  instrument?: string
  readOnly?: boolean
  onCountsChange?: (counts: { entryTotal: number; exitTotal: number }) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    status: 'loading' | 'ready' | 'error'
    data?: TradeScreenshotListResponse | null
    error?: string | null
    activePasteCategory?: ScreenshotCategory
    entryTimeframe?: ScreenshotTimeframe
    exitTimeframe?: ScreenshotTimeframe
    previewUrls?: Record<string, string>
    previewLoading?: Record<string, boolean>
    previewErrors?: Record<string, boolean>
  }
}

function createEmptyCounts(): Record<ScreenshotTimeframe, number> {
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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    return true
  }
  return target.isContentEditable
}

export const TradeScreenshotsWorkspace: React.FC<TradeScreenshotsWorkspaceProps> = ({
  tradeId,
  tradeNumber,
  instrument,
  readOnly = false,
  onCountsChange,
  initialState,
}) => {
  const hasInitial = initialState !== undefined
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    initialState?.status ?? 'loading',
  )
  const [loadError, setLoadError] = useState<string | null>(initialState?.error ?? null)
  const [screenshots, setScreenshots] = useState<TradeScreenshotItem[]>(
    initialState?.data?.screenshots ?? [],
  )
  const [entryCounts, setEntryCounts] = useState<Record<ScreenshotTimeframe, number>>(
    initialState?.data?.entryCounts ?? createEmptyCounts(),
  )
  const [exitCounts, setExitCounts] = useState<Record<ScreenshotTimeframe, number>>(
    initialState?.data?.exitCounts ?? createEmptyCounts(),
  )
  const [entryTotal, setEntryTotal] = useState<number>(initialState?.data?.entryTotal ?? 0)
  const [exitTotal, setExitTotal] = useState<number>(initialState?.data?.exitTotal ?? 0)

  const [entryTimeframe, setEntryTimeframe] = useState<ScreenshotTimeframe>(
    initialState?.entryTimeframe ?? '1m',
  )
  const [exitTimeframe, setExitTimeframe] = useState<ScreenshotTimeframe>(
    initialState?.exitTimeframe ?? '1m',
  )
  const [activePasteCategory, setActivePasteCategory] = useState<ScreenshotCategory>(
    initialState?.activePasteCategory ?? 'ENTRY',
  )

  const [previewState, setPreviewState] = useState<ScreenshotPreviewSnapshot>(() => ({
    urls: initialState?.previewUrls ?? {},
    loading: initialState?.previewLoading ?? {},
    errors: initialState?.previewErrors ?? {},
  }))
  const previewManagerRef = useRef<ScreenshotPreviewManager | null>(null)
  const fullscreenHostRef = useRef<HTMLDivElement>(null)
  const fullscreenControllerRef = useRef<FullscreenViewerController | null>(null)

  const [uploadProgress, setUploadProgress] = useState<
    Record<ScreenshotCategory, ScreenshotUploadProgress | null>
  >({ ENTRY: null, EXIT: null })
  const [sectionErrors, setSectionErrors] = useState<Record<ScreenshotCategory, string | null>>({
    ENTRY: null,
    EXIT: null,
  })
  const [sectionNotices, setSectionNotices] = useState<Record<ScreenshotCategory, string | null>>({
    ENTRY: null,
    EXIT: null,
  })
  const [downloading, setDownloading] = useState<Record<ScreenshotCategory, boolean>>({
    ENTRY: false,
    EXIT: false,
  })

  const [lightboxId, setLightboxId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<TradeScreenshotItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const activePasteRef = useRef<{ category: ScreenshotCategory; timeframe: ScreenshotTimeframe }>({
    category: activePasteCategory,
    timeframe: activePasteCategory === 'ENTRY' ? entryTimeframe : exitTimeframe,
  })

  useEffect(() => {
    activePasteRef.current = {
      category: activePasteCategory,
      timeframe: activePasteCategory === 'ENTRY' ? entryTimeframe : exitTimeframe,
    }
  }, [activePasteCategory, entryTimeframe, exitTimeframe])

  const applyCountsFromResponse = useCallback(
    (data: TradeScreenshotListResponse) => {
      setEntryCounts(data.entryCounts)
      setExitCounts(data.exitCounts)
      setEntryTotal(data.entryTotal)
      setExitTotal(data.exitTotal)
      onCountsChange?.({ entryTotal: data.entryTotal, exitTotal: data.exitTotal })
    },
    [onCountsChange],
  )

  // Initial load of screenshot metadata for this trade
  useEffect(() => {
    if (hasInitial && reloadNonce === 0) {
      return
    }
    const controller = new AbortController()

    void screenshotsApi.listScreenshots(tradeId, {}, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted) return
      if (!res.ok) {
        if (res.code === 'ABORTED') return
        setLoadError(res.message)
        setStatus('error')
        return
      }
      setScreenshots(res.data.screenshots)
      applyCountsFromResponse(res.data)
      setLoadError(null)
      setStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [tradeId, hasInitial, reloadNonce, applyCountsFromResponse])

  // Manage per-screenshot preview fetch & Blob URL lifecycle safely across
  // trade changes, StrictMode remounts, and component unmount.
  useEffect(() => {
    if (!previewManagerRef.current) {
      previewManagerRef.current = createScreenshotPreviewManager({
        fetchBlob: (targetTradeId, screenshotId, options) =>
          screenshotsApi.fetchScreenshotBlob(targetTradeId, screenshotId, options),
        onChange: (snapshot) => setPreviewState(snapshot),
      })
    }
    const manager = previewManagerRef.current
    manager.activate(tradeId)

    return () => {
      manager.dispose()
    }
  }, [tradeId])

  // Attach native fullscreen change listeners and ensure fullscreen exits on unmount.
  useEffect(() => {
    if (!fullscreenControllerRef.current) {
      fullscreenControllerRef.current = createFullscreenViewerController({
        getDocument: () => (typeof document !== 'undefined' ? document : null),
        getTarget: () => fullscreenHostRef.current,
      })
    }
    const controller = fullscreenControllerRef.current
    controller.attach()

    return () => {
      controller.cleanupOnClose()
      controller.detach()
    }
  }, [])

  const entryVisibleScreenshots = useMemo(
    () =>
      screenshots.filter(
        (shot) => shot.category === 'ENTRY' && shot.timeframe === entryTimeframe,
      ),
    [screenshots, entryTimeframe],
  )

  const exitVisibleScreenshots = useMemo(
    () =>
      screenshots.filter(
        (shot) => shot.category === 'EXIT' && shot.timeframe === exitTimeframe,
      ),
    [screenshots, exitTimeframe],
  )

  const visibleScreenshotIdsKey = useMemo(
    () =>
      [...entryVisibleScreenshots, ...exitVisibleScreenshots]
        .map((shot) => shot.id)
        .join(','),
    [entryVisibleScreenshots, exitVisibleScreenshots],
  )

  // Ensure visible screenshots have previews loaded without aborting unrelated
  // in-flight requests when switching timeframes or updating the other section.
  useEffect(() => {
    if (status !== 'ready' || !visibleScreenshotIdsKey) return
    const ids = visibleScreenshotIdsKey.split(',')
    previewManagerRef.current?.ensureLoaded(tradeId, ids)
  }, [tradeId, status, visibleScreenshotIdsKey])

  const handleUploadFiles = useCallback(
    async (
      category: ScreenshotCategory,
      timeframe: ScreenshotTimeframe,
      incomingFiles: File[],
      source: 'picker' | 'paste',
    ) => {
      if (readOnly || incomingFiles.length === 0) return

      setSectionErrors((prev) => ({ ...prev, [category]: null }))
      setSectionNotices((prev) => ({ ...prev, [category]: null }))

      const { validFiles, errors } = validateScreenshotBatch(incomingFiles)
      if (errors.length > 0) {
        setSectionErrors((prev) => ({
          ...prev,
          [category]: errors.join(' '),
        }))
      }
      if (validFiles.length === 0) {
        return
      }

      setUploadProgress((prev) => ({
        ...prev,
        [category]: {
          fileCount: validFiles.length,
          fileNames: validFiles.map((f) => f.name),
          percent: 0,
          timeframe,
        },
      }))

      const result = await screenshotsApi.uploadScreenshots(
        tradeId,
        category,
        timeframe,
        validFiles,
        {
          onProgress: (percent) => {
            setUploadProgress((prev) =>
              prev[category] ? { ...prev, [category]: { ...prev[category]!, percent } } : prev,
            )
          },
        },
      )

      setUploadProgress((prev) => ({ ...prev, [category]: null }))

      if (!result.ok) {
        setSectionErrors((prev) => ({
          ...prev,
          [category]: result.message,
        }))
        return
      }

      setScreenshots((prev) => {
        const existingIds = new Set(prev.map((item) => item.id))
        const newlyAdded = result.data.screenshots.filter((item) => !existingIds.has(item.id))
        return [...prev, ...newlyAdded]
      })
      applyCountsFromResponse(result.data)

      const count = result.data.screenshots.length
      const actionLabel = source === 'paste' ? 'Pasted' : 'Uploaded'
      setSectionNotices((prev) => ({
        ...prev,
        [category]: `${actionLabel} ${count} ${count === 1 ? 'screenshot' : 'screenshots'} to ${timeframe}.`,
      }))
    },
    [tradeId, readOnly, applyCountsFromResponse],
  )

  // Direct Ctrl + V clipboard paste listener (no Paste button required)
  useEffect(() => {
    if (status !== 'ready' || readOnly) return

    const handlePaste = (event: ClipboardEvent) => {
      if (lightboxId || pendingDelete) {
        return
      }
      if (isEditableElement(event.target)) {
        return
      }

      const { category, timeframe } = activePasteRef.current
      const extracted = extractClipboardImages(event.clipboardData, category, timeframe)

      if (extracted.files.length > 0) {
        event.preventDefault()
        void handleUploadFiles(category, timeframe, extracted.files, 'paste')
        return
      }

      if (extracted.rejectedCount > 0) {
        event.preventDefault()
        const detail =
          extracted.unsupportedTypes.length > 0
            ? ` (${extracted.unsupportedTypes.join(', ')})`
            : ''
        setSectionNotices((prev) => ({ ...prev, [category]: null }))
        setSectionErrors((prev) => ({
          ...prev,
          [category]: `Unsupported clipboard content${detail}. Only PNG, JPG, and JPEG chart screenshots can be pasted.`,
        }))
        return
      }

      if (extracted.hasAnyContent) {
        setSectionNotices((prev) => ({ ...prev, [category]: null }))
        setSectionErrors((prev) => ({
          ...prev,
          [category]:
            'No image found in clipboard. Capture a chart with Win + Shift + S (PNG/JPG/JPEG), then press Ctrl + V.',
        }))
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('paste', handlePaste)
    }
  }, [status, readOnly, lightboxId, pendingDelete, handleUploadFiles])

  const handleDownloadAll = useCallback(
    async (category: ScreenshotCategory) => {
      setSectionErrors((prev) => ({ ...prev, [category]: null }))
      setDownloading((prev) => ({ ...prev, [category]: true }))

      const result = await screenshotsApi.downloadSectionZip(tradeId, category)
      setDownloading((prev) => ({ ...prev, [category]: false }))

      if (!result.ok) {
        setSectionErrors((prev) => ({ ...prev, [category]: result.message }))
        return
      }

      const fallbackName = `trade-${tradeNumber ?? 'screenshots'}-${(instrument ?? 'chart').toLowerCase()}-${category.toLowerCase()}-screenshots.zip`
      triggerBlobDownload(result.data.blob, result.data.filename ?? fallbackName)
    },
    [tradeId, tradeNumber, instrument],
  )

  const handleDownloadSingle = useCallback(
    async (screenshot: TradeScreenshotItem) => {
      const cachedUrl = previewManagerRef.current?.getUrl(screenshot.id)
      if (cachedUrl) {
        const link = document.createElement('a')
        link.href = cachedUrl
        link.download = screenshot.originalFilename
        link.style.display = 'none'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        return
      }

      const res = await screenshotsApi.fetchScreenshotBlob(tradeId, screenshot.id)
      if (!res.ok) {
        setSectionErrors((prev) => ({ ...prev, [screenshot.category]: res.message }))
        return
      }
      triggerBlobDownload(res.data.blob, screenshot.originalFilename)
    },
    [tradeId],
  )

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete || readOnly) return
    setIsDeleting(true)
    setDeleteError(null)

    const target = pendingDelete
    const res = await screenshotsApi.deleteScreenshot(tradeId, target.id)
    setIsDeleting(false)

    if (!res.ok) {
      setDeleteError(res.message)
      return
    }

    // Abort any pending preview request and revoke cached Blob URL safely
    previewManagerRef.current?.cancelAndRemove(target.id)

    setScreenshots((prev) => prev.filter((item) => item.id !== target.id))
    if (target.category === 'ENTRY') {
      const nextEntryCounts = {
        ...entryCounts,
        [target.timeframe]: Math.max(0, (entryCounts[target.timeframe] ?? 0) - 1),
      }
      const nextEntryTotal = Math.max(0, entryTotal - 1)
      setEntryCounts(nextEntryCounts)
      setEntryTotal(nextEntryTotal)
      onCountsChange?.({ entryTotal: nextEntryTotal, exitTotal })
    } else {
      const nextExitCounts = {
        ...exitCounts,
        [target.timeframe]: Math.max(0, (exitCounts[target.timeframe] ?? 0) - 1),
      }
      const nextExitTotal = Math.max(0, exitTotal - 1)
      setExitCounts(nextExitCounts)
      setExitTotal(nextExitTotal)
      onCountsChange?.({ entryTotal, exitTotal: nextExitTotal })
    }

    if (lightboxId === target.id) {
      const currentNavList = buildSectionNavigationList(screenshots, target.category)
      const nextId = resolveIdAfterDelete(currentNavList, target.id)
      setLightboxId(nextId)
    }
    setPendingDelete(null)
    setDeleteError(null)
    setSectionNotices((prev) => ({
      ...prev,
      [target.category]: `Deleted "${target.originalFilename}".`,
    }))
  }, [
    pendingDelete,
    readOnly,
    tradeId,
    screenshots,
    entryCounts,
    exitCounts,
    entryTotal,
    exitTotal,
    lightboxId,
    onCountsChange,
  ])

  const activeLightboxScreenshot = useMemo(
    () => (lightboxId ? screenshots.find((s) => s.id === lightboxId) ?? null : null),
    [lightboxId, screenshots],
  )

  const lightboxNavigationList = useMemo(() => {
    if (!activeLightboxScreenshot) return []
    return buildSectionNavigationList(screenshots, activeLightboxScreenshot.category)
  }, [activeLightboxScreenshot, screenshots])

  const lightboxIndex = activeLightboxScreenshot
    ? lightboxNavigationList.findIndex((s) => s.id === activeLightboxScreenshot.id)
    : -1

  // Ensure the currently displayed full-screen screenshot has a preview fetch
  // when navigating across timeframes (even rapidly), without duplicating requests.
  useEffect(() => {
    if (!activeLightboxScreenshot) return
    const id = activeLightboxScreenshot.id
    if (
      !previewState.urls[id] &&
      !previewState.loading[id] &&
      !previewState.errors[id]
    ) {
      previewManagerRef.current?.ensureLoaded(tradeId, [id])
    }
  }, [
    tradeId,
    activeLightboxScreenshot,
    previewState.urls,
    previewState.loading,
    previewState.errors,
  ])

  const handleOpenScreenshot = useCallback((shot: TradeScreenshotItem) => {
    // Request native fullscreen synchronously inside the user click gesture.
    void fullscreenControllerRef.current?.requestFullscreen()
    setLightboxId(shot.id)
  }, [])

  const handleCloseLightbox = useCallback(() => {
    fullscreenControllerRef.current?.cleanupOnClose()
    setLightboxId(null)
  }, [])

  const handleViewerEscape = useCallback(() => {
    const controller = fullscreenControllerRef.current
    if (!controller) {
      setLightboxId(null)
      return
    }
    // Option A: First Escape exits native fullscreen and keeps viewer open;
    // second Escape closes the viewer and returns to the gallery.
    controller.handleEscapeKey(() => setLightboxId(null))
  }, [])

  const handleNavigateLightbox = useCallback(
    (direction: 'prev' | 'next') => {
      setLightboxId((currentId) => {
        if (!currentId) return currentId
        const currentShot = screenshots.find((s) => s.id === currentId)
        if (!currentShot) return null
        const navList = buildSectionNavigationList(screenshots, currentShot.category)
        return resolveAdjacentScreenshotId(navList, currentId, direction) ?? currentId
      })
    },
    [screenshots],
  )

  const handleRetryPreview = useCallback(
    (shot: TradeScreenshotItem) => {
      previewManagerRef.current?.retry(tradeId, shot.id)
    },
    [tradeId],
  )

  const handlePreviewImageError = useCallback((shot: TradeScreenshotItem) => {
    previewManagerRef.current?.markRenderError(shot.id)
  }, [])

  if (status === 'loading') {
    return (
      <div className="td-ss-workspace" role="status" aria-live="polite" aria-busy="true">
        <span className="dash-kpi-card__sr-only">Loading screenshots</span>
        <div className="td-skeleton-block td-ss-skeleton" aria-hidden="true" />
        <div className="td-skeleton-block td-ss-skeleton" aria-hidden="true" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <section className="dash-state-card dash-state-card--error td-state-card" role="alert">
        <h2 className="dash-state-card__title">Unable to load screenshots</h2>
        <p className="dash-state-card__message">
          {loadError ?? 'Something went wrong while loading screenshots for this trade.'}
        </p>
        <button
          type="button"
          className="dash-btn dash-btn--gold"
          onClick={() => {
            setStatus('loading')
            setLoadError(null)
            setReloadNonce((n) => n + 1)
          }}
        >
          Retry
        </button>
      </section>
    )
  }

  return (
    <div className="td-ss-workspace" data-td-screenshots="true">
      <ScreenshotSectionPanel
        category="ENTRY"
        title="Entry Analysis"
        subtitle="Chart setups, confirmations, and higher-timeframe bias before entry."
        selectedTimeframe={entryTimeframe}
        isActivePasteTarget={activePasteCategory === 'ENTRY'}
        countsByTimeframe={entryCounts}
        totalCount={entryTotal}
        screenshots={entryVisibleScreenshots}
        previewUrls={previewState.urls}
        previewLoading={previewState.loading}
        previewErrors={previewState.errors}
        uploadProgress={uploadProgress.ENTRY}
        errorMessage={sectionErrors.ENTRY}
        noticeMessage={sectionNotices.ENTRY}
        isDownloading={downloading.ENTRY}
        readOnly={readOnly}
        onActivateSection={() => setActivePasteCategory('ENTRY')}
        onSelectTimeframe={(tf) => {
          setEntryTimeframe(tf)
          setActivePasteCategory('ENTRY')
        }}
        onSelectFiles={(files) => void handleUploadFiles('ENTRY', entryTimeframe, files, 'picker')}
        onOpenScreenshot={handleOpenScreenshot}
        onRequestDelete={(shot) => {
          setDeleteError(null)
          setPendingDelete(shot)
        }}
        onRetryPreview={handleRetryPreview}
        onPreviewImageError={handlePreviewImageError}
        onDownloadAll={() => void handleDownloadAll('ENTRY')}
        onDismissError={() => setSectionErrors((prev) => ({ ...prev, ENTRY: null }))}
        onDismissNotice={() => setSectionNotices((prev) => ({ ...prev, ENTRY: null }))}
      />

      <ScreenshotSectionPanel
        category="EXIT"
        title="Exit Analysis"
        subtitle="Execution review, trade management, and exit screenshots across timeframes."
        selectedTimeframe={exitTimeframe}
        isActivePasteTarget={activePasteCategory === 'EXIT'}
        countsByTimeframe={exitCounts}
        totalCount={exitTotal}
        screenshots={exitVisibleScreenshots}
        previewUrls={previewState.urls}
        previewLoading={previewState.loading}
        previewErrors={previewState.errors}
        uploadProgress={uploadProgress.EXIT}
        errorMessage={sectionErrors.EXIT}
        noticeMessage={sectionNotices.EXIT}
        isDownloading={downloading.EXIT}
        readOnly={readOnly}
        onActivateSection={() => setActivePasteCategory('EXIT')}
        onSelectTimeframe={(tf) => {
          setExitTimeframe(tf)
          setActivePasteCategory('EXIT')
        }}
        onSelectFiles={(files) => void handleUploadFiles('EXIT', exitTimeframe, files, 'picker')}
        onOpenScreenshot={handleOpenScreenshot}
        onRequestDelete={(shot) => {
          setDeleteError(null)
          setPendingDelete(shot)
        }}
        onRetryPreview={handleRetryPreview}
        onPreviewImageError={handlePreviewImageError}
        onDownloadAll={() => void handleDownloadAll('EXIT')}
        onDismissError={() => setSectionErrors((prev) => ({ ...prev, EXIT: null }))}
        onDismissNotice={() => setSectionNotices((prev) => ({ ...prev, EXIT: null }))}
      />

      <div
        ref={fullscreenHostRef}
        className={`td-ss-viewer-host${activeLightboxScreenshot ? ' td-ss-viewer-host--open' : ''}`}
      >
        {activeLightboxScreenshot && (
          <ScreenshotLightboxModal
            screenshot={activeLightboxScreenshot}
            imageUrl={previewState.urls[activeLightboxScreenshot.id] ?? null}
            isLoading={Boolean(previewState.loading[activeLightboxScreenshot.id])}
            hasError={Boolean(previewState.errors[activeLightboxScreenshot.id])}
            currentIndex={Math.max(0, lightboxIndex)}
            totalCount={lightboxNavigationList.length}
            suspendKeyboard={Boolean(pendingDelete)}
            onEscape={handleViewerEscape}
            onClose={handleCloseLightbox}
            onPrev={() => handleNavigateLightbox('prev')}
            onNext={() => handleNavigateLightbox('next')}
            onDownload={(shot) => void handleDownloadSingle(shot)}
            onDelete={(shot) => {
              setDeleteError(null)
              setPendingDelete(shot)
            }}
            onRetry={() => handleRetryPreview(activeLightboxScreenshot)}
            onImageError={() => handlePreviewImageError(activeLightboxScreenshot)}
          />
        )}
      </div>

      {pendingDelete && (
        <TradeModalShell
          title="Delete screenshot?"
          subtitle={`${pendingDelete.category === 'ENTRY' ? 'Entry Analysis' : 'Exit Analysis'} · ${pendingDelete.timeframe}`}
          size="md"
          closeDisabled={isDeleting}
          onClose={() => {
            if (!isDeleting) {
              setPendingDelete(null)
              setDeleteError(null)
            }
          }}
          footer={
            <div className="td-ss-confirm__footer">
              <button
                type="button"
                className="td-ss-btn td-ss-btn--ghost"
                disabled={isDeleting}
                onClick={() => {
                  setPendingDelete(null)
                  setDeleteError(null)
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="td-ss-btn td-ss-btn--danger"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
              >
                {isDeleting ? 'Deleting...' : 'Delete Screenshot'}
              </button>
            </div>
          }
        >
          <p className="td-ss-confirm__text">
            Are you sure you want to permanently delete{' '}
            <strong>{pendingDelete.originalFilename}</strong>? This removes both its metadata and
            stored image file.
          </p>
          {deleteError && (
            <div className="td-ss-banner td-ss-banner--error td-ss-confirm__error" role="alert">
              <span>{deleteError}</span>
            </div>
          )}
        </TradeModalShell>
      )}
    </div>
  )
}
