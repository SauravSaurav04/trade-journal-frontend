import React from 'react'
import type { ScreenshotCategory, TradeScreenshotItem } from '../../types/screenshots.ts'

export interface JournalScreenshotCardProps {
  category: ScreenshotCategory
  title: string
  screenshot: TradeScreenshotItem | null
  imageUrl: string | null
  isMetadataLoading: boolean
  metadataError: string | null
  isPreviewLoading: boolean
  hasPreviewError: boolean
  onOpen: (screenshot: TradeScreenshotItem) => void
  onRetryMetadata?: () => void
  onRetryPreview?: (screenshot: TradeScreenshotItem) => void
  onImageError?: (screenshot: TradeScreenshotItem) => void
}

const ImageIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 15l-5-5L5 20" />
  </svg>
)

const ExpandIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true">
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </svg>
)

export const JournalScreenshotCard: React.FC<JournalScreenshotCardProps> = ({
  category,
  title,
  screenshot,
  imageUrl,
  isMetadataLoading,
  metadataError,
  isPreviewLoading,
  hasPreviewError,
  onOpen,
  onRetryMetadata,
  onRetryPreview,
  onImageError,
}) => {
  const showUnavailable =
    screenshot !== null && !imageUrl && (hasPreviewError || !isPreviewLoading)

  return (
    <article
      className="journal-panel journal-shot-card"
      data-journal-screenshot-card={category}
      data-journal-screenshot-timeframe={screenshot?.timeframe ?? ''}
    >
      <header className="journal-shot-card__header">
        <div className="journal-shot-card__title-wrap">
          <span className="journal-section__icon">{ImageIcon}</span>
          <h3 className="journal-section__title">{title}</h3>
        </div>
        {screenshot && (
          <span className="journal-shot-card__tf" data-journal-shot-tf={screenshot.timeframe}>
            {screenshot.timeframe}
          </span>
        )}
      </header>

      <div className="journal-shot-card__body">
        {isMetadataLoading ? (
          <div className="journal-shot-card__state" role="status" aria-live="polite">
            <div className="trades-table__skeleton-bar journal-shot-card__skeleton" aria-hidden="true" />
            <span className="dash-kpi-card__sr-only">Loading {title}</span>
          </div>
        ) : metadataError ? (
          <div className="journal-shot-card__state journal-shot-card__state--error" role="alert">
            {ImageIcon}
            <span className="journal-shot-card__state-text">Unable to load screenshot</span>
            {onRetryMetadata && (
              <button type="button" className="td-ss-retry-btn" onClick={onRetryMetadata}>
                Retry
              </button>
            )}
          </div>
        ) : !screenshot ? (
          <div className="journal-shot-card__state" data-journal-shot-empty={category}>
            {ImageIcon}
            <span className="journal-shot-card__state-text">
              No {category === 'ENTRY' ? 'entry' : 'exit'} screenshot
            </span>
          </div>
        ) : imageUrl ? (
          <button
            type="button"
            className="journal-shot-card__preview-btn"
            aria-label={`Open ${title} (${screenshot.timeframe}) in fullscreen viewer`}
            onClick={() => onOpen(screenshot)}
          >
            <img
              src={imageUrl}
              alt={`${title} - ${screenshot.timeframe}`}
              className="journal-shot-card__img"
              onError={() => onImageError?.(screenshot)}
            />
            <span className="journal-shot-card__expand-badge" aria-hidden="true">
              {ExpandIcon}
            </span>
          </button>
        ) : showUnavailable ? (
          <div className="journal-shot-card__state journal-shot-card__state--error" role="alert">
            {ImageIcon}
            <span className="journal-shot-card__state-text">Preview unavailable</span>
            {onRetryPreview && (
              <button
                type="button"
                className="td-ss-retry-btn"
                onClick={() => onRetryPreview(screenshot)}
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          <div className="journal-shot-card__state" role="status" aria-live="polite">
            {ImageIcon}
            <span className="journal-shot-card__state-text">Loading preview...</span>
          </div>
        )}
      </div>
    </article>
  )
}
