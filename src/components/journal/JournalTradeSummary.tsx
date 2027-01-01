import React from 'react'
import type { TradeDetailResponse } from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'
import { calculatePlannedRiskReward } from '../../utils/tradeDetailsFormat.ts'

export interface JournalTradeSummaryProps {
  trade: TradeDetailResponse
}

function getValueToneClass(value: string | null | undefined): string {
  const sign = getDecimalSign(value)
  if (sign === 'positive') return 'td-val--positive'
  if (sign === 'negative') return 'td-val--negative'
  if (sign === 'zero') return 'td-val--neutral'
  return 'td-val--muted'
}

const CoinIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <ellipse cx="12" cy="6.5" rx="7" ry="2.75" />
    <path d="M5 6.5v5c0 1.52 3.13 2.75 7 2.75s7-1.23 7-2.75v-5" />
    <path d="M5 11.5v5c0 1.52 3.13 2.75 7 2.75s7-1.23 7-2.75v-5" />
  </svg>
)

const ShieldIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l7 3v5.5c0 4.8-3 8.1-7 9.5-4-1.4-7-4.7-7-9.5V6l7-3z" />
    <path d="M9.2 12.2l1.9 1.9 3.8-3.8" />
  </svg>
)

const ScaleIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v16M8 20h8M5 7h14" />
    <path d="M5 7l-2.5 6h5L5 7z" />
    <path d="M19 7l-2.5 6h5L19 7z" />
  </svg>
)

const CheckBadgeIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M9 12.2l2 2 4-4.2" />
  </svg>
)

export const JournalTradeSummary: React.FC<JournalTradeSummaryProps> = ({ trade }) => {
  const netPnlText = formatCurrencyDecimal(trade.netPnl, trade.currency)
  const plannedRiskText = formatCurrencyBalance(trade.plannedRisk, trade.currency)
  const plannedRr = calculatePlannedRiskReward(
    trade.side,
    trade.entryPrice,
    trade.stopLoss,
    trade.takeProfit,
  )

  return (
    <section
      className="journal-summary-grid"
      aria-label="Trade summary"
      data-journal-summary="true"
    >
      <article className="journal-panel journal-summary-card" data-journal-summary-card="pnl">
        <div className="journal-summary-card__icon">{CoinIcon}</div>
        <div className="journal-summary-card__body">
          <span className="journal-summary-card__label">P&amp;L</span>
          <span className={`journal-summary-card__value ${getValueToneClass(trade.netPnl)}`}>
            {netPnlText}
          </span>
        </div>
      </article>

      <article className="journal-panel journal-summary-card" data-journal-summary-card="risk">
        <div className="journal-summary-card__icon">{ShieldIcon}</div>
        <div className="journal-summary-card__body">
          <span className="journal-summary-card__label">Risk</span>
          <span
            className={`journal-summary-card__value${
              plannedRiskText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
            }`}
          >
            {plannedRiskText}
          </span>
        </div>
      </article>

      <article className="journal-panel journal-summary-card" data-journal-summary-card="rr">
        <div className="journal-summary-card__icon">{ScaleIcon}</div>
        <div className="journal-summary-card__body">
          <span className="journal-summary-card__label">R:R</span>
          <span
            className={`journal-summary-card__value${plannedRr === null ? ' td-val--muted' : ''}`}
            title={
              plannedRr === null
                ? 'Planned R:R requires valid entry price, stop loss, and take profit levels'
                : 'Planned Risk : Reward derived from entry price, stop loss, and take profit'
            }
          >
            {plannedRr ?? KPI_UNAVAILABLE}
          </span>
        </div>
      </article>

      <article className="journal-panel journal-summary-card" data-journal-summary-card="discipline">
        <div className="journal-summary-card__icon">{CheckBadgeIcon}</div>
        <div className="journal-summary-card__body">
          <span className="journal-summary-card__label">Discipline</span>
          <span
            className="journal-summary-card__value td-val--muted"
            aria-label="Discipline score not available"
          >
            {KPI_UNAVAILABLE}
          </span>
        </div>
      </article>
    </section>
  )
}
