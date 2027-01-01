import React from 'react'

export interface JournalReviewInsightCardProps {
  headingId: string
  title: string
  icon: React.ReactNode
  sectionKey: 'went-well' | 'improve'
  tone: 'positive' | 'warning'
}

/**
 * Empty AI review insight card matching the approved SelfEdge Journal layout.
 * Contains no hardcoded observations, bullet points, or sample recommendations.
 */
export const JournalReviewInsightCard: React.FC<JournalReviewInsightCardProps> = ({
  headingId,
  title,
  icon,
  sectionKey,
  tone,
}) => {
  return (
    <section
      className={`journal-panel journal-review-card journal-insight-card journal-insight-card--${tone}`}
      aria-labelledby={headingId}
      data-journal-review-section={sectionKey}
    >
      <header className="journal-section__header">
        <span className={`journal-section__icon journal-insight-card__icon--${tone}`}>
          {icon}
        </span>
        <h3 id={headingId} className="journal-section__title">
          {title}
        </h3>
      </header>
      <div className="journal-empty-block journal-insight-card__empty" data-journal-empty={sectionKey} />
    </section>
  )
}
