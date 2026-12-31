import React, { useId } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type {
  RecentTradeItem,
  RecentTradesResponse,
  TradeSide,
  TradeStatus,
} from '../../types/dashboard.ts'
import {
  formatCurrencyDecimal,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'

export interface RecentTradesCardProps {
  recentTrades: ResourceState<RecentTradesResponse>
  currency: string | null
  selectedAccountId?: string | null
}

type RecentTradesCardStatus = 'loading' | 'ready' | 'empty' | 'error' | 'idle'

const MAX_RECENT_TRADES = 5
const SKELETON_ROW_COUNT = 5

const TABLE_COLUMNS = [
  '#',
  'Instrument',
  'Type',
  'Side',
  'Entry',
  'Exit',
  'Quantity',
  'Risk',
  'P&L',
  'Status',
] as const

function resolveCardStatus(
  recentTrades: ResourceState<RecentTradesResponse>,
  selectedAccountId: string | null | undefined,
): { status: RecentTradesCardStatus; data: RecentTradesResponse | null } {
  if (recentTrades.status === 'loading') {
    return { status: 'loading', data: null }
  }

  if (recentTrades.status === 'success' && recentTrades.data) {
    if (selectedAccountId && recentTrades.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    if (recentTrades.data.trades.length === 0) {
      return { status: 'empty', data: recentTrades.data }
    }
    return { status: 'ready', data: recentTrades.data }
  }

  if (recentTrades.status === 'error') {
    return { status: 'error', data: null }
  }

  return { status: 'idle', data: null }
}

function getPnlToneClass(netPnl: string | null): string {
  const sign = getDecimalSign(netPnl)
  switch (sign) {
    case 'positive':
      return 'dash-trades__pnl--positive'
    case 'negative':
      return 'dash-trades__pnl--negative'
    case 'zero':
      return 'dash-trades__pnl--neutral'
    default:
      return 'dash-trades__pnl--muted'
  }
}

function getSideBadgeClass(side: TradeSide): string {
  return side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
}

function getStatusBadgeClass(status: TradeStatus): string {
  return status === 'OPEN' ? 'dash-trade-badge--open' : 'dash-trade-badge--closed'
}

const EmptyTradesIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M3.5 9.5h17" />
    <path d="M8 14h4M15 14h1.5" />
  </svg>
)

function renderTableHead() {
  return (
    <thead>
      <tr>
        {TABLE_COLUMNS.map((column) => (
          <th key={column} scope="col" className="dash-trades__th">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  )
}

function renderTradeRow(trade: RecentTradeItem, currency: string | null) {
  const entryText = formatRatioDecimal(trade.entryPrice, 2)
  const exitText = formatRatioDecimal(trade.exitPrice, 2)
  const quantityText = formatRatioDecimal(trade.quantity, 0)
  const riskText = formatCurrencyBalance(trade.plannedRisk, currency)
  const pnlText = formatCurrencyDecimal(trade.netPnl, currency)

  const exitUnavailable = exitText === KPI_UNAVAILABLE
  const riskUnavailable = riskText === KPI_UNAVAILABLE
  const pnlUnavailable = pnlText === KPI_UNAVAILABLE

  return (
    <tr key={trade.id} className="dash-trades__row" data-trade-id={trade.id}>
      <td className="dash-trades__td dash-trades__td--number" data-trade-cell="index">
        {trade.tradeNumber}
      </td>

      <td className="dash-trades__td dash-trades__td--instrument" data-trade-cell="instrument">
        {trade.instrument}
      </td>

      <td className="dash-trades__td dash-trades__td--type" data-trade-cell="type">
        <span className="dash-trade-type">{trade.assetClass}</span>
      </td>

      <td className="dash-trades__td" data-trade-cell="side">
        <span className={`dash-trade-badge ${getSideBadgeClass(trade.side)}`}>
          {trade.side}
        </span>
      </td>

      <td className="dash-trades__td dash-trades__td--num" data-trade-cell="entry">
        {entryText}
      </td>

      <td
        className={`dash-trades__td dash-trades__td--num${
          exitUnavailable ? ' dash-trades__td--muted' : ''
        }`}
        data-trade-cell="exit"
        aria-label={exitUnavailable ? 'Unavailable' : undefined}
      >
        {exitText}
      </td>

      <td className="dash-trades__td dash-trades__td--num" data-trade-cell="quantity">
        {quantityText}
      </td>

      <td
        className={`dash-trades__td dash-trades__td--num${
          riskUnavailable ? ' dash-trades__td--muted' : ''
        }`}
        data-trade-cell="risk"
        aria-label={riskUnavailable ? 'Unavailable' : undefined}
      >
        {riskText}
      </td>

      <td
        className={`dash-trades__td dash-trades__td--num dash-trades__pnl ${getPnlToneClass(
          trade.netPnl,
        )}`}
        data-trade-cell="pnl"
        aria-label={pnlUnavailable ? 'Unavailable' : undefined}
      >
        {pnlText}
      </td>

      <td className="dash-trades__td" data-trade-cell="status">
        <span className={`dash-trade-badge ${getStatusBadgeClass(trade.status)}`}>
          {trade.status}
        </span>
      </td>
    </tr>
  )
}

export const RecentTradesCard: React.FC<RecentTradesCardProps> = ({
  recentTrades,
  currency,
  selectedAccountId,
}) => {
  const titleId = useId()
  const { status, data } = resolveCardStatus(recentTrades, selectedAccountId)
  const resolvedCurrency = data?.currency ?? currency ?? null
  const isLoading = status === 'loading'
  const visibleTrades = status === 'ready' && data ? data.trades.slice(0, MAX_RECENT_TRADES) : []

  return (
    <section
      className={`dash-trades-card${isLoading ? ' dash-trades-card--loading' : ''}`}
      data-trades-status={status}
      aria-labelledby={titleId}
      aria-busy={isLoading}
    >
      <div className="dash-trades-card__header">
        <h2 id={titleId} className="dash-trades-card__title">
          Recent Trades
        </h2>
        {status === 'ready' && (
          <span className="dash-trades-card__meta">
            Latest {visibleTrades.length} {visibleTrades.length === 1 ? 'trade' : 'trades'}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="dash-trades-scroll" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading recent trades</span>
          <table className="dash-trades-table" aria-hidden="true">
            {renderTableHead()}
            <tbody>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
                <tr key={rowIndex} className="dash-trades__skeleton-row">
                  {TABLE_COLUMNS.map((column) => (
                    <td key={column} className="dash-trades__td">
                      <div
                        className={`dash-trades__skeleton-bar${
                          column === '#' ? ' dash-trades__skeleton-bar--compact' : ''
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {status === 'empty' && (
        <div className="dash-trades-card__state" role="status" aria-live="polite">
          <div className="dash-trades-card__state-icon">{EmptyTradesIcon}</div>
          <p className="dash-trades-card__state-title">No trades yet</p>
          <p className="dash-trades-card__state-message">
            Your recent trades will appear here once you start trading.
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="dash-trades-card__state dash-trades-card__state--error" role="status">
          <div className="dash-trades-card__state-icon">{EmptyTradesIcon}</div>
          <p className="dash-trades-card__state-title">Recent trades unavailable</p>
          <p className="dash-trades-card__state-message">
            {recentTrades.error ?? 'Unable to load recent trades right now.'}
          </p>
        </div>
      )}

      {status === 'idle' && (
        <div className="dash-trades-card__state" role="status" aria-live="polite">
          <div className="dash-trades-card__state-icon">{EmptyTradesIcon}</div>
          <p className="dash-trades-card__state-title">Waiting for data</p>
          <p className="dash-trades-card__state-message">
            Your latest account activity will appear once data loads.
          </p>
        </div>
      )}

      {status === 'ready' && (
        <div className="dash-trades-scroll">
          <table className="dash-trades-table" aria-label="Recent trades">
            {renderTableHead()}
            <tbody>{visibleTrades.map((trade) => renderTradeRow(trade, resolvedCurrency))}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}
