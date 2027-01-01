import React, { useId } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import {
  buildTradesPageRangeLabel,
  TRADES_PAGE_SIZE_OPTIONS,
  TRADES_SEARCH_MAX_LENGTH,
} from '../../services/tradesOrchestrator.ts'
import type { TradesPageResponse } from '../../types/trades.ts'
import { JournalTradeCard } from './JournalTradeCard.tsx'

export interface JournalTradeListProps {
  tradesState: ResourceState<TradesPageResponse>
  selectedAccountId: string | null
  selectedTradeId: string | null
  currency: string | null
  timezone: string
  searchInput: string
  searchQuery: string
  controlsDisabled?: boolean
  awaitingCustomDates?: boolean
  page: number
  size: number
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
  onSearchClear: () => void
  onSelectTrade: (tradeId: string) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onRetry?: () => void
}

type ListStatus = 'loading' | 'ready' | 'empty' | 'error' | 'awaiting-custom' | 'idle'

const SKELETON_CARD_COUNT = 6

function resolveListStatus(
  tradesState: ResourceState<TradesPageResponse>,
  selectedAccountId: string | null,
  awaitingCustomDates: boolean,
): { status: ListStatus; data: TradesPageResponse | null } {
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

function idsEqual(a: string | null, b: string): boolean {
  if (!a) return false
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

const SearchIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="16"
    height="16"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)

const ClearIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    width="14"
    height="14"
    aria-hidden="true"
  >
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)

const EmptyListIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 1 4 17.5v-11z" />
    <path d="M20 6.5A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 0 2.5-2.5v-11z" />
  </svg>
)

const PrevIcon = (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="14"
    height="14"
    aria-hidden="true"
  >
    <path d="M12.5 5L7.5 10l5 5" />
  </svg>
)

const NextIcon = (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="14"
    height="14"
    aria-hidden="true"
  >
    <path d="M7.5 5l5 5-5 5" />
  </svg>
)

