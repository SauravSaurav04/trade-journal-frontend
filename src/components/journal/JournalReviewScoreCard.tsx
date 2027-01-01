import React from 'react'
import { KPI_UNAVAILABLE } from '../../utils/dashboardFormat.ts'

const REVIEW_CRITERIA = [
  { key: 'marketStructure', label: 'Market Structure' },
  { key: 'ema200Setup', label: '200 EMA Setup' },
  { key: 'entryConfirmation', label: 'Entry Confirmation' },
  { key: 'riskManagement', label: 'Risk Management' },
  { key: 'exitDiscipline', label: 'Exit Discipline' },
] as const

export interface JournalReviewScoreCardProps {
  headingId: string
  title: string
  totalLabel: string
  icon: React.ReactNode
  sectionKey: 'my-review' | 'ai-review'
}

/**
 * Empty review score card matching the approved SelfEdge Journal layout.
 * All scores remain intentionally empty (`— / 25`, `— / 5`) until real review
 * persistence and AI evaluation are introduced in a future phase.
 */
export const JournalReviewScoreCard: React.FC<JournalReviewScoreCardProps> = ({
  headingId,
  title,
  totalLabel,
  icon,
  sectionKey,
}) => {
  return (
    <section
      className="journal-panel journal-review-card"
      aria-labelledby={headingId}
      data-journal-review-section={sectionKey}
    >
      <header className="journal-review-card__header">
        <div className="journal-section__header">
          <span className="journal-section__icon">{icon}</span>
          <h3 id={headingId} className="journal-section__title">
            {title}
          </h3>
        </div>
        <div className="journal-review-card__total" data-journal-review-total={sectionKey}>
          <span className="journal-review-card__total-label">{totalLabel}:</span>
          <span className="journal-review-card__total-value">{KPI_UNAVAILABLE} / 25</span>
        </div>
      </header>

      <div className="journal-review-card__criteria">
        {REVIEW_CRITERIA.map((criterion) => (
          <div
            key={criterion.key}
            className="journal-criterion"
            data-journal-criterion={`${sectionKey}:${criterion.key}`}
          >
            <div className="journal-criterion__row">
              <span className="journal-criterion__label">{criterion.label}</span>
              <span className="journal-criterion__score">{KPI_UNAVAILABLE} / 5</span>
            </div>
            <div className="journal-criterion__track" aria-hidden="true" />
          </div>
        ))}
      </div>
    </section>
  )
}
