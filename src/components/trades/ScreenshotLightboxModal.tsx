import React, { useEffect } from 'react'
import type { TradeScreenshotItem } from '../../types/screenshots.ts'
import { formatFileSize, formatResolution } from '../../utils/screenshotValidation.ts'
import { TradeModalShell } from './TradeModalShell.tsx'

export interface ScreenshotLightboxModalProps {
  screenshot: TradeScreenshotItem
  imageUrl: string | null
  isLoading?: boolean
  hasError?: boolean
  currentIndex: number
  totalCount: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onDownload: (screenshot: TradeScreenshotItem) => void
  onDelete: (screenshot: TradeScreenshotItem) => void
  onRetry?: () => void
  onImageError?: () => void
}

const ChevronLeftIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

const ChevronRightIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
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
  onClose,
  onPrev,
  onNext,
  onDownload,
  onDelete,
  onRetry,
  onImageError,
}) => {
  const canNavigate = totalCount > 1

  useEffect(() => {
    if (!canNavigate) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onPrev()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canNavigate, onPrev, onNext])

  const categoryLabel = screenshot.category === 'ENTRY' ? 'Entry Analysis' : 'Exit Analysis'
  const metaSubtitle = [
    categoryLabel,
    screenshot.timeframe,
    formatFileSize(screenshot.fileSize),
    formatResolution(screenshot.width, screenshot.height),
    totalCount > 1 ? `${currentIndex + 1} / ${totalCount}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const showUnavailable = !imageUrl && (hasError || !isLoading)

  return (
    <TradeModalShell
      title={screenshot.originalFilename}
      subtitle={metaSubtitle}
      size="lg"
      headerBadges={
        <span className="td-ss-pill td-ss-pill--gold">{screenshot.timeframe}</span>
      }
      onClose={onClose}
      footer={
        <div className="td-ss-lightbox__footer">
          <div className="td-ss-lightbox__nav">
            {canNavigate && (
              <>
                <button
                  type="button"
                  className="td-ss-btn td-ss-btn--ghost"
                  aria-label="Previous screenshot"
                  onClick={onPrev}
                >
                  {ChevronLeftIcon}
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  className="td-ss-btn td-ss-btn--ghost"
                  aria-label="Next screenshot"
                  onClick={onNext}
                >
                  <span>Next</span>
                  {ChevronRightIcon}
                </button>
              </>
            )}
          </div>
          <div className="td-ss-lightbox__actions">
            <button
              type="button"
              className="td-ss-btn td-ss-btn--ghost"
              onClick={() => onDownload(screenshot)}
            >
              {DownloadIcon}
              <span>Download</span>
            </button>
            <button
              type="button"
              className="td-ss-btn td-ss-btn--danger"
              onClick={() => onDelete(screenshot)}
            >
              {TrashIcon}
              <span>Delete</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="td-ss-lightbox__stage">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={screenshot.originalFilename}
            className="td-ss-lightbox__img"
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
    </TradeModalShell>
  )
}
