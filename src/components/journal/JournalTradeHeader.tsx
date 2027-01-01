import React from 'react'
import type { TradeDetailResponse } from '../../types/trades.ts'
import { formatTradeDateTime } from '../../utils/tradeDetailsFormat.ts'

export interface JournalTradeHeaderProps {
  trade: TradeDetailResponse
  timezone: string
  prevTradeId: string | null
  nextTradeId: string | null
  onPrevTrade?: () => void
  onNextTrade?: () => void
}

const PrevChevronIcon = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12.5 5L7.5 10l5 5" />
  </svg>
)

const NextChevronIcon = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M7.5 5l5 5-5 5" />
  </svg>
)

const MoreOptionsIcon = (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true">
    <circle cx="5" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="19" cy="12" r="1.7" />
  </svg>
)

export const JournalTradeHeader: React.FC<JournalTradeHeaderProps> = ({
  trade,
  timezone,
  prevTradeId,
  nextTradeId,
  onPrevTrade,
  onNextTrade,
}) => {
  const isClosed = trade.status === 'CLOSED'
  const sideBadgeClass =
    trade.side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'

  return (
    <header className="journal-panel journal-detail-header" data-journal-trade-header="true">
      <div className="journal-detail-header__identity">
        <div className="journal-detail-header__title-row">
          <h2 className="journal-detail-header__instrument">{trade.instrument}</h2>
          <span className={`dash-trade-badge trades-side-badge ${sideBadgeClass}`}>
            {trade.side}
          </span>
          <span
            className={`dash-trade-badge td-status-badge ${
              isClosed ? 'td-status-badge--closed' : 'dash-trade-badge--open'
            }`}
          >
            {trade.status}
          </span>
          {trade.accountArchived && (
            <span className="dash-badge dash-badge--archived">Archived</span>
          )}
        </div>

        <p className="journal-detail-header__meta">
          <span className="journal-detail-header__number">Trade #{trade.tradeNumber}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTradeDateTime(trade.tradeDate, timezone)}</span>
        </p>
      </div>

      <div className="journal-detail-header__actions">
        <div className="journal-nav-group" role="group" aria-label="Trade navigation">
          <button
            type="button"
            className="journal-icon-btn"
            disabled={!prevTradeId || !onPrevTrade}
            aria-label="Previous trade"
            title={prevTradeId ? 'Previous trade in list' : 'No previous trade in current list'}
            onClick={() => {
              if (prevTradeId && onPrevTrade) onPrevTrade()
            }}
          >
            {PrevChevronIcon}
          </button>
          <button
            type="button"
            className="journal-icon-btn"
            disabled={!nextTradeId || !onNextTrade}
            aria-label="Next trade"
            title={nextTradeId ? 'Next trade in list' : 'No next trade in current list'}
            onClick={() => {
              if (nextTradeId && onNextTrade) onNextTrade()
            }}
          >
            {NextChevronIcon}
          </button>
        </div>

        <button
          type="button"
          className="journal-icon-btn"
          disabled
          aria-disabled="true"
          aria-label="More options (coming soon)"
          title="More options will be available in an upcoming phase"
        >
          {MoreOptionsIcon}
        </button>
      </div>
    </header>
  )
}
