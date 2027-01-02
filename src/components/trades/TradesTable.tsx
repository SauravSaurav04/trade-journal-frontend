import React from 'react'
import {
  DEFAULT_VISIBLE_TRADE_COLUMNS,
  getVisibleColumnDefinitions,
  type TradeColumnDefinition,
  type TradeDataColumnKey,
} from '../../constants/tradeColumns.ts'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { TradeSide, TradeStatus } from '../../types/dashboard.ts'
import type {
  TradeListItem,
  TradeSortDirection,
  TradeSortField,
  TradesPageResponse,
} from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'
import { formatAvgRiskReward, formatTradeDate, formatTradePrice } from '../../utils/tradesFormat.ts'

export interface TradesTableProps {
  tradesState: ResourceState<TradesPageResponse>
  currency: string | null
  selectedAccountId: string | null
  timezone: string
  awaitingCustomDates?: boolean
  accountArchived?: boolean
  visibleColumns?: readonly TradeDataColumnKey[]
  sortBy?: TradeSortField
  sortDir?: TradeSortDirection
  searchQuery?: string
  onSortChange?: (field: TradeSortField) => void
  onViewTrade?: (tradeId: string) => void
  onEditTrade?: (tradeId: string) => void
  footer?: React.ReactNode
}

type TradesTableStatus = 'loading' | 'ready' | 'empty' | 'error' | 'awaiting-custom' | 'idle'

const SKELETON_ROW_COUNT = 10

