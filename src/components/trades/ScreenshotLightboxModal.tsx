import React, { useEffect, useRef } from 'react'
import type { TradeScreenshotItem } from '../../types/screenshots.ts'

export interface ScreenshotLightboxModalProps {
  screenshot: TradeScreenshotItem
  imageUrl: string | null
  isLoading?: boolean
  hasError?: boolean
  currentIndex: number
  totalCount: number
  /** Suspends viewer keyboard shortcuts while a nested dialog is open. */
  suspendKeyboard?: boolean
  /** Optional Escape handler (e.g. Option A native fullscreen exit-before-close). */
  onEscape?: () => void
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  /** Retained for caller compatibility; not rendered in pure full-screen mode. */
  onDownload?: (screenshot: TradeScreenshotItem) => void
  /** Retained for caller compatibility; not rendered in pure full-screen mode. */
  onDelete?: (screenshot: TradeScreenshotItem) => void
  onRetry?: () => void
  onImageError?: () => void
}

export const ScreenshotLightboxModal: React.FC<ScreenshotLightboxModalProps> = ({
  screenshot,
  imageUrl,
  isLoading = false,
  hasError = false,
  currentIndex,
  totalCount,
  suspendKeyboard = false,
  onEscape,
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

  const handlersRef = useRef({
    onEscape,
    onClose,
    onPrev,
    onNext,
    isFirst,
    isLast,
    suspendKeyboard,
  })

  useEffect(() => {
    handlersRef.current = {
      onEscape,
      onClose,
      onPrev,
      onNext,
      isFirst,
      isLast,
      suspendKeyboard,
    }
  }, [onEscape, onClose, onPrev, onNext, isFirst, isLast, suspendKeyboard])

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
        if (current.onEscape) {
          current.onEscape()
        } else {
          current.onClose()
        }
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
      className="td-ss-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={screenshot.originalFilename}
      tabIndex={-1}
      data-ss-viewer="true"
      data-ss-viewer-category={screenshot.category}
      data-ss-viewer-timeframe={screenshot.timeframe}
    >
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
  )
}
