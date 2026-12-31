import React, { useEffect, useId, useRef } from 'react'
import type { TradeScreenshotItem } from '../../types/screenshots.ts'
import { formatFileSize, formatResolution } from '../../utils/screenshotValidation.ts'

export interface ScreenshotLightboxModalProps {
  screenshot: TradeScreenshotItem
  imageUrl: string | null
  isLoading?: boolean
  hasError?: boolean
  currentIndex: number
  totalCount: number
  /** Suspends viewer keyboard shortcuts while a nested dialog (e.g. delete confirmation) is open. */
  suspendKeyboard?: boolean
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onDownload: (screenshot: TradeScreenshotItem) => void
  onDelete: (screenshot: TradeScreenshotItem) => void
  onRetry?: () => void
  onImageError?: () => void
}

const ChevronLeftIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24" aria-hidden="true">
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

const ChevronRightIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24" aria-hidden="true">
    <path d="M9 18l6-6-6-6" />
  </svg>
)

const DownloadIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M7 10l5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
)

const TrashIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
)

const CloseIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" width="18" height="18" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)

const RefreshIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </svg>
)

export const ScreenshotLightboxModal: React.FC<ScreenshotLightboxModalProps> = ({
  screenshot,
  imageUrl,
  isLoading = false,
  hasError = false,
  currentIndex,
  totalCount,
  suspendKeyboard = false,
  onClose,
  onPrev,
  onNext,
  onDownload,
  onDelete,
  onRetry,
  onImageError,
}) => {
  const titleId = useId()
  const viewerRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const isFirst = currentIndex <= 0
  const isLast = totalCount <= 1 || currentIndex >= totalCount - 1

  const handlersRef = useRef({
    onClose,
    onPrev,
    onNext,
    isFirst,
    isLast,
    suspendKeyboard,
  })

  useEffect(() => {
    handlersRef.current = {
      onClose,
      onPrev,
      onNext,
      isFirst,
      isLast,
      suspendKeyboard,
    }
  }, [onClose, onPrev, onNext, isFirst, isLast, suspendKeyboard])

  // Lock background page scroll while open and restore focus & scroll on close.
  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const frameId = window.requestAnimationFrame(() => {
      viewerRef.current?.focus({ preventScroll: true })
    })

    return () => {
      window.cancelAnimationFrame(frameId)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus({ preventScroll: true })
    }
  }, [])

  // Keyboard navigation active only while viewer is mounted and not suspended.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const current = handlersRef.current
      if (current.suspendKeyboard) {
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        current.onClose()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        if (!current.isFirst) {
          current.onPrev()
        }
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (!current.isLast) {
          current.onNext()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const categoryLabel = screenshot.category === 'ENTRY' ? 'Entry Analysis' : 'Exit Analysis'
  const positionText = totalCount > 0 ? `${currentIndex + 1} of ${totalCount}` : '0 of 0'
  const metaDetails = [
    formatFileSize(screenshot.fileSize),
    formatResolution(screenshot.width, screenshot.height),
  ]
    .filter(Boolean)
    .join(' · ')
  const showUnavailable = !imageUrl && (hasError || !isLoading)

  return (
    <div
      ref={viewerRef}
      className="td-ss-viewer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-ss-viewer="true"
      data-ss-viewer-category={screenshot.category}
      data-ss-viewer-timeframe={screenshot.timeframe}
    >
      {/* Top Toolbar */}
      <header className="td-ss-viewer__header">
        <div className="td-ss-viewer__meta">
          <span className="td-ss-pill td-ss-pill--gold" data-ss-viewer-tf={screenshot.timeframe}>
            {screenshot.timeframe}
          </span>
          <span className="td-ss-viewer__category">{categoryLabel}</span>
          <span className="td-ss-viewer__position" data-ss-viewer-position={positionText}>
            {positionText}
          </span>
          <h2 id={titleId} className="td-ss-viewer__filename" title={screenshot.originalFilename}>
            {screenshot.originalFilename}
          </h2>
          <span className="td-ss-viewer__details">{metaDetails}</span>
        </div>

        <div className="td-ss-viewer__actions">
          <button
            type="button"
            className="td-ss-btn td-ss-btn--ghost"
            onClick={() => onDownload(screenshot)}
            aria-label={`Download ${screenshot.originalFilename}`}
          >
            {DownloadIcon}
            <span className="td-ss-viewer__btn-label">Download</span>
          </button>
          <button
            type="button"
            className="td-ss-btn td-ss-btn--danger"
            onClick={() => onDelete(screenshot)}
            aria-label={`Delete ${screenshot.originalFilename}`}
          >
            {TrashIcon}
            <span className="td-ss-viewer__btn-label">Delete</span>
          </button>
          <button
            type="button"
            className="td-ss-viewer__close"
            onClick={onClose}
            aria-label="Close full-screen viewer"
            title="Close (Esc)"
          >
            {CloseIcon}
          </button>
        </div>
      </header>

      {/* Main Full-Viewport Chart Stage */}
      <div className="td-ss-viewer__body">
        <button
          type="button"
          className="td-ss-viewer__nav-btn td-ss-viewer__nav-btn--prev"
          aria-label="Previous screenshot"
          disabled={isFirst}
          aria-disabled={isFirst}
          title={isFirst ? 'First screenshot' : 'Previous screenshot (ArrowLeft)'}
          onClick={() => {
            if (!isFirst) onPrev()
          }}
        >
          {ChevronLeftIcon}
        </button>

        <div className="td-ss-viewer__stage">
          {imageUrl ? (
            <img
              key={screenshot.id}
              src={imageUrl}
              alt={screenshot.originalFilename}
              className="td-ss-viewer__img"
              onError={onImageError}
            />
          ) : showUnavailable ? (
            <div className="td-ss-lightbox__error" role="alert">
              <span>Preview unavailable</span>
              {onRetry && (
                <button
                  type="button"
                  className="td-ss-btn td-ss-btn--ghost"
                  onClick={onRetry}
                >
                  {RefreshIcon}
                  <span>Retry</span>
                </button>
              )}
            </div>
          ) : (
            <div className="td-ss-lightbox__loading" role="status">
              Loading screenshot preview...
            </div>
          )}
        </div>

        <button
          type="button"
          className="td-ss-viewer__nav-btn td-ss-viewer__nav-btn--next"
          aria-label="Next screenshot"
          disabled={isLast}
          aria-disabled={isLast}
          title={isLast ? 'Last screenshot' : 'Next screenshot (ArrowRight)'}
          onClick={() => {
            if (!isLast) onNext()
          }}
        >
          {ChevronRightIcon}
        </button>
      </div>

      {/* Subtle Keyboard Hint Footer */}
      <footer className="td-ss-viewer__footer" aria-hidden="true">
        <span><kbd>←</kbd> Previous</span>
        <span><kbd>→</kbd> Next</span>
        <span><kbd>Esc</kbd> Close</span>
      </footer>
    </div>
  )
}
