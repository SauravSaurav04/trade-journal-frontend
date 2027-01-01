import React from 'react'
import type { TradeSide } from '../../types/dashboard.ts'
import type { TradeListItem } from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatAvgRiskReward, formatTradeDate } from '../../utils/tradesFormat.ts'

export interface JournalTradeCardProps {
  trade: TradeListItem
  currency: string | null
  timezone: string
  isSelected: boolean
  onSelect: (tradeId: string) => void
}

function getSideBadgeClass(side: TradeSide): string {
  return side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
}

function getPnlToneClass(value: string | null): string {
  const sign = getDecimalSign(value)
  if (sign === 'positive') return 'trades-table__pnl--positive'
  if (sign === 'negative') return 'trades-table__pnl--negative'
  if (sign === 'zero') return 'trades-table__pnl--neutral'
  return 'trades-table__cell--muted'
}

function getAvgRrToneClass(tone: 'positive' | 'negative' | 'neutral' | 'muted'): string {
  switch (tone) {
    case 'positive':
      return 'trades-table__pnl--positive'
    case 'negative':
      return 'trades-table__pnl--negative'
    case 'neutral':
      return 'trades-table__pnl--neutral'
    default:
      return 'trades-table__cell--muted'
  }
}

export const JournalTradeCard: React.FC<JournalTradeCardProps> = ({
  trade,
  currency,
  timezone,
  isSelected,
  onSelect,
}) => {
  const formattedDate = formatTradeDate(trade.tradeDate, timezone)
  const formattedPnl = formatCurrencyDecimal(trade.netPnl, currency)
  const pnlUnavailable = formattedPnl === KPI_UNAVAILABLE
  const avgRr = formatAvgRiskReward(trade.rMultiple, trade.status)
  const rrUnavailable = avgRr.display === KPI_UNAVAILABLE

  return (
    <button
      type="button"
      className={`journal-card${isSelected ? ' journal-card--selected' : ''}`}
      aria-pressed={isSelected}
      aria-label={`Select trade ${trade.tradeNumber} ${trade.instrument} ${trade.side}`}
      data-journal-trade-card={trade.id}
      data-selected={isSelected ? 'true' : 'false'}
      onClick={() => onSelect(trade.id)}
    >
      <div className="journal-card__top">
        <div className="journal-card__identity">
          <span className="journal-card__instrument" title={trade.instrument}>
            {trade.instrument}
          </span>
          <span className="journal-card__number">#{trade.tradeNumber}</span>
        </div>

        <span
          className={`dash-trade-badge trades-side-badge journal-card__side ${getSideBadgeClass(trade.side)}`}
        >
          {trade.side}
        </span>
      </div>

      <div className="journal-card__date">{formattedDate}</div>

      <div className="journal-card__metrics">
        <div className="journal-card__metric">
          <span className="journal-card__metric-label">Net P&amp;L</span>
          <span
            className={`journal-card__metric-value journal-card__pnl ${getPnlToneClass(trade.netPnl)}`}
            aria-label={pnlUnavailable ? 'Net P&L unavailable' : undefined}
          >
            {formattedPnl}
          </span>
        </div>

        <div className="journal-card__metric journal-card__metric--right">
          <span className="journal-card__metric-label">Avg R:R</span>
          <span
            className={`journal-card__metric-value journal-card__rr ${getAvgRrToneClass(avgRr.tone)}`}
            aria-label={rrUnavailable ? 'Average R:R unavailable' : undefined}
          >
            {avgRr.display}
          </span>
        </div>
      </div>
    </button>
  )
}
