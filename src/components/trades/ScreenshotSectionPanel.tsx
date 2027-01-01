import React, { useRef } from 'react'
import {
  SCREENSHOT_TIMEFRAMES,
  type ScreenshotCategory,
  type ScreenshotTimeframe,
  type ScreenshotUploadProgress,
  type TradeScreenshotItem,
} from '../../types/screenshots.ts'
import { formatFileSize, formatResolution } from '../../utils/screenshotValidation.ts'

export interface ScreenshotSectionPanelProps {
  category: ScreenshotCategory
  title: string
  subtitle: string
  selectedTimeframe: ScreenshotTimeframe
  isActivePasteTarget: boolean
  countsByTimeframe: Record<ScreenshotTimeframe, number>
  totalCount: number
  screenshots: TradeScreenshotItem[]
  previewUrls: Record<string, string>
  previewLoading?: Record<string, boolean>
  previewErrors: Record<string, boolean>
  uploadProgress: ScreenshotUploadProgress | null
  errorMessage: string | null
  noticeMessage: string | null
  isDownloading: boolean
  readOnly?: boolean
  onActivateSection: () => void
  onSelectTimeframe: (timeframe: ScreenshotTimeframe) => void
  onSelectFiles: (files: File[]) => void
  onOpenScreenshot: (screenshot: TradeScreenshotItem) => void
  onRequestDelete: (screenshot: TradeScreenshotItem) => void
  onRetryPreview?: (screenshot: TradeScreenshotItem) => void
  onPreviewImageError?: (screenshot: TradeScreenshotItem) => void
  onDownloadAll: () => void
  onDismissError: () => void
  onDismissNotice: () => void
}

const EntryIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <path d="M10 17l5-5-5-5" />
    <path d="M15 12H3" />
  </svg>
)

const ExitIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
)

const UploadPlusIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
)

const DownloadIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M7 10l5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
)

const EyeIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const TrashIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
  </svg>
)

const ImagePlaceholderIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="28" height="28" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 15l-5-5L5 20" />
  </svg>
)

