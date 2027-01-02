import React, { useEffect, useRef, useState } from 'react'
import {
  SCREENSHOT_TIMEFRAMES,
  type ScreenshotCategory,
  type ScreenshotTimeframe,
} from '../../types/screenshots.ts'
import {
  countByCategoryAndTimeframe,
  type PendingScreenshotItem,
} from '../../utils/pendingScreenshots.ts'
import {
  extractClipboardImages,
  formatFileSize,
  validateScreenshotBatch,
} from '../../utils/screenshotValidation.ts'

export interface PendingScreenshotsSectionProps {
  items: ReadonlyArray<PendingScreenshotItem>
  disabled?: boolean
  onAddFiles: (category: ScreenshotCategory, timeframe: ScreenshotTimeframe, files: File[]) => void
  onRemoveItem: (localId: string) => void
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

const EntryIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <path d="M10 17l5-5-5-5" />
    <path d="M15 12H3" />
  </svg>
)

const ExitIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
)

const UploadIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true">
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
)

const CloseIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)

function statusLabel(status: PendingScreenshotItem['status']): string {
  switch (status) {
    case 'uploading':
      return 'Uploading…'
    case 'uploaded':
      return 'Uploaded'
    case 'failed':
      return 'Failed'
    default:
      return 'Ready'
  }
}

