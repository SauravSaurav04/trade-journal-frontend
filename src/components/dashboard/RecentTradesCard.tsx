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
import { formatTradeDate } from '../../utils/tradesFormat.ts'

export interface RecentTradesCardProps {
  recentTrades: ResourceState<RecentTradesResponse>
  currency: string | null
  selectedAccountId?: string | null
  timezone?: string
  onViewTrade?: (tradeId: string) => void
  onEditTrade?: (tradeId: string) => void
}

type RecentTradesCardStatus = 'loading' | 'ready' | 'empty' | 'error' | 'idle'

const MAX_RECENT_TRADES = 5
const SKELETON_ROW_COUNT = 5

const TABLE_COLUMNS = [
  'Trade Number',
  'Instrument',
  'Date',
  'Side',
  'Quantity',
  'Risk',
  'Net P&L',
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

const ViewIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="16"
    height="16"
    aria-hidden="true"
  >
    <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="2.75" />
  </svg>
)

const EditIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="15"
    height="15"
    aria-hidden="true"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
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
        <th
          scope="col"
          className="dash-trades__th dash-trades__th--action"
          data-trade-header="actions"
        >
          Action
        </th>
      </tr>
    </thead>
  )
}

function renderTradeRow(
  trade: RecentTradeItem,
  currency: string | null,
  timezone: string,
  onViewTrade?: (tradeId: string) => void,
  onEditTrade?: (tradeId: string) => void,
) {
  const dateText = formatTradeDate(trade.openedAt ?? trade.closedAt, timezone)
  const quantityText = formatRatioDecimal(trade.quantity, 0)
  const riskText = formatCurrencyBalance(trade.plannedRisk, currency)
  const pnlText = formatCurrencyDecimal(trade.netPnl, currency)

  const dateUnavailable = dateText === KPI_UNAVAILABLE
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

      <td
        className={`dash-trades__td dash-trades__td--date${
          dateUnavailable ? ' dash-trades__td--muted' : ''
        }`}
        data-trade-cell="date"
        aria-label={dateUnavailable ? 'Unavailable' : undefined}
      >
        {dateText}
      </td>

      <td className="dash-trades__td" data-trade-cell="side">
        <span className={`dash-trade-badge ${getSideBadgeClass(trade.side)}`}>
          {trade.side}
        </span>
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

      <td className="dash-trades__td dash-trades__td--status" data-trade-cell="status">
        <span className={`dash-trade-badge ${getStatusBadgeClass(trade.status)}`}>
          {trade.status}
        </span>
      </td>

      <td className="dash-trades__td dash-trades__td--action" data-trade-cell="actions">
        <div className="trades-actions">
          <button
            type="button"
            className="trades-action-btn"
            title="View Trade"
            aria-label="View Trade"
            data-trade-view={trade.id}
            onClick={(event) => {
              event.stopPropagation()
              onViewTrade?.(trade.id)
            }}
          >
            {ViewIcon}
          </button>
          <button
            type="button"
            className="trades-action-btn"
            title="Edit Trade"
            aria-label="Edit Trade"
            data-trade-edit={trade.id}
            onClick={(event) => {
              event.stopPropagation()
              onEditTrade?.(trade.id)
            }}
          >
            {EditIcon}
          </button>
        </div>
      </td>
    </tr>
  )
}

export const RecentTradesCard: React.FC<RecentTradesCardProps> = ({
  recentTrades,
  currency,
  selectedAccountId,
  timezone = 'UTC',
  onViewTrade,
  onEditTrade,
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
                          column === 'Trade Number' ? ' dash-trades__skeleton-bar--compact' : ''
                        }`}
                      />
                    </td>
                  ))}
                  <td className="dash-trades__td dash-trades__td--action">
                    <div className="dash-trades__skeleton-bar dash-trades__skeleton-bar--compact" />
                  </td>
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
            <tbody>
              {visibleTrades.map((trade) =>
                renderTradeRow(trade, resolvedCurrency, timezone, onViewTrade, onEditTrade),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