export const ScreenshotSectionPanel: React.FC<ScreenshotSectionPanelProps> = ({
  category,
  title,
  subtitle,
  selectedTimeframe,
  isActivePasteTarget,
  countsByTimeframe,
  totalCount,
  screenshots,
  previewUrls,
  previewLoading = {},
  previewErrors,
  uploadProgress,
  errorMessage,
  noticeMessage,
  isDownloading,
  readOnly = false,
  onActivateSection,
  onSelectTimeframe,
  onSelectFiles,
  onOpenScreenshot,
  onRequestDelete,
  onRetryPreview,
  onPreviewImageError,
  onDownloadAll,
  onDismissError,
  onDismissNotice,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const headingId = `td-ss-${category.toLowerCase()}-heading`
  const isUploading = uploadProgress !== null

  const handleOpenFilePicker = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onActivateSection()
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files
    if (!fileList || fileList.length === 0) return
    onSelectFiles(Array.from(fileList))
    event.target.value = ''
  }

  return (
    <section
      className={`td-panel td-ss-panel${isActivePasteTarget ? ' td-ss-panel--active' : ''}`}
      aria-labelledby={headingId}
      data-ss-section={category}
      data-ss-active-paste={isActivePasteTarget ? 'true' : 'false'}
      onClick={onActivateSection}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="td-ss-hidden-input"
        aria-label={`Upload ${title} screenshots`}
        onChange={handleFileInputChange}
      />

      {/* Section Header */}
      <header className="td-ss-header">
        <div className="td-ss-header__left">
          <span className="td-panel__icon">
            {category === 'ENTRY' ? EntryIcon : ExitIcon}
          </span>
          <div className="td-ss-header__titles">
            <div className="td-ss-header__title-row">
              <h2 id={headingId} className="td-panel__title">
                {title}
              </h2>
              <span
                className="td-ss-total-badge"
                data-ss-total-count={totalCount}
              >
                {totalCount} {totalCount === 1 ? 'file' : 'files'}
              </span>
              {!readOnly && isActivePasteTarget && (
                <span className="td-ss-paste-badge" title="Press Ctrl + V to paste a chart screenshot into this section">
                  Paste target · Ctrl+V
                </span>
              )}
            </div>
            <p className="td-ss-header__subtitle">{subtitle}</p>
          </div>
        </div>

        <div className="td-ss-header__actions">
          <button
            type="button"
            className="td-ss-btn td-ss-btn--ghost"
            disabled={totalCount === 0 || isDownloading}
            onClick={(event) => {
              event.stopPropagation()
              onActivateSection()
              onDownloadAll()
            }}
            title={
              totalCount === 0
                ? `No ${title} screenshots to download`
                : `Download all ${totalCount} ${title} screenshots as ZIP`
            }
          >
            {DownloadIcon}
            <span>{isDownloading ? 'Preparing...' : 'Download All'}</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              className="td-ss-btn td-ss-btn--gold"
              disabled={isUploading}
              onClick={handleOpenFilePicker}
            >
              {UploadPlusIcon}
              <span>Add Screenshots</span>
            </button>
          )}
        </div>
      </header>

      {/* Eight Timeframe Selectors */}
      <div
        className="td-ss-timeframes"
        role="tablist"
        aria-label={`${title} timeframes`}
      >
        {SCREENSHOT_TIMEFRAMES.map((tf) => {
          const count = countsByTimeframe[tf] ?? 0
          const isSelected = tf === selectedTimeframe
          return (
            <button
              key={tf}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-ss-timeframe={tf}
              className={`td-ss-tf-btn${isSelected ? ' td-ss-tf-btn--active' : ''}${count > 0 ? ' td-ss-tf-btn--has-items' : ''}`}
              onClick={(event) => {
                event.stopPropagation()
                onActivateSection()
                onSelectTimeframe(tf)
              }}
            >
              <span>{tf}</span>
              <span className="td-ss-tf-count" aria-label={`${count} screenshots`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Upload Progress */}
      {uploadProgress && (
        <div className="td-ss-progress" role="status" aria-live="polite">
          <div className="td-ss-progress__row">
            <span className="td-ss-progress__text">
              Uploading {uploadProgress.fileCount}{' '}
              {uploadProgress.fileCount === 1 ? 'screenshot' : 'screenshots'} to{' '}
              <strong>{uploadProgress.timeframe}</strong>...
            </span>
            <span className="td-ss-progress__pct">{uploadProgress.percent}%</span>
          </div>
          <div className="td-ss-progress__track" aria-hidden="true">
            <div
              className="td-ss-progress__fill"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Error / Notice Banners */}
      {errorMessage && (
        <div className="td-ss-banner td-ss-banner--error" role="alert">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="td-ss-banner__dismiss"
            aria-label="Dismiss error"
            onClick={(event) => {
              event.stopPropagation()
              onDismissError()
            }}
          >
            ×
          </button>
        </div>
      )}

      {noticeMessage && (
        <div className="td-ss-banner td-ss-banner--success" role="status" aria-live="polite">
          <span>{noticeMessage}</span>
          <button
            type="button"
            className="td-ss-banner__dismiss"
            aria-label="Dismiss notice"
            onClick={(event) => {
              event.stopPropagation()
              onDismissNotice()
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* Gallery Grid or Empty State */}
      {screenshots.length === 0 ? (
        <div
          className="td-ss-empty"
          data-ss-empty={selectedTimeframe}
        >
          <span className="td-ss-empty__icon">{ImagePlaceholderIcon}</span>
          <p className="td-ss-empty__title">
            No {selectedTimeframe} screenshots yet
          </p>
          <p className="td-ss-empty__hint">
            {readOnly ? (
              <>
                No {selectedTimeframe} screenshots were recorded for this archived account.
              </>
            ) : (
              <>
                Capture a chart with <kbd>Win + Shift + S</kbd> and press <kbd>Ctrl + V</kbd> to
                paste directly into <strong>{title} ({selectedTimeframe})</strong>, or click{' '}
                <strong>Add Screenshots</strong> (PNG, JPG, JPEG · max 10 MB).
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="td-ss-gallery" data-ss-gallery={selectedTimeframe}>
          {screenshots.map((shot) => {
            const url = previewUrls[shot.id]
            const isLoadingPreview = Boolean(previewLoading[shot.id])
            const hasPreviewError = Boolean(previewErrors[shot.id])
            const showUnavailable = !url && (hasPreviewError || !isLoadingPreview)
            return (
              <article
                key={shot.id}
                className="td-ss-card"
                data-ss-card={shot.id}
              >
                {url ? (
                  <button
                    type="button"
                    className="td-ss-card__preview"
                    aria-label={`View ${shot.originalFilename}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      onActivateSection()
                      onOpenScreenshot(shot)
                    }}
                  >
                    <img
                      src={url}
                      alt={shot.originalFilename}
                      className="td-ss-card__img"
                      onError={() => onPreviewImageError?.(shot)}
                    />
                  </button>
                ) : showUnavailable ? (
                  <div className="td-ss-card__preview td-ss-card__preview--static">
                    <div className="td-ss-card__placeholder td-ss-card__placeholder--error">
                      {ImagePlaceholderIcon}
                      <span>Preview unavailable</span>
                      {onRetryPreview && (
                        <button
                          type="button"
                          className="td-ss-retry-btn"
                          aria-label={`Retry preview for ${shot.originalFilename}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            onActivateSection()
                            onRetryPreview(shot)
                          }}
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="td-ss-card__preview"
                    aria-label={`View ${shot.originalFilename}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      onActivateSection()
                      onOpenScreenshot(shot)
                    }}
                  >
                    <div className="td-ss-card__placeholder">
                      {ImagePlaceholderIcon}
                      <span>Loading preview...</span>
                    </div>
                  </button>
                )}

                <div className="td-ss-card__meta">
                  <div className="td-ss-card__info">
                    <span
                      className="td-ss-card__filename"
                      title={shot.originalFilename}
                    >
                      {shot.originalFilename}
                    </span>
                    <span className="td-ss-card__details">
                      {formatFileSize(shot.fileSize)} · {formatResolution(shot.width, shot.height)}
                    </span>
                  </div>

                  <div className="td-ss-card__actions">
                    <button
                      type="button"
                      className="td-ss-icon-btn"
                      title="Open screenshot"
                      aria-label={`Open ${shot.originalFilename}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        onActivateSection()
                        onOpenScreenshot(shot)
                      }}
                    >
                      {EyeIcon}
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        className="td-ss-icon-btn td-ss-icon-btn--danger"
                        title="Delete screenshot"
                        aria-label={`Delete ${shot.originalFilename}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          onActivateSection()
                          onRequestDelete(shot)
                        }}
                      >
                        {TrashIcon}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