export const JournalTradeList: React.FC<JournalTradeListProps> = ({
  tradesState,
  selectedAccountId,
  selectedTradeId,
  currency,
  timezone,
  searchInput,
  searchQuery,
  controlsDisabled = false,
  awaitingCustomDates = false,
  page,
  size,
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  onSelectTrade,
  onPageChange,
  onPageSizeChange,
  onRetry,
}) => {
  const searchInputId = useId()
  const pageSizeId = useId()
  const { status, data } = resolveListStatus(tradesState, selectedAccountId, awaitingCustomDates)
  const resolvedCurrency = data?.currency ?? currency ?? null
  const trimmedSearch = searchQuery.trim()
  const isLoading = status === 'loading'

  const showPagination = !awaitingCustomDates && data !== null
  const safeTotalPages = data ? Math.max(data.totalPages, 0) : 0
  const isFirstPage = page <= 0
  const isLastPage = safeTotalPages === 0 || page >= safeTotalPages - 1
  const rangeLabel = data
    ? buildTradesPageRangeLabel(data.page, data.size, data.trades.length, data.totalElements)
    : ''

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSearchSubmit()
  }

  return (
    <section
      className="journal-panel journal-list"
      aria-label="Journal trades list"
      data-journal-list-status={status}
      aria-busy={isLoading}
    >
      <div className="journal-list__header">
        <form className="trades-search journal-search" onSubmit={handleFormSubmit} role="search">
          <label htmlFor={searchInputId} className="dash-kpi-card__sr-only">
            Search trades by instrument or trade number
          </label>
          <span className="trades-search__icon">{SearchIcon}</span>
          <input
            id={searchInputId}
            type="search"
            className="trades-search__input journal-search__input"
            value={searchInput}
            maxLength={TRADES_SEARCH_MAX_LENGTH}
            disabled={controlsDisabled}
            placeholder="Search instrument or #38..."
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchInput.length > 0 && !controlsDisabled && (
            <button
              type="button"
              className="trades-search__clear"
              aria-label="Clear search"
              onClick={onSearchClear}
            >
              {ClearIcon}
            </button>
          )}
        </form>
      </div>

      <div className="journal-list__scroll">
        {status === 'loading' && (
          <div className="journal-list__items" role="status" aria-live="polite">
            <span className="dash-kpi-card__sr-only">Loading trades</span>
            {Array.from({ length: SKELETON_CARD_COUNT }, (_, idx) => (
              <div key={idx} className="journal-card-skeleton" aria-hidden="true">
                <div className="journal-card-skeleton__row">
                  <div className="trades-table__skeleton-bar journal-card-skeleton__title" />
                  <div className="trades-table__skeleton-bar trades-table__skeleton-bar--compact" />
                </div>
                <div className="trades-table__skeleton-bar journal-card-skeleton__date" />
                <div className="journal-card-skeleton__row">
                  <div className="trades-table__skeleton-bar journal-card-skeleton__metric" />
                  <div className="trades-table__skeleton-bar journal-card-skeleton__metric" />
                </div>
              </div>
            ))}
          </div>
        )}

        {status === 'awaiting-custom' && (
          <div className="journal-list__state" role="status" aria-live="polite">
            <div className="journal-list__state-icon">{EmptyListIcon}</div>
            <p className="journal-list__state-title">Select custom dates</p>
            <p className="journal-list__state-message">
              Choose From and To dates above and click Apply to load trades.
            </p>
          </div>
        )}

        {status === 'empty' && (
          <div className="journal-list__state" role="status" aria-live="polite">
            <div className="journal-list__state-icon">{EmptyListIcon}</div>
            <p className="journal-list__state-title">No trades found</p>
            <p className="journal-list__state-message">
              {trimmedSearch
                ? `No trades match "${trimmedSearch}" for the selected filters.`
                : 'No trades match the selected account and date range.'}
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="journal-list__state journal-list__state--error" role="alert">
            <div className="journal-list__state-icon">{EmptyListIcon}</div>
            <p className="journal-list__state-title">Unable to load trades</p>
            <p className="journal-list__state-message">
              {tradesState.error ?? 'Something went wrong while loading trades.'}
            </p>
            {onRetry && (
              <button type="button" className="dash-btn dash-btn--ghost" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        )}

        {status === 'idle' && (
          <div className="journal-list__state" role="status" aria-live="polite">
            <div className="journal-list__state-icon">{EmptyListIcon}</div>
            <p className="journal-list__state-title">Waiting for account</p>
            <p className="journal-list__state-message">
              Your trades will appear once a trading account loads.
            </p>
          </div>
        )}

        {status === 'ready' && data && (
          <div className="journal-list__items" role="list" aria-label="Trades">
            {data.trades.map((trade) => (
              <div key={trade.id} role="listitem" className="journal-list__item">
                <JournalTradeCard
                  trade={trade}
                  currency={resolvedCurrency}
                  timezone={timezone}
                  isSelected={idsEqual(selectedTradeId, trade.id)}
                  onSelect={onSelectTrade}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {showPagination && data && (
        <div className="journal-pagination" data-journal-pagination="true">
          <div className="journal-pagination__top">
            <span className="journal-pagination__range">{rangeLabel}</span>
            <div className="trades-pagination__size-wrap">
              <label htmlFor={pageSizeId} className="dash-kpi-card__sr-only">
                Trades per page
              </label>
              <select
                id={pageSizeId}
                className="trades-pagination__size journal-pagination__size"
                value={size}
                disabled={isLoading || controlsDisabled}
                onChange={(event) => onPageSizeChange(Number(event.target.value))}
              >
                {TRADES_PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} / page
                  </option>
                ))}
              </select>
              <span className="trades-pagination__size-chevron" aria-hidden="true">
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  width="12"
                  height="12"
                >
                  <path d="M5.5 7.5L10 12l4.5-4.5" />
                </svg>
              </span>
            </div>
          </div>

          {safeTotalPages > 1 && (
            <nav className="journal-pagination__nav" aria-label="Journal trades pagination">
              <button
                type="button"
                className="trades-page-btn trades-page-btn--arrow"
                disabled={isLoading || controlsDisabled || isFirstPage}
                aria-label="Previous page"
                onClick={() => onPageChange(page - 1)}
              >
                {PrevIcon}
              </button>
              <span className="journal-pagination__meta">
                Page {page + 1} of {safeTotalPages}
              </span>
              <button
                type="button"
                className="trades-page-btn trades-page-btn--arrow"
                disabled={isLoading || controlsDisabled || isLastPage}
                aria-label="Next page"
                onClick={() => onPageChange(page + 1)}
              >
                {NextIcon}
              </button>
            </nav>
          )}
        </div>
      )}
    </section>
  )
}
