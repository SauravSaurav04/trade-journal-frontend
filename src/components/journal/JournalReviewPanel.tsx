import React from 'react'
import { JournalActions } from './JournalActions.tsx'
import { JournalReviewInsightCard } from './JournalReviewInsightCard.tsx'
import { JournalReviewScoreCard } from './JournalReviewScoreCard.tsx'

export interface JournalReviewPanelProps {
  exportDisabled: boolean
  isExporting: boolean
  editDisabled: boolean
  editDisabledReason?: string
  feedback?: { tone: 'success' | 'error'; message: string } | null
  onDismissFeedback?: () => void
  onExportCsv?: () => void
  onEditJournal?: () => void
}

const UserReviewIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 11l3 3 7-7" />
    <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
  </svg>
)

const SparkleIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
  </svg>
)

const CheckCircleIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
  </svg>
)

const AlertIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3.5l9 16H3l9-16z" />
    <path d="M12 9.5v4.5M12 17h.01" />
  </svg>
)

export const JournalReviewPanel: React.FC<JournalReviewPanelProps> = ({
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
    <div className="journal-review" data-journal-right="true">
      <div className="journal-review__scroll">
        <JournalReviewScoreCard
          headingId="journal-my-review-heading"
          title="My Trade Review"
          totalLabel="My Score"
          icon={UserReviewIcon}
          sectionKey="my-review"
        />

        <JournalReviewScoreCard
          headingId="journal-ai-review-heading"
          title="AI Trade Review"
          totalLabel="AI Score"
          icon={SparkleIcon}
          sectionKey="ai-review"
        />

        <JournalReviewInsightCard
          headingId="journal-went-well-heading"
          title="What Went Well (AI)"
          icon={CheckCircleIcon}
          sectionKey="went-well"
          tone="positive"
        />

        <JournalReviewInsightCard
          headingId="journal-improve-heading"
          title="What Can Be Improved (AI)"
          icon={AlertIcon}
          sectionKey="improve"
          tone="warning"
        />
      </div>

      <JournalActions
        exportDisabled={exportDisabled}
        isExporting={isExporting}
        editDisabled={editDisabled}
        editDisabledReason={editDisabledReason}
        feedback={feedback}
        onDismissFeedback={onDismissFeedback}
        onExportCsv={onExportCsv}
        onEditJournal={onEditJournal}
      />
    </div>
  )
}
