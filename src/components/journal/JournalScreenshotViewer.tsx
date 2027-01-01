import React, { useEffect, useRef } from 'react'
import type { TradeScreenshotItem } from '../../types/screenshots.ts'

export interface JournalScreenshotViewerProps {
  screenshot: TradeScreenshotItem
  imageUrl: string | null
  isLoading?: boolean
  hasError?: boolean
  currentIndex: number
  totalCount: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onRetry?: () => void
  onImageError?: () => void
}

const PrevIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true">
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

const NextIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true">
    <path d="M9 18l6-6-6-6" />
  </svg>
)

const CloseIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" width="20" height="20" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)

/**
 * Read-only fullscreen screenshot viewer for the Journal page.
 *
 * - Navigates strictly within a single category (ENTRY or EXIT) in ascending
 *   timeframe order (1m -> 3m -> 5m -> 15m -> 30m -> 1H -> 4H -> 1D), skipping
 *   empty timeframes with no wraparound.
 * - Single-press ESC immediately closes the viewer (caller also exits native
 *   fullscreen when active and closes on fullscreenchange so one ESC always closes).
 * - Contains no upload, edit, delete, or download-all controls.
 */
export const JournalScreenshotViewer: React.FC<JournalScreenshotViewerProps> = ({
  screenshot,
  imageUrl,
  isLoading = false,
  hasError = false,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
  onRetry,
  onImageError,
}) => {
  const viewerRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const isFirst = currentIndex <= 0
  const isLast = totalCount <= 1 || currentIndex >= totalCount - 1
  const categoryLabel = screenshot.category === 'ENTRY' ? 'Entry Screenshot' : 'Exit Screenshot'

  const handlersRef = useRef({ onClose, onPrev, onNext, isFirst, isLast })
  useEffect(() => {
    handlersRef.current = { onClose, onPrev, onNext, isFirst, isLast }
  }, [onClose, onPrev, onNext, isFirst, isLast])

  // Lock background scroll while open and restore focus & scroll on close.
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

  // Keyboard shortcuts: single ESC closes immediately; ArrowLeft/ArrowRight navigate without wrap.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const current = handlersRef.current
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

  const showUnavailable = !imageUrl && (hasError || !isLoading)

  return (
    <div
      ref={viewerRef}
      className="journal-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`${categoryLabel} ${screenshot.timeframe}`}
      tabIndex={-1}
      data-journal-viewer="true"
      data-journal-viewer-category={screenshot.category}
      data-journal-viewer-timeframe={screenshot.timeframe}
    >
      <div className="journal-viewer__topbar">
        <div className="journal-viewer__info">
          <span className="journal-viewer__category">{categoryLabel}</span>
          <span className="journal-viewer__tf" data-journal-viewer-tf-label={screenshot.timeframe}>
            {screenshot.timeframe}
          </span>
          <span className="journal-viewer__counter" aria-live="polite">
            {currentIndex + 1} / {totalCount}
          </span>
        </div>

        <button
          type="button"
          className="journal-viewer__close"
          aria-label="Close screenshot viewer"
          title="Close (Esc)"
          onClick={onClose}
        >
          {CloseIcon}
        </button>
      </div>

      <div className="journal-viewer__stage">
        <button
          type="button"
          className="journal-viewer__nav journal-viewer__nav--prev"
          disabled={isFirst}
          aria-label="Previous screenshot"
          title={isFirst ? 'First screenshot' : 'Previous screenshot (Arrow Left)'}
          onClick={onPrev}
        >
          {PrevIcon}
        </button>

        <div className="journal-viewer__media">
          {imageUrl ? (
            <img
              key={screenshot.id}
              src={imageUrl}
              alt={`${categoryLabel} - ${screenshot.timeframe}`}
              className="journal-viewer__img"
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
                  Retry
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
          className="journal-viewer__nav journal-viewer__nav--next"
          disabled={isLast}
          aria-label="Next screenshot"
          title={isLast ? 'Last screenshot' : 'Next screenshot (Arrow Right)'}
          onClick={onNext}
        >
          {NextIcon}
        </button>
      </div>
    </div>
  )
}
