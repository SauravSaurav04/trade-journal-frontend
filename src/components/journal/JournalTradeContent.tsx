import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createScreenshotPreviewManager,
  type ScreenshotPreviewManager,
  type ScreenshotPreviewSnapshot,
} from '../../services/screenshotPreviewManager.ts'
import { screenshotsApi } from '../../services/screenshotsApi.ts'
import { tradesApi } from '../../services/tradesApi.ts'
import type { ScreenshotCategory, TradeScreenshotItem } from '../../types/screenshots.ts'
import type { TradeDetailResponse } from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { selectPrimaryScreenshot } from '../../utils/journalSelection.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'
import { createFullscreenViewerController, type FullscreenViewerController } from '../../utils/screenshotFullscreen.ts'
import {
  buildSectionNavigationList,
  resolveAdjacentScreenshotId,
} from '../../utils/screenshotNavigation.ts'
import {
  formatTradeDateTime,
  formatTradeDuration,
  getTradeOutcomeResult,
  sumFeesAndSwap,
} from '../../utils/tradeDetailsFormat.ts'
import { formatTradePrice } from '../../utils/tradesFormat.ts'
import { JournalScreenshotCard } from './JournalScreenshotCard.tsx'
import { JournalScreenshotViewer } from './JournalScreenshotViewer.tsx'
import { JournalTradeHeader } from './JournalTradeHeader.tsx'
import { JournalTradeSummary } from './JournalTradeSummary.tsx'

export interface JournalTradeContentProps {
  tradeId: string
  timezone: string
  prevTradeId: string | null
  nextTradeId: string | null
  onPrevTrade?: () => void
  onNextTrade?: () => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    detailStatus: 'loading' | 'ready' | 'not-found' | 'error'
    trade?: TradeDetailResponse | null
    detailError?: string | null
    screenshotsStatus?: 'loading' | 'ready' | 'error'
    screenshots?: TradeScreenshotItem[]
    screenshotsError?: string | null
    previewUrls?: Record<string, string>
    previewLoading?: Record<string, boolean>
    previewErrors?: Record<string, boolean>
    viewer?: { category: ScreenshotCategory; screenshotId: string } | null
  }
}

function getOutcomeToneClass(value: string | null | undefined): string {
  const sign = getDecimalSign(value)
  if (sign === 'positive') return 'td-val--positive'
  if (sign === 'negative') return 'td-val--negative'
  if (sign === 'zero') return 'td-val--neutral'
  return 'td-val--muted'
}

const InfoIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
)

const StrategyIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 17v-5M9 17V7M14 17v-6M19 17V5" />
  </svg>
)

const EntryReasonIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <path d="M10 17l5-5-5-5M15 12H3" />
  </svg>
)

const ExitReasonIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5M21 12H9" />
  </svg>
)

const EmotionIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" />
    <path d="M9 10h.01M15 10h.01" />
  </svg>
)

const BulbIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.8 10.65c.64.54 1.1 1.32 1.24 2.16L9.5 16h5l.06-.19c.14-.84.6-1.62 1.24-2.16A6 6 0 0 0 12 3z" />
  </svg>
)

const NoteIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)