export const PendingScreenshotsSection: React.FC<PendingScreenshotsSectionProps> = ({
  items,
  disabled = false,
  onAddFiles,
  onRemoveItem,
}) => {
  const [activeCategory, setActiveCategory] = useState<ScreenshotCategory>('ENTRY')
  const [entryTimeframe, setEntryTimeframe] = useState<ScreenshotTimeframe>('15m')
  const [exitTimeframe, setExitTimeframe] = useState<ScreenshotTimeframe>('15m')
  const [sectionErrors, setSectionErrors] = useState<Record<ScreenshotCategory, string | null>>({
    ENTRY: null,
    EXIT: null,
  })
  const [sectionNotices, setSectionNotices] = useState<Record<ScreenshotCategory, string | null>>({
    ENTRY: null,
    EXIT: null,
  })

  const entryInputRef = useRef<HTMLInputElement>(null)
  const exitInputRef = useRef<HTMLInputElement>(null)

  const stageValidatedFiles = (
    category: ScreenshotCategory,
    timeframe: ScreenshotTimeframe,
    rawFiles: File[],
  ) => {
    const { validFiles, errors } = validateScreenshotBatch(rawFiles)
    if (errors.length > 0) {
      setSectionErrors((prev) => ({ ...prev, [category]: errors.join(' ') }))
    } else {
      setSectionErrors((prev) => ({ ...prev, [category]: null }))
    }
    if (validFiles.length > 0) {
      onAddFiles(category, timeframe, validFiles)
      setSectionNotices((prev) => ({
        ...prev,
        [category]: `Staged ${validFiles.length} ${validFiles.length === 1 ? 'screenshot' : 'screenshots'} for ${timeframe}.`,
      }))
    }
  }

  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      return
    }

    const handlePaste = (event: ClipboardEvent) => {
      if (isEditableElement(event.target)) {
        return
      }
      const targetTimeframe = activeCategory === 'ENTRY' ? entryTimeframe : exitTimeframe
      const extracted = extractClipboardImages(event.clipboardData, activeCategory, targetTimeframe)
      if (!extracted.hasAnyContent || (extracted.files.length === 0 && extracted.rejectedCount === 0)) {
        return
      }
      event.preventDefault()

      if (extracted.files.length > 0) {
        const { validFiles, errors } = validateScreenshotBatch(extracted.files)
        if (errors.length > 0 || extracted.rejectedCount > 0) {
          const msg = errors.length > 0
            ? errors.join(' ')
            : 'Only PNG, JPG, and JPEG images can be pasted.'
          setSectionErrors((prev) => ({ ...prev, [activeCategory]: msg }))
        } else {
          setSectionErrors((prev) => ({ ...prev, [activeCategory]: null }))
        }
        if (validFiles.length > 0) {
          onAddFiles(activeCategory, targetTimeframe, validFiles)
          setSectionNotices((prev) => ({
            ...prev,
            [activeCategory]: `Pasted ${validFiles.length} ${validFiles.length === 1 ? 'screenshot' : 'screenshots'} into ${targetTimeframe}.`,
          }))
        }
      } else if (extracted.rejectedCount > 0) {
        setSectionErrors((prev) => ({
          ...prev,
          [activeCategory]: 'Unsupported clipboard content. Only PNG, JPG, and JPEG images are allowed.',
        }))
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [activeCategory, disabled, entryTimeframe, exitTimeframe, onAddFiles])

  const renderPanel = (
    category: ScreenshotCategory,
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    selectedTimeframe: ScreenshotTimeframe,
    onSelectTimeframe: (tf: ScreenshotTimeframe) => void,
    inputRef: React.RefObject<HTMLInputElement | null>,
  ) => {
    const isActive = activeCategory === category
    const counts = countByCategoryAndTimeframe(items, category)
    const total = items.filter((item) => item.category === category).length
    const visibleItems = items.filter(
      (item) => item.category === category && item.timeframe === selectedTimeframe,
    )
    const error = sectionErrors[category]
    const notice = sectionNotices[category]

    return (
      <div
        className={`at-ss-card${isActive ? ' at-ss-card--active' : ''}`}
        onClick={() => setActiveCategory(category)}
      >
        <div className="at-ss-card__header">
          <div className="at-ss-card__heading">
            <span className="at-ss-card__icon">{icon}</span>
            <div>
              <h3 className="at-ss-card__title">
                {title} <span className="at-ss-card__count">({total})</span>
              </h3>
              <p className="at-ss-card__subtitle">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            className="dash-btn dash-btn--ghost at-ss-upload-btn"
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation()
              setActiveCategory(category)
              if (inputRef.current) {
                inputRef.current.value = ''
                inputRef.current.click()
              }
            }}
          >
            {UploadIcon}
            <span>Add {selectedTimeframe}</span>
          </button>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            multiple
            className="at-ss-file-input"
            aria-label={`Upload ${title}`}
            disabled={disabled}
            onChange={(event) => {
              const fileList = event.target.files
              if (!fileList || fileList.length === 0) return
              stageValidatedFiles(category, selectedTimeframe, Array.from(fileList))
              event.target.value = ''
            }}
          />
        </div>

        <div className="at-ss-tf-row" role="group" aria-label={`${title} timeframes`}>
          {SCREENSHOT_TIMEFRAMES.map((tf) => {
            const count = counts[tf]
            const activeTf = tf === selectedTimeframe
            return (
              <button
                key={tf}
                type="button"
                className={`at-ss-tf-pill${activeTf ? ' at-ss-tf-pill--active' : ''}`}
                aria-pressed={activeTf}
                onClick={(event) => {
                  event.stopPropagation()
                  setActiveCategory(category)
                  onSelectTimeframe(tf)
                }}
              >
                <span>{tf}</span>
                {count > 0 && <span className="at-ss-tf-pill__badge">{count}</span>}
              </button>
            )
          })}
        </div>

        {error && (
          <div className="at-ss-alert at-ss-alert--error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="at-ss-alert__dismiss"
              aria-label="Dismiss screenshot error"
              onClick={(event) => {
                event.stopPropagation()
                setSectionErrors((prev) => ({ ...prev, [category]: null }))
              }}
            >
              ×
            </button>
          </div>
        )}

        {notice && !error && (
          <div className="at-ss-alert at-ss-alert--info" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="at-ss-alert__dismiss"
              aria-label="Dismiss screenshot notice"
              onClick={(event) => {
                event.stopPropagation()
                setSectionNotices((prev) => ({ ...prev, [category]: null }))
              }}
            >
              ×
            </button>
          </div>
        )}

        {visibleItems.length === 0 ? (
          <p className="at-ss-empty">
            No {selectedTimeframe} screenshots staged yet. Click <strong>Add {selectedTimeframe}</strong> or press <kbd>Ctrl+V</kbd> while this section is selected (PNG/JPG/JPEG, max 10 MB).
          </p>
        ) : (
          <ul className="at-ss-grid">
            {visibleItems.map((item) => (
              <li key={item.localId} className={`at-ss-thumb at-ss-thumb--${item.status}`}>
                <div className="at-ss-thumb__media">
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="at-ss-thumb__img"
                    />
                  ) : (
                    <span className="at-ss-thumb__placeholder">{item.timeframe}</span>
                  )}
                  <span className={`at-ss-status at-ss-status--${item.status}`}>
                    {statusLabel(item.status)}
                  </span>
                  {item.status !== 'uploaded' && item.status !== 'uploading' && !disabled && (
                    <button
                      type="button"
                      className="at-ss-thumb__remove"
                      aria-label={`Remove ${item.file.name}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        onRemoveItem(item.localId)
                      }}
                    >
                      {CloseIcon}
                    </button>
                  )}
                </div>
                <div className="at-ss-thumb__meta">
                  <span className="at-ss-thumb__name" title={item.file.name}>
                    {item.file.name}
                  </span>
                  <span className="at-ss-thumb__size">{formatFileSize(item.file.size)}</span>
                  {item.errorMessage && (
                    <span className="at-ss-thumb__error" role="alert">
                      {item.errorMessage}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="at-ss-workspace">
      {renderPanel(
        'ENTRY',
        'Entry Screenshots',
        'Saved to Entry Analysis',
        EntryIcon,
        entryTimeframe,
        setEntryTimeframe,
        entryInputRef,
      )}
      {renderPanel(
        'EXIT',
        'Exit Screenshots',
        'Saved to Exit Analysis',
        ExitIcon,
        exitTimeframe,
        setExitTimeframe,
        exitInputRef,
      )}
    </div>
  )
}
