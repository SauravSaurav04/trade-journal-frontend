import React from 'react'

export interface JournalActionsProps {
  exportDisabled: boolean
  isExporting: boolean
  editDisabled: boolean
  editDisabledReason?: string
  feedback?: { tone: 'success' | 'error'; message: string } | null
  onDismissFeedback?: () => void
  onExportCsv?: () => void
  onEditJournal?: () => void
}

const DownloadIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M7 10l5 5 5-5" />
    <path d="M4 19h16" />
  </svg>
)

const EditIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
)

export const JournalActions: React.FC<JournalActionsProps> = ({
  exportDisabled,
  isExporting,
  editDisabled,
  editDisabledReason,
  feedback,
  onDismissFeedback,
  onExportCsv,
  onEditJournal,
}) => {
  return (
    <div className="journal-actions-bar" data-journal-actions="true">
      {feedback && (
        <div
          className={`journal-actions-feedback ${
            feedback.tone === 'success'
              ? 'journal-actions-feedback--success'
              : 'journal-actions-feedback--error'
          }`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span className="journal-actions-feedback__text">{feedback.message}</span>
          {onDismissFeedback && (
            <button
              type="button"
              className="trades-banner__dismiss"
              aria-label="Dismiss notification"
              onClick={onDismissFeedback}
            >
              ×
            </button>
          )}
        </div>
      )}

      <div className="journal-actions-row">
        <button
          type="button"
          className="journal-action-btn journal-action-btn--export"
          disabled={exportDisabled || isExporting || !onExportCsv}
          aria-busy={isExporting || undefined}
          title={isExporting ? 'Exporting CSV...' : 'Export all matching trades as CSV'}
          onClick={() => onExportCsv?.()}
        >
          {DownloadIcon}
          <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
        </button>

        <button
          type="button"
          className="journal-action-btn journal-action-btn--edit"
          disabled={editDisabled || !onEditJournal}
          title={editDisabled ? (editDisabledReason ?? 'Select a valid trade to edit') : 'Edit journal entry'}
          onClick={() => {
            if (!editDisabled && onEditJournal) {
              onEditJournal()
            }
          }}
        >
          {EditIcon}
          <span>Edit Journal</span>
        </button>
      </div>
    </div>
  )
}
