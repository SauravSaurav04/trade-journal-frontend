import React from 'react'
import type { TradeDetailResponse } from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'
import {
  calculatePlannedRiskReward,
  formatTradeDateTime,
  formatTradeDuration,
  getTradeOutcomeResult,
  sumFeesAndSwap,
} from '../../utils/tradeDetailsFormat.ts'
import { formatTradePrice } from '../../utils/tradesFormat.ts'

export interface TradeDetailsOverviewProps {
  trade: TradeDetailResponse
  timezone: string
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
    <path d="M12 4v16" />
    <path d="M8 20h8" />
    <path d="M5 7h14" />
    <path d="M5 7l-2.5 6h5L5 7z" />
    <path d="M19 7l-2.5 6h5L19 7z" />
  </svg>
)

const InfoCircleIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
)

const ClipboardIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="6" y="4" width="12" height="16" rx="2" />
    <path d="M9 4.5h6v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-2z" />
    <path d="M9.5 12h5M9.5 15.5h3.5" />
  </svg>
)

const BarChartIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 20v-6" />
    <path d="M10 20V9" />
    <path d="M15 20v-9" />
    <path d="M20 20V5" />
  </svg>
)

const BulbIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18h6" />
    <path d="M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.8 10.65c.64.54 1.1 1.32 1.24 2.16L9.5 16h5l.06-.19c.14-.84.6-1.62 1.24-2.16A6 6 0 0 0 12 3z" />
  </svg>
)

const RowIcon: React.FC<{ name: string }> = ({ name }) => {
  switch (name) {
    case 'bars':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M4 16v-4M8 16V7M12 16v-6M16 16V4" />
        </svg>
      )
    case 'coin':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <ellipse cx="10" cy="6" rx="5.5" ry="2.2" />
          <path d="M4.5 6v4c0 1.2 2.46 2.2 5.5 2.2s5.5-1 5.5-2.2V6" />
          <path d="M4.5 10v4c0 1.2 2.46 2.2 5.5 2.2s5.5-1 5.5-2.2v-4" />
        </svg>
      )
    case 'direction':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 15V5M3.5 7.5L6 5l2.5 2.5M14 5v10M11.5 12.5L14 15l2.5-2.5" />
        </svg>
      )
    case 'pulse':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.5 10h3.2l2-4.5 3.6 9 2-4.5h4.2" />
        </svg>
      )
    case 'briefcase':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="6.5" width="14" height="10" rx="2" />
          <path d="M7.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 12.5 5v1.5" />
        </svg>
      )
    case 'entry':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M7 10h6M10.5 7.5L13 10l-2.5 2.5" />
        </svg>
      )
    case 'exit':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M13 10H7M9.5 7.5L7 10l2.5 2.5" />
        </svg>
      )
    case 'shield':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2.5l6 2.5v4.8c0 3.8-2.4 6.5-6 7.7-3.6-1.2-6-3.9-6-7.7V5l6-2.5z" />
        </svg>
      )
    case 'target':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <circle cx="10" cy="10" r="3.6" />
          <circle cx="10" cy="10" r="1" fill="currentColor" />
        </svg>
      )
    case 'swap':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7.5h11l-2.5-2.5M16 12.5H5l2.5 2.5" />
        </svg>
      )
    case 'calendar':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
          <path d="M3 8.5h14M7 2.8v3M13 2.8v3" />
        </svg>
      )
    case 'clock':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M10 6v4l2.8 1.8" />
        </svg>
      )
    case 'gear':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10" cy="10" r="2.6" />
          <path d="M10 3v1.6M10 15.4V17M3 10h1.6M15.4 10H17M5 5l1.2 1.2M13.8 13.8L15 15M15 5l-1.2 1.2M6.2 13.8L5 15" />
        </svg>
      )
    case 'flag':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 17V3.5h9l-1.6 3.25L13.5 10H4.5" />
        </svg>
      )
    default:
      return null
  }
}