function resolveStatus(
  tradesState: ResourceState<TradesPageResponse>,
  selectedAccountId: string | null,
  awaitingCustomDates: boolean,
): { status: TradesTableStatus; data: TradesPageResponse | null } {
  if (awaitingCustomDates) {
    return { status: 'awaiting-custom', data: null }
  }
  if (tradesState.status === 'loading') {
    return { status: 'loading', data: null }
  }
  if (tradesState.status === 'success' && tradesState.data) {
    if (selectedAccountId && tradesState.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    if (tradesState.data.trades.length === 0) {
      return { status: 'empty', data: tradesState.data }
    }
    return { status: 'ready', data: tradesState.data }
  }
  if (tradesState.status === 'error') {
    return { status: 'error', data: null }
  }
  return { status: 'idle', data: null }
}

function getSideBadgeClass(side: TradeSide): string {
  return side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
}

function getStatusBadgeClass(status: TradeStatus): string {
  return status === 'OPEN' ? 'dash-trade-badge--open' : 'dash-trade-badge--closed'
}

function getPnlToneClass(value: string | null): string {
  const sign = getDecimalSign(value)
  if (sign === 'positive') {
    return 'trades-table__pnl--positive'
  }
  if (sign === 'negative') {
    return 'trades-table__pnl--negative'
  }
  if (sign === 'zero') {
    return 'trades-table__pnl--neutral'
  }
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

const EmptyTableIcon = (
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

function renderSortArrow(isActive: boolean, sortDir: TradeSortDirection) {
  const arrow = isActive && sortDir === 'ASC' ? '↑' : '↓'
  return (
    <span
      className={`trades-sort-arrow${isActive ? ' trades-sort-arrow--active' : ''}`}
      aria-hidden="true"
    >
      {arrow}
    </span>
  )
}

function renderTableHead(
  columns: readonly TradeColumnDefinition[],
  sortBy: TradeSortField,
  sortDir: TradeSortDirection,
  onSortChange?: (field: TradeSortField) => void,
) {
  return (
    <thead>
      <tr>
        {columns.map((col) => {
          const isActive = col.sortField === sortBy
          const ariaSort: 'ascending' | 'descending' | 'none' = isActive
            ? sortDir === 'ASC'
              ? 'ascending'
              : 'descending'
            : 'none'

          return (
            <th
              key={col.key}
              scope="col"
              className={`trades-table__th trades-table__th--${col.align}`}
              data-column={col.key}
              aria-sort={onSortChange ? ariaSort : undefined}
            >
              {onSortChange ? (
                <button
                  type="button"
                  className={`trades-sort-btn trades-sort-btn--${col.align}${
                    isActive ? ' trades-sort-btn--active' : ''
                  }`}
                  onClick={() => onSortChange(col.sortField)}
                >
                  <span>{col.label}</span>
                  {renderSortArrow(isActive, sortDir)}
                </button>
              ) : (
                col.label
              )}
            </th>
          )
        })}
        <th
          scope="col"
          className="trades-table__th trades-table__th--center trades-table__th--actions"
          data-column="actions"
        >
          ACTIONS
        </th>
      </tr>
    </thead>
  )
}

function renderDataCell(
  col: TradeColumnDefinition,
  trade: TradeListItem,
  currency: string | null,
  timezone: string,
) {
  switch (col.key) {
    case 'tradeNumber':
      return (
        <td key={col.key} className="trades-table__td trades-table__td--number" data-trade-cell="tradeNumber">
          {trade.tradeNumber}
        </td>
      )
    case 'instrument':
      return (
        <td key={col.key} className="trades-table__td trades-table__td--instrument" data-trade-cell="instrument">
          {trade.instrument}
        </td>
      )
    case 'tradeDate': {
      const text = formatTradeDate(trade.tradeDate, timezone)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--date${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="tradeDate"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'side':
      return (
        <td key={col.key} className="trades-table__td trades-table__td--center" data-trade-cell="side">
          <span className={`dash-trade-badge trades-side-badge ${getSideBadgeClass(trade.side)}`}>
            {trade.side}
          </span>
        </td>
      )
    case 'quantity':
      return (
        <td key={col.key} className="trades-table__td trades-table__td--num" data-trade-cell="quantity">
          {formatRatioDecimal(trade.quantity, 2)}
        </td>
      )
    case 'fees': {
      const text = formatCurrencyBalance(trade.fees, currency)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="fees"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'swapFee': {
      const text = formatCurrencyBalance(trade.swapFee, currency)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="swapFee"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'entryPrice': {
      const text = formatTradePrice(trade.entryPrice)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="entryPrice"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'exitPrice': {
      const text = formatTradePrice(trade.exitPrice)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="exitPrice"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'plannedRisk': {
      const text = formatCurrencyBalance(trade.plannedRisk, currency)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="plannedRisk"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'rMultiple': {
      const avgRr = formatAvgRiskReward(trade.rMultiple, trade.status)
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num trades-table__rr ${getAvgRrToneClass(avgRr.tone)}`}
          data-trade-cell="rMultiple"
          aria-label={avgRr.display === KPI_UNAVAILABLE ? 'Unavailable' : undefined}
        >
          {avgRr.display}
        </td>
      )
    }
    case 'netPnl': {
      const text = formatCurrencyDecimal(trade.netPnl, currency)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num trades-table__pnl ${getPnlToneClass(trade.netPnl)}`}
          data-trade-cell="netPnl"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'status':
      return (
        <td key={col.key} className="trades-table__td trades-table__td--center" data-trade-cell="status">
          <span className={`dash-trade-badge ${getStatusBadgeClass(trade.status)}`}>
            {trade.status}
          </span>
        </td>
      )
    case 'assetClass':
      return (
        <td key={col.key} className="trades-table__td" data-trade-cell="assetClass">
          <span className="dash-trade-type">{trade.assetClass}</span>
        </td>
      )
    case 'strategyName': {
      const text = trade.strategyName?.trim() || KPI_UNAVAILABLE
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="strategyName"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'grossPnl': {
      const text = formatCurrencyDecimal(trade.grossPnl, currency)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num trades-table__pnl ${getPnlToneClass(trade.grossPnl)}`}
          data-trade-cell="grossPnl"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'stopLoss': {
      const text = formatTradePrice(trade.stopLoss)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="stopLoss"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
    case 'takeProfit': {
      const text = formatTradePrice(trade.takeProfit)
      const unavailable = text === KPI_UNAVAILABLE
      return (
        <td
          key={col.key}
          className={`trades-table__td trades-table__td--num${unavailable ? ' trades-table__cell--muted' : ''}`}
          data-trade-cell="takeProfit"
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {text}
        </td>
      )
    }
  }
}

function renderTradeRow(
  trade: TradeListItem,
  columns: readonly TradeColumnDefinition[],
  currency: string | null,
  timezone: string,
  accountArchived: boolean,
  onViewTrade?: (tradeId: string) => void,
  onEditTrade?: (tradeId: string) => void,
) {
  const editDisabled = accountArchived || !onEditTrade
  const editTitle = accountArchived
    ? 'Archived accounts are read-only'
    : `Edit trade #${trade.tradeNumber}`

  return (
    <tr key={trade.id} className="trades-table__row" data-trade-id={trade.id}>
      {columns.map((col) => renderDataCell(col, trade, currency, timezone))}

      <td className="trades-table__td trades-table__td--actions" data-trade-cell="actions">
        <div className="trades-actions">
          <button
            type="button"
            className="trades-action-btn"
            disabled={!onViewTrade}
            aria-label={`View trade ${trade.tradeNumber}`}
            title={`View trade #${trade.tradeNumber}`}
            onClick={() => onViewTrade?.(trade.id)}
          >
            {ViewIcon}
          </button>
          <button
            type="button"
            className="trades-action-btn"
            disabled={editDisabled}
            aria-label={`Edit trade ${trade.tradeNumber}`}
            title={editTitle}
            onClick={() => {
              if (!accountArchived) {
                onEditTrade?.(trade.id)
              }
            }}
          >
            {EditIcon}
          </button>
        </div>
      </td>
    </tr>
  )
}

export const TradesTable: React.FC<TradesTableProps> = ({
  tradesState,
  currency,
  selectedAccountId,
  timezone,
  awaitingCustomDates = false,
  accountArchived = false,
  visibleColumns = DEFAULT_VISIBLE_TRADE_COLUMNS,
  sortBy = 'TRADE_NUMBER',
  sortDir = 'DESC',
  searchQuery = '',
  onSortChange,
  onViewTrade,
  onEditTrade,
  footer,
}) => {
  const { status, data } = resolveStatus(tradesState, selectedAccountId, awaitingCustomDates)
  const resolvedCurrency = data?.currency ?? currency ?? null
  const isArchived = data?.accountArchived ?? accountArchived
  const isLoading = status === 'loading'
  const columns = getVisibleColumnDefinitions(visibleColumns)
  const trimmedSearch = searchQuery.trim()

  return (
    <section
      className={`trades-card${isLoading ? ' trades-card--loading' : ''}`}
      data-trades-table-status={status}
      aria-label="Trades history table"
      aria-busy={isLoading}
    >
      {isLoading && (
        <div className="trades-scroll" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading trades</span>
          <table className="trades-table" aria-hidden="true">
            {renderTableHead(columns, sortBy, sortDir)}
            <tbody>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
                <tr key={rowIndex} className="trades-table__skeleton-row">
                  {columns.map((col) => (
                    <td key={col.key} className="trades-table__td">
                      <div
                        className={`trades-table__skeleton-bar${
                          col.key === 'tradeNumber' ? ' trades-table__skeleton-bar--compact' : ''
                        }`}
                      />
                    </td>
                  ))}
                  <td className="trades-table__td">
                    <div className="trades-table__skeleton-bar trades-table__skeleton-bar--compact" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {status === 'awaiting-custom' && (
        <div className="trades-state" role="status" aria-live="polite">
          <div className="trades-state__icon">{EmptyTableIcon}</div>
          <p className="trades-state__title">Select a custom date range</p>
          <p className="trades-state__message">
            Choose both start and end dates and click Apply to load trades for that period.
          </p>
        </div>
      )}

      {status === 'empty' && (
        <div className="trades-state" role="status" aria-live="polite">
          <div className="trades-state__icon">{EmptyTableIcon}</div>
          <p className="trades-state__title">No trades found</p>
          <p className="trades-state__message">
            {trimmedSearch
              ? `No trades match "${trimmedSearch}" for the selected account and date range.`
              : 'No trades match the selected trading account and date range.'}
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="trades-state trades-state--error" role="alert">
          <div className="trades-state__icon">{EmptyTableIcon}</div>
          <p className="trades-state__title">Unable to load trades</p>
          <p className="trades-state__message">
            {tradesState.error ?? 'Something went wrong while loading your trades.'}
          </p>
        </div>
      )}

      {status === 'idle' && (
        <div className="trades-state" role="status" aria-live="polite">
          <div className="trades-state__icon">{EmptyTableIcon}</div>
          <p className="trades-state__title">Waiting for data</p>
          <p className="trades-state__message">
            Your trading history will appear once your account loads.
          </p>
        </div>
      )}

      {status === 'ready' && data && (
        <div className="trades-scroll">
          <table className="trades-table" aria-label="Trades">
            {renderTableHead(columns, sortBy, sortDir, onSortChange)}
            <tbody>
              {data.trades.map((trade) =>
                renderTradeRow(
                  trade,
                  columns,
                  resolvedCurrency,
                  timezone,
                  isArchived,
                  onViewTrade,
                  onEditTrade,
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      {footer}
    </section>
  )
}