export const JournalTradeContent: React.FC<JournalTradeContentProps> = ({
  tradeId,
  timezone,
  prevTradeId,
  nextTradeId,
  onPrevTrade,
  onNextTrade,
  initialState,
}) => {
  const hasInitial = initialState !== undefined
  const normalizedTradeId = tradeId.trim().toLowerCase()

  const [detailStatus, setDetailStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>(
    initialState?.detailStatus ?? 'loading',
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialState?.trade ?? null)
  const [detailError, setDetailError] = useState<string | null>(initialState?.detailError ?? null)
  const [detailReloadNonce, setDetailReloadNonce] = useState(0)
  const detailSeqRef = useRef(0)

  const [screenshotsStatus, setScreenshotsStatus] = useState<'loading' | 'ready' | 'error'>(
    initialState?.screenshotsStatus ?? 'loading',
  )
  const [screenshots, setScreenshots] = useState<TradeScreenshotItem[]>(
    initialState?.screenshots ?? [],
  )
  const [screenshotsError, setScreenshotsError] = useState<string | null>(
    initialState?.screenshotsError ?? null,
  )
  const [screenshotsTradeId, setScreenshotsTradeId] = useState<string | null>(
    hasInitial ? normalizedTradeId : null,
  )
  const [screenshotsReloadNonce, setScreenshotsReloadNonce] = useState(0)
  const screenshotsSeqRef = useRef(0)

  const [previewState, setPreviewState] = useState<ScreenshotPreviewSnapshot>(() => ({
    urls: initialState?.previewUrls ?? {},
    loading: initialState?.previewLoading ?? {},
    errors: initialState?.previewErrors ?? {},
  }))
  const previewManagerRef = useRef<ScreenshotPreviewManager | null>(null)

  const [viewer, setViewer] = useState<{
    category: ScreenshotCategory
    screenshotId: string
  } | null>(initialState?.viewer ?? null)
  const viewerRef = useRef(viewer)
  const fullscreenHostRef = useRef<HTMLDivElement>(null)
  const fullscreenControllerRef = useRef<FullscreenViewerController | null>(null)

  useEffect(() => {
    viewerRef.current = viewer
  }, [viewer])

  // Load trade details when tradeId changes, aborting stale requests.
  useEffect(() => {
    if (hasInitial && detailReloadNonce === 0) {
      return
    }
    const controller = new AbortController()
    const seq = detailSeqRef.current + 1
    detailSeqRef.current = seq

    void tradesApi.getTradeById(tradeId, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || detailSeqRef.current !== seq) {
        return
      }
      if (!result.ok) {
        if (result.code === 'ABORTED') return
        if (result.code === 'NOT_FOUND') {
          setTrade(null)
          setDetailError('Trade was not found or you do not have permission to view it.')
          setDetailStatus('not-found')
          return
        }
        setTrade(null)
        setDetailError(result.message)
        setDetailStatus('error')
        return
      }
      setTrade(result.data)
      setDetailError(null)
      setDetailStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [tradeId, detailReloadNonce, hasInitial])

  // Load screenshot metadata once per trade, aborting stale requests.
  useEffect(() => {
    if (hasInitial && screenshotsReloadNonce === 0) {
      return
    }
    const controller = new AbortController()
    const seq = screenshotsSeqRef.current + 1
    screenshotsSeqRef.current = seq

    void screenshotsApi.listScreenshots(tradeId, {}, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted || screenshotsSeqRef.current !== seq) {
        return
      }
      if (!res.ok) {
        if (res.code === 'ABORTED') return
        setScreenshots([])
        setScreenshotsError(res.message)
        setScreenshotsTradeId(normalizedTradeId)
        setScreenshotsStatus('error')
        return
      }
      setScreenshots(res.data.screenshots)
      setScreenshotsError(null)
      setScreenshotsTradeId(normalizedTradeId)
      setScreenshotsStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [tradeId, normalizedTradeId, screenshotsReloadNonce, hasInitial])

  // Manage Blob URL lifecycle across rapid trade switches and unmount.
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

  // Attach native fullscreen change listener so browser-intercepted single ESC also closes viewer.
  useEffect(() => {
    if (!fullscreenControllerRef.current) {
      fullscreenControllerRef.current = createFullscreenViewerController({
        getDocument: () => (typeof document !== 'undefined' ? document : null),
        getTarget: () => fullscreenHostRef.current,
        onFullscreenChange: (isFullscreen) => {
          if (!isFullscreen && viewerRef.current !== null) {
            setViewer(null)
          }
        },
      })
    }
    const controller = fullscreenControllerRef.current
    controller.attach()

    return () => {
      controller.cleanupOnClose()
      controller.detach()
    }
  }, [])

  // Guard against flashing previous trade's details while a new tradeId is loading.
  const activeTrade =
    detailStatus === 'ready' &&
    trade &&
    (hasInitial || trade.id.trim().toLowerCase() === normalizedTradeId)
      ? trade
      : null

  const effectiveDetailStatus: 'loading' | 'ready' | 'not-found' | 'error' =
    detailStatus === 'ready' && !activeTrade ? 'loading' : detailStatus

  const activeScreenshots = useMemo(
    () => (screenshotsTradeId === normalizedTradeId ? screenshots : []),
    [screenshots, screenshotsTradeId, normalizedTradeId],
  )

  const effectiveScreenshotsStatus: 'loading' | 'ready' | 'error' =
    screenshotsTradeId !== normalizedTradeId ? 'loading' : screenshotsStatus

  const primaryEntryScreenshot = useMemo(
    () => selectPrimaryScreenshot(activeScreenshots, 'ENTRY'),
    [activeScreenshots],
  )
  const primaryExitScreenshot = useMemo(
    () => selectPrimaryScreenshot(activeScreenshots, 'EXIT'),
    [activeScreenshots],
  )

  const primaryIdsKey = useMemo(
    () =>
      [primaryEntryScreenshot?.id, primaryExitScreenshot?.id]
        .filter((id): id is string => Boolean(id))
        .join(','),
    [primaryEntryScreenshot?.id, primaryExitScreenshot?.id],
  )

  // Fetch authenticated Blob previews for ONLY the two selected preview screenshots.
  useEffect(() => {
    if (hasInitial && Object.keys(previewState.urls).length > 0 && detailReloadNonce === 0) {
      return
    }
    if (effectiveScreenshotsStatus !== 'ready' || !primaryIdsKey) {
      return
    }
    previewManagerRef.current?.ensureLoaded(tradeId, primaryIdsKey.split(','))
  }, [tradeId, effectiveScreenshotsStatus, primaryIdsKey, hasInitial, previewState.urls, detailReloadNonce])

  const viewerNavList = useMemo(() => {
    if (!viewer) return []
    return buildSectionNavigationList(activeScreenshots, viewer.category)
  }, [viewer, activeScreenshots])

  const viewerIndex = viewer
    ? viewerNavList.findIndex((shot) => shot.id === viewer.screenshotId)
    : -1

  const activeViewerScreenshot = viewerIndex >= 0 ? viewerNavList[viewerIndex] : null

  // Lazily load the active screenshot inside the fullscreen viewer when navigating timeframes.
  useEffect(() => {
    if (!activeViewerScreenshot) return
    const id = activeViewerScreenshot.id
    if (
      !previewState.urls[id] &&
      !previewState.loading[id] &&
      !previewState.errors[id]
    ) {
      previewManagerRef.current?.ensureLoaded(tradeId, [id])
    }
  }, [
    tradeId,
    activeViewerScreenshot,
    previewState.urls,
    previewState.loading,
    previewState.errors,
  ])

  const handleOpenViewer = useCallback((shot: TradeScreenshotItem) => {
    void fullscreenControllerRef.current?.requestFullscreen()
    setViewer({ category: shot.category, screenshotId: shot.id })
  }, [])

  const handleCloseViewer = useCallback(() => {
    setViewer(null)
    fullscreenControllerRef.current?.cleanupOnClose()
  }, [])

  const handleNavigateViewer = useCallback(
    (direction: 'prev' | 'next') => {
      setViewer((current) => {
        if (!current) return null
        const navList = buildSectionNavigationList(activeScreenshots, current.category)
        const nextId = resolveAdjacentScreenshotId(navList, current.screenshotId, direction)
        if (!nextId) return current
        return { category: current.category, screenshotId: nextId }
      })
    },
    [activeScreenshots],
  )

  const handleRetryDetail = () => {
    setDetailStatus('loading')
    setDetailError(null)
    setDetailReloadNonce((n) => n + 1)
  }

  const handleRetryScreenshots = () => {
    setScreenshotsStatus('loading')
    setScreenshotsError(null)
    setScreenshotsTradeId(null)
    setScreenshotsReloadNonce((n) => n + 1)
  }

  const handleRetryPreview = useCallback(
    (shot: TradeScreenshotItem) => {
      previewManagerRef.current?.retry(tradeId, shot.id)
    },
    [tradeId],
  )

  const handlePreviewImageError = useCallback((shot: TradeScreenshotItem) => {
    previewManagerRef.current?.markRenderError(shot.id)
  }, [])

  if (effectiveDetailStatus === 'loading') {
    return (
      <div className="journal-detail" role="status" aria-live="polite" aria-busy="true">
        <span className="dash-kpi-card__sr-only">Loading trade details</span>
        <div className="td-skeleton-block journal-skeleton--header" aria-hidden="true" />
        <div className="journal-summary-grid" aria-hidden="true">
          <div className="td-skeleton-block journal-skeleton--summary" />
          <div className="td-skeleton-block journal-skeleton--summary" />
          <div className="td-skeleton-block journal-skeleton--summary" />
          <div className="td-skeleton-block journal-skeleton--summary" />
        </div>
        <div className="td-skeleton-block journal-skeleton--panel" aria-hidden="true" />
        <div className="journal-shots-grid" aria-hidden="true">
          <div className="td-skeleton-block journal-skeleton--shot" />
          <div className="td-skeleton-block journal-skeleton--shot" />
        </div>
      </div>
    )
  }

  if (effectiveDetailStatus === 'not-found') {
    return (
      <div className="journal-panel journal-placeholder">
        <div className="journal-placeholder__body" role="alert">
          <span className="journal-placeholder__eyebrow">Unavailable</span>
          <h2 className="journal-placeholder__title">Trade not found</h2>
          <p className="journal-placeholder__text">
            {detailError ?? 'This trade does not exist or you do not have permission to view it.'}
          </p>
        </div>
      </div>
    )
  }

  if (effectiveDetailStatus === 'error' || !activeTrade) {
    return (
      <div className="journal-panel journal-placeholder">
        <div className="journal-placeholder__body" role="alert">
          <span className="journal-placeholder__eyebrow">Error</span>
          <h2 className="journal-placeholder__title">Unable to load trade details</h2>
          <p className="journal-placeholder__text">
            {detailError ?? 'Something went wrong while loading this trade.'}
          </p>
          <button type="button" className="dash-btn dash-btn--gold" onClick={handleRetryDetail}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  const isClosed = activeTrade.status === 'CLOSED'
  const outcomeResult = getTradeOutcomeResult(activeTrade.status, activeTrade.netPnl)
  const feesAndSwapRaw = isClosed ? sumFeesAndSwap(activeTrade.fees, activeTrade.swapFee) : null
  const feesAndSwapText = isClosed
    ? formatCurrencyBalance(feesAndSwapRaw, activeTrade.currency)
    : KPI_UNAVAILABLE
  const grossPnlText = formatCurrencyDecimal(activeTrade.grossPnl, activeTrade.currency)
  const netPnlText = formatCurrencyDecimal(activeTrade.netPnl, activeTrade.currency)
  const rMultipleText =
    isClosed && activeTrade.rMultiple !== null
      ? `${formatRatioDecimal(activeTrade.rMultiple, 2)}R`
      : KPI_UNAVAILABLE
  const durationText = formatTradeDuration(activeTrade.openedAt, activeTrade.closedAt, activeTrade.status)
  const swapIsCredit = getDecimalSign(activeTrade.swapFee) === 'negative'
  const trimmedNotes = activeTrade.notes?.trim() ?? ''

  const detailRows: Array<{ key: string; label: string; value: React.ReactNode }> = [
    { key: 'instrument', label: 'Instrument', value: <span className="td-val--strong">{activeTrade.instrument}</span> },
    {
      key: 'type',
      label: 'Type',
      value: (
        <span
          className={`dash-trade-badge trades-side-badge ${
            activeTrade.side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
          }`}
        >
          {activeTrade.side}
        </span>
      ),
    },
    { key: 'quantity', label: 'Quantity', value: formatRatioDecimal(activeTrade.quantity, 2) },
    {
      key: 'entryPrice',
      label: 'Entry Price',
      value: (
        <span className={activeTrade.entryPrice ? undefined : 'td-val--muted'}>
          {formatTradePrice(activeTrade.entryPrice)}
        </span>
      ),
    },
    {
      key: 'exitPrice',
      label: 'Exit Price',
      value: (
        <span className={activeTrade.exitPrice ? undefined : 'td-val--muted'}>
          {formatTradePrice(activeTrade.exitPrice)}
        </span>
      ),
    },
    { key: 'assetClass', label: 'Asset Class', value: activeTrade.assetClass },
    { key: 'status', label: 'Status', value: activeTrade.status },
    {
      key: 'account',
      label: 'Trading Account',
      value: (
        <span>
          {activeTrade.accountName} ({activeTrade.currency})
        </span>
      ),
    },
    {
      key: 'stopLoss',
      label: 'Stop Loss',
      value: (
        <span className={activeTrade.stopLoss ? undefined : 'td-val--muted'}>
          {formatTradePrice(activeTrade.stopLoss)}
        </span>
      ),
    },
    {
      key: 'takeProfit',
      label: 'Take Profit',
      value: (
        <span className={activeTrade.takeProfit ? undefined : 'td-val--muted'}>
          {formatTradePrice(activeTrade.takeProfit)}
        </span>
      ),
    },
    {
      key: 'fees',
      label: 'Fee',
      value: (
        <span className={activeTrade.fees != null ? undefined : 'td-val--muted'}>
          {formatCurrencyBalance(activeTrade.fees, activeTrade.currency)}
        </span>
      ),
    },
    {
      key: 'swapFee',
      label: 'Swap Fee',
      value: (
        <span className={activeTrade.swapFee != null ? undefined : 'td-val--muted'}>
          {formatCurrencyBalance(activeTrade.swapFee, activeTrade.currency)}
          {swapIsCredit && <span className="td-hint"> (credit)</span>}
        </span>
      ),
    },
    {
      key: 'openedAt',
      label: 'Opened At',
      value: (
        <span className={activeTrade.openedAt ? undefined : 'td-val--muted'}>
          {formatTradeDateTime(activeTrade.openedAt, timezone)}
        </span>
      ),
    },
    {
      key: 'closedAt',
      label: 'Closed At',
      value: (
        <span className={activeTrade.closedAt ? undefined : 'td-val--muted'}>
          {formatTradeDateTime(activeTrade.closedAt, timezone)}
        </span>
      ),
    },
    {
      key: 'duration',
      label: 'Duration',
      value: (
        <span className={durationText === KPI_UNAVAILABLE ? 'td-val--muted' : undefined}>
          {durationText}
        </span>
      ),
    },
  ]

  return (
    <div className="journal-detail" data-journal-trade-detail={activeTrade.id}>
      {/* A. Trade Header */}
      <JournalTradeHeader
        trade={activeTrade}
        timezone={timezone}
        prevTradeId={prevTradeId}
        nextTradeId={nextTradeId}
        onPrevTrade={onPrevTrade}
        onNextTrade={onNextTrade}
      />

      {/* B. Trade Summary (4 cards: P&L, Risk, R:R, Discipline) */}
      <JournalTradeSummary trade={activeTrade} />

      {/* C. Trade Details & Realized Outcome */}
      <section className="journal-panel journal-section" aria-labelledby="journal-info-heading">
        <header className="journal-section__header">
          <span className="journal-section__icon">{InfoIcon}</span>
          <h3 id="journal-info-heading" className="journal-section__title">
            Trade Details
          </h3>
        </header>

        <div className="journal-kv-grid">
          {detailRows.map((row) => (
            <div key={row.key} className="journal-kv-row" data-journal-field={row.key}>
              <span className="journal-kv-row__label">{row.label}</span>
              <span className="journal-kv-row__value">{row.value}</span>
            </div>
          ))}
        </div>

        <div className="journal-outcome-strip" data-journal-outcome="true">
          <div className="journal-outcome-item">
            <span className="journal-outcome-item__label">Result</span>
            {outcomeResult === 'WIN' && (
              <span className="td-result-pill td-result-pill--win">WIN</span>
            )}
            {outcomeResult === 'LOSS' && (
              <span className="td-result-pill td-result-pill--loss">LOSS</span>
            )}
            {outcomeResult === 'BREAK EVEN' && (
              <span className="td-result-pill td-result-pill--be">BREAK EVEN</span>
            )}
            {outcomeResult === null && (
              <span className="journal-outcome-item__value td-val--muted">{KPI_UNAVAILABLE}</span>
            )}
          </div>
          <div className="journal-outcome-item">
            <span className="journal-outcome-item__label">Gross P&amp;L</span>
            <span className={`journal-outcome-item__value ${getOutcomeToneClass(activeTrade.grossPnl)}`}>
              {grossPnlText}
            </span>
          </div>
          <div className="journal-outcome-item">
            <span className="journal-outcome-item__label">Fees &amp; Swap</span>
            <span
              className={`journal-outcome-item__value${
                feesAndSwapText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
              }`}
            >
              {feesAndSwapText}
            </span>
          </div>
          <div className="journal-outcome-item">
            <span className="journal-outcome-item__label">Net P&amp;L</span>
            <span className={`journal-outcome-item__value ${getOutcomeToneClass(activeTrade.netPnl)}`}>
              {netPnlText}
            </span>
          </div>
          <div className="journal-outcome-item">
            <span className="journal-outcome-item__label">R Multiple</span>
            <span
              className={`journal-outcome-item__value${
                rMultipleText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
              }`}
            >
              {rMultipleText}
            </span>
          </div>
        </div>
      </section>

      {/* D. Strategy & Setup */}
      <section className="journal-panel journal-section" aria-labelledby="journal-strategy-heading">
        <header className="journal-section__header">
          <span className="journal-section__icon">{StrategyIcon}</span>
          <h3 id="journal-strategy-heading" className="journal-section__title">
            Strategy &amp; Setup
          </h3>
        </header>

        <div className="journal-kv-grid journal-kv-grid--strategy">
          <div className="journal-kv-row" data-journal-field="strategyName">
            <span className="journal-kv-row__label">Strategy</span>
            <span
              className={`journal-kv-row__value${
                activeTrade.strategyName?.trim() ? '' : ' td-val--muted'
              }`}
            >
              {activeTrade.strategyName?.trim() || KPI_UNAVAILABLE}
            </span>
          </div>
          <div className="journal-kv-row" data-journal-field="timeframe">
            <span className="journal-kv-row__label">Timeframe</span>
            <span className="journal-kv-row__value td-val--muted">{KPI_UNAVAILABLE}</span>
          </div>
          <div className="journal-kv-row" data-journal-field="marketStructure">
            <span className="journal-kv-row__label">Market Structure</span>
            <span className="journal-kv-row__value td-val--muted">{KPI_UNAVAILABLE}</span>
          </div>
          <div className="journal-kv-row" data-journal-field="setupDescription">
            <span className="journal-kv-row__label">Setup Description</span>
            <span className="journal-kv-row__value td-val--muted">{KPI_UNAVAILABLE}</span>
          </div>
        </div>
      </section>

      {/* E. Entry Reason & Exit Reason (empty UI sections — no backend fields yet) */}
      <div className="journal-two-col-grid">
        <section
          className="journal-panel journal-section"
          aria-labelledby="journal-entry-reason-heading"
          data-journal-section="entry-reason"
        >
          <header className="journal-section__header">
            <span className="journal-section__icon">{EntryReasonIcon}</span>
            <h3 id="journal-entry-reason-heading" className="journal-section__title">
              Entry Reason
            </h3>
          </header>
          <div className="journal-empty-block" data-journal-empty="entry-reason" />
        </section>

        <section
          className="journal-panel journal-section"
          aria-labelledby="journal-exit-reason-heading"
          data-journal-section="exit-reason"
        >
          <header className="journal-section__header">
            <span className="journal-section__icon">{ExitReasonIcon}</span>
            <h3 id="journal-exit-reason-heading" className="journal-section__title">
              Exit Reason
            </h3>
          </header>
          <div className="journal-empty-block" data-journal-empty="exit-reason" />
        </section>
      </div>

      {/* F. Emotions & G. Mistakes / Learnings (empty UI sections — no backend fields yet) */}
      <div className="journal-two-col-grid">
        <section
          className="journal-panel journal-section"
          aria-labelledby="journal-emotions-heading"
          data-journal-section="emotions"
        >
          <header className="journal-section__header">
            <span className="journal-section__icon">{EmotionIcon}</span>
            <h3 id="journal-emotions-heading" className="journal-section__title">
              Emotions
            </h3>
          </header>
          <div className="journal-empty-block" data-journal-empty="emotions" />
        </section>

        <section
          className="journal-panel journal-section"
          aria-labelledby="journal-mistakes-heading"
          data-journal-section="mistakes"
        >
          <header className="journal-section__header">
            <span className="journal-section__icon">{BulbIcon}</span>
            <h3 id="journal-mistakes-heading" className="journal-section__title">
              Mistakes / Learnings
            </h3>
          </header>
          <div className="journal-empty-block" data-journal-empty="mistakes" />
        </section>
      </div>

      {/* H. Trade Journal Notes (existing TradeDetailResponse.notes) */}
      <section
        className="journal-panel journal-section"
        aria-labelledby="journal-notes-heading"
        data-journal-section="notes"
      >
        <header className="journal-section__header">
          <span className="journal-section__icon">{NoteIcon}</span>
          <h3 id="journal-notes-heading" className="journal-section__title">
            Trade Journal
          </h3>
        </header>

        {trimmedNotes ? (
          <p className="journal-notes__content" data-journal-notes="populated">
            {activeTrade.notes}
          </p>
        ) : (
          <p className="journal-notes__empty" data-journal-notes="empty">
            No journal notes recorded for this trade.
          </p>
        )}
      </section>

      {/* I. Read-only Entry & Exit Screenshot Previews */}
      <section className="journal-shots-grid" aria-label="Trade screenshots">
        <JournalScreenshotCard
          category="ENTRY"
          title="Entry Screenshot"
          screenshot={primaryEntryScreenshot}
          imageUrl={
            primaryEntryScreenshot ? (previewState.urls[primaryEntryScreenshot.id] ?? null) : null
          }
          isMetadataLoading={effectiveScreenshotsStatus === 'loading'}
          metadataError={effectiveScreenshotsStatus === 'error' ? screenshotsError : null}
          isPreviewLoading={
            primaryEntryScreenshot ? Boolean(previewState.loading[primaryEntryScreenshot.id]) : false
          }
          hasPreviewError={
            primaryEntryScreenshot ? Boolean(previewState.errors[primaryEntryScreenshot.id]) : false
          }
          onOpen={handleOpenViewer}
          onRetryMetadata={handleRetryScreenshots}
          onRetryPreview={handleRetryPreview}
          onImageError={handlePreviewImageError}
        />

        <JournalScreenshotCard
          category="EXIT"
          title="Exit Screenshot"
          screenshot={primaryExitScreenshot}
          imageUrl={
            primaryExitScreenshot ? (previewState.urls[primaryExitScreenshot.id] ?? null) : null
          }
          isMetadataLoading={effectiveScreenshotsStatus === 'loading'}
          metadataError={effectiveScreenshotsStatus === 'error' ? screenshotsError : null}
          isPreviewLoading={
            primaryExitScreenshot ? Boolean(previewState.loading[primaryExitScreenshot.id]) : false
          }
          hasPreviewError={
            primaryExitScreenshot ? Boolean(previewState.errors[primaryExitScreenshot.id]) : false
          }
          onOpen={handleOpenViewer}
          onRetryMetadata={handleRetryScreenshots}
          onRetryPreview={handleRetryPreview}
          onImageError={handlePreviewImageError}
        />
      </section>

      {/* Fullscreen Viewer Host (Single-press ESC closes viewer & exits native fullscreen) */}
      <div
        ref={fullscreenHostRef}
        className={`journal-viewer-host${activeViewerScreenshot ? ' journal-viewer-host--open' : ''}`}
      >
        {activeViewerScreenshot && (
          <JournalScreenshotViewer
            screenshot={activeViewerScreenshot}
            imageUrl={previewState.urls[activeViewerScreenshot.id] ?? null}
            isLoading={Boolean(previewState.loading[activeViewerScreenshot.id])}
            hasError={Boolean(previewState.errors[activeViewerScreenshot.id])}
            currentIndex={Math.max(0, viewerIndex)}
            totalCount={viewerNavList.length}
            onClose={handleCloseViewer}
            onPrev={() => handleNavigateViewer('prev')}
            onNext={() => handleNavigateViewer('next')}
            onRetry={() => handleRetryPreview(activeViewerScreenshot)}
            onImageError={() => handlePreviewImageError(activeViewerScreenshot)}
          />
        )}
      </div>
    </div>
  )
}