export const TradeDetailsOverview: React.FC<TradeDetailsOverviewProps> = ({
  trade,
  timezone,
}) => {
  const isClosed = trade.status === 'CLOSED'
  const plannedRr = calculatePlannedRiskReward(
    trade.side,
    trade.entryPrice,
    trade.stopLoss,
    trade.takeProfit,
  )
  const outcomeResult = getTradeOutcomeResult(trade.status, trade.netPnl)
  const feesAndSwapRaw = isClosed ? sumFeesAndSwap(trade.fees, trade.swapFee) : null
  const feesAndSwapText = isClosed
    ? formatCurrencyBalance(feesAndSwapRaw, trade.currency)
    : KPI_UNAVAILABLE

  const netPnlText = formatCurrencyDecimal(trade.netPnl, trade.currency)
  const plannedRiskText = formatCurrencyBalance(trade.plannedRisk, trade.currency)
  const grossPnlText = formatCurrencyDecimal(trade.grossPnl, trade.currency)
  const rMultipleText =
    isClosed && trade.rMultiple !== null
      ? `${formatRatioDecimal(trade.rMultiple, 2)}R`
      : KPI_UNAVAILABLE
  const durationText = formatTradeDuration(trade.openedAt, trade.closedAt, trade.status)
  const swapIsCredit = getDecimalSign(trade.swapFee) === 'negative'

  const infoRows: Array<{
    key: string
    icon: string
    label: string
    value: React.ReactNode
  }> = [
    { key: 'symbol', icon: 'bars', label: 'Symbol', value: <span className="td-val--strong">{trade.instrument}</span> },
    {
      key: 'assetClass',
      icon: 'coin',
      label: 'Asset Class',
      value: <span className="td-pill td-pill--muted">{trade.assetClass}</span>,
    },
    {
      key: 'direction',
      icon: 'direction',
      label: 'Direction',
      value: (
        <span
          className={`dash-trade-badge trades-side-badge ${
            trade.side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
          }`}
        >
          {trade.side}
        </span>
      ),
    },
    {
      key: 'status',
      icon: 'pulse',
      label: 'Status',
      value: (
        <span
          className={`dash-trade-badge td-status-badge ${
            isClosed ? 'td-status-badge--closed' : 'dash-trade-badge--open'
          }`}
        >
          {trade.status}
        </span>
      ),
    },
    {
      key: 'account',
      icon: 'briefcase',
      label: 'Trading Account',
      value: (
        <span>
          {trade.accountName} ({trade.currency})
          {trade.accountArchived && (
            <span className="dash-badge dash-badge--archived td-inline-badge">Archived</span>
          )}
        </span>
      ),
    },
    {
      key: 'entryPrice',
      icon: 'entry',
      label: 'Entry Price',
      value: (
        <span className={trade.entryPrice ? undefined : 'td-val--muted'}>
          {formatTradePrice(trade.entryPrice)}
        </span>
      ),
    },
    {
      key: 'exitPrice',
      icon: 'exit',
      label: 'Exit Price',
      value: (
        <span className={trade.exitPrice ? undefined : 'td-val--muted'}>
          {formatTradePrice(trade.exitPrice)}
        </span>
      ),
    },
    { key: 'quantity', icon: 'bars', label: 'Quantity', value: formatRatioDecimal(trade.quantity, 2) },
    {
      key: 'stopLoss',
      icon: 'shield',
      label: 'Stop Loss',
      value: (
        <span className={trade.stopLoss ? undefined : 'td-val--muted'}>
          {formatTradePrice(trade.stopLoss)}
        </span>
      ),
    },
    {
      key: 'takeProfit',
      icon: 'target',
      label: 'Take Profit',
      value: (
        <span className={trade.takeProfit ? undefined : 'td-val--muted'}>
          {formatTradePrice(trade.takeProfit)}
        </span>
      ),
    },
    {
      key: 'fees',
      icon: 'coin',
      label: 'Fee',
      value: (
        <span className={trade.fees != null ? undefined : 'td-val--muted'}>
          {formatCurrencyBalance(trade.fees, trade.currency)}
        </span>
      ),
    },
    {
      key: 'swapFee',
      icon: 'swap',
      label: 'Swap Fee',
      value: (
        <span className={trade.swapFee != null ? undefined : 'td-val--muted'}>
          {formatCurrencyBalance(trade.swapFee, trade.currency)}
          {swapIsCredit && <span className="td-hint"> (credit)</span>}
        </span>
      ),
    },
    {
      key: 'openedAt',
      icon: 'calendar',
      label: 'Opened At',
      value: (
        <span className={trade.openedAt ? undefined : 'td-val--muted'}>
          {formatTradeDateTime(trade.openedAt, timezone)}
        </span>
      ),
    },
    {
      key: 'closedAt',
      icon: 'calendar',
      label: 'Closed At',
      value: (
        <span className={trade.closedAt ? undefined : 'td-val--muted'}>
          {formatTradeDateTime(trade.closedAt, timezone)}
        </span>
      ),
    },
    {
      key: 'duration',
      icon: 'clock',
      label: 'Duration',
      value: (
        <span className={durationText === KPI_UNAVAILABLE ? 'td-val--muted' : undefined}>
          {durationText}
        </span>
      ),
    },
  ]

  return (
    <div className="td-overview" data-td-overview="true">
      {trade.accountArchived && (
        <div className="dash-banner dash-banner--info" role="status">
          This trading account is archived and read-only. Historical trade details remain visible,
          but editing is disabled.
        </div>
      )}

      {/* Three Overview Summary Cards */}
      <section className="td-summary-grid" aria-label="Trade summary metrics">
        <article className="td-summary-card td-summary-card--featured" data-td-card="net-pnl">
          <div className="td-summary-card__icon">{CoinIcon}</div>
          <div className="td-summary-card__body">
            <span className="td-summary-card__label">Net P&amp;L</span>
            <span className={`td-summary-card__value ${getValueToneClass(trade.netPnl)}`}>
              {netPnlText}
            </span>
          </div>
        </article>

        <article className="td-summary-card" data-td-card="planned-risk">
          <div className="td-summary-card__icon">{ShieldIcon}</div>
          <div className="td-summary-card__body">
            <span className="td-summary-card__label">Planned Risk</span>
            <span
              className={`td-summary-card__value${
                plannedRiskText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
              }`}
            >
              {plannedRiskText}
            </span>
          </div>
        </article>

        <article className="td-summary-card" data-td-card="planned-rr">
          <div className="td-summary-card__icon">{ScaleIcon}</div>
          <div className="td-summary-card__body">
            <span className="td-summary-card__label">Risk : Reward</span>
            <span
              className={`td-summary-card__value${plannedRr === null ? ' td-val--muted' : ''}`}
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
      </section>

      {/* Trade Information — full-width card with two balanced internal columns */}
      <section className="td-panel td-info-panel" aria-labelledby="td-info-heading">
        <header className="td-panel__header">
          <span className="td-panel__icon">{InfoCircleIcon}</span>
          <h2 id="td-info-heading" className="td-panel__title">
            Trade Information
          </h2>
        </header>

        <div className="td-info-columns">
          <dl className="td-kv-list td-kv-list--info">
            {infoRows.slice(0, 8).map((row) => (
              <div key={row.key} className="td-kv-row" data-td-field={row.key}>
                <dt className="td-kv-row__label">
                  <span className="td-kv-row__icon">
                    <RowIcon name={row.icon} />
                  </span>
                  <span>{row.label}</span>
                </dt>
                <dd className="td-kv-row__value">{row.value}</dd>
              </div>
            ))}
          </dl>

          <dl className="td-kv-list td-kv-list--info">
            {infoRows.slice(8).map((row) => (
              <div key={row.key} className="td-kv-row" data-td-field={row.key}>
                <dt className="td-kv-row__label">
                  <span className="td-kv-row__icon">
                    <RowIcon name={row.icon} />
                  </span>
                  <span>{row.label}</span>
                </dt>
                <dd className="td-kv-row__value">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Balanced Side-by-Side Row: Trade Plan + Trade Outcome */}
      <div className="td-plan-outcome-grid">
        <section className="td-panel" aria-labelledby="td-plan-heading">
          <header className="td-panel__header">
            <span className="td-panel__icon">{ClipboardIcon}</span>
            <h2 id="td-plan-heading" className="td-panel__title">
              Trade Plan
            </h2>
          </header>

          <dl className="td-kv-list td-kv-list--plan">
            <div className="td-kv-row" data-td-field="strategy">
              <dt className="td-kv-row__label">
                <span className="td-kv-row__icon">
                  <RowIcon name="gear" />
                </span>
                <span>Setup / Strategy</span>
              </dt>
              <dd
                className={`td-kv-row__value${
                  trade.strategyName?.trim() ? '' : ' td-val--muted'
                }`}
              >
                {trade.strategyName?.trim() || KPI_UNAVAILABLE}
              </dd>
            </div>

            <div className="td-kv-row" data-td-field="entryReason">
              <dt className="td-kv-row__label">
                <span className="td-kv-row__icon">
                  <RowIcon name="target" />
                </span>
                <span>Entry Reason</span>
              </dt>
              <dd className="td-kv-row__value" aria-label="Entry reason not available" />
            </div>

            <div className="td-kv-row" data-td-field="exitReason">
              <dt className="td-kv-row__label">
                <span className="td-kv-row__icon">
                  <RowIcon name="flag" />
                </span>
                <span>Exit Reason</span>
              </dt>
              <dd className="td-kv-row__value" aria-label="Exit reason not available" />
            </div>

            <div className="td-kv-row" data-td-field="plannedRr">
              <dt className="td-kv-row__label">
                <span className="td-kv-row__icon">
                  <RowIcon name="flag" />
                </span>
                <span>Planned R : R</span>
              </dt>
              <dd className={`td-kv-row__value${plannedRr === null ? ' td-val--muted' : ''}`}>
                {plannedRr ?? KPI_UNAVAILABLE}
              </dd>
            </div>
          </dl>
        </section>

        <section className="td-panel td-outcome-panel" aria-labelledby="td-outcome-heading">
          <header className="td-panel__header">
            <span className="td-panel__icon">{BarChartIcon}</span>
            <h2 id="td-outcome-heading" className="td-panel__title">
              Trade Outcome
            </h2>
          </header>

          <div className="td-outcome-bar" data-td-outcome="true">
            <div className="td-outcome-item" data-td-outcome-field="result">
              <span className="td-outcome-item__label">Result</span>
              {outcomeResult === 'WIN' && (
                <span className="td-result-pill td-result-pill--win">WIN</span>
              )}
              {outcomeResult === 'LOSS' && (
                <span className="td-result-pill td-result-pill--loss">LOSS</span>
              )}
              {outcomeResult === 'BREAK EVEN' && (
                <span className="td-result-pill td-result-pill--be">BREAK EVEN</span>
              )}
              {outcomeResult === null && (
                <span className="td-outcome-item__value td-val--muted">{KPI_UNAVAILABLE}</span>
              )}
            </div>

            <div className="td-outcome-item" data-td-outcome-field="grossPnl">
              <span className="td-outcome-item__label">Gross P&amp;L</span>
              <span className={`td-outcome-item__value ${getValueToneClass(trade.grossPnl)}`}>
                {grossPnlText}
              </span>
            </div>

            <div className="td-outcome-item" data-td-outcome-field="feesAndSwap">
              <span className="td-outcome-item__label">Fees &amp; Swap</span>
              <span
                className={`td-outcome-item__value${
                  feesAndSwapText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
                }`}
              >
                {feesAndSwapText}
              </span>
            </div>

            <div className="td-outcome-item" data-td-outcome-field="netPnl">
              <span className="td-outcome-item__label">Net P&amp;L</span>
              <span className={`td-outcome-item__value ${getValueToneClass(trade.netPnl)}`}>
                {netPnlText}
              </span>
            </div>

            <div className="td-outcome-item" data-td-outcome-field="rMultiple">
              <span className="td-outcome-item__label">R Multiple</span>
              <span
                className={`td-outcome-item__value${
                  rMultipleText === KPI_UNAVAILABLE ? ' td-val--muted' : ''
                }`}
              >
                {rMultipleText}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Full-Width Key Takeaways (intentionally blank) */}
      <section className="td-panel td-takeaways" aria-labelledby="td-takeaways-heading">
        <header className="td-panel__header">
          <span className="td-panel__icon">{BulbIcon}</span>
          <h2 id="td-takeaways-heading" className="td-panel__title">
            Key Takeaways
          </h2>
        </header>
        <div className="td-takeaways__body" data-td-takeaways="blank" />
      </section>
    </div>
  )
}
