import React, { useId } from 'react'
import {
  buildTradesPageRangeLabel,
  getPaginationItems,
  TRADES_PAGE_SIZE_OPTIONS,
} from '../../services/tradesOrchestrator.ts'

export interface TradesPaginationProps {
  page: number
  size: number
  rowCount: number
  totalElements: number
  totalPages: number
  disabled?: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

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

export const TradesPagination: React.FC<TradesPaginationProps> = ({
  page,
  size,
  rowCount,
  totalElements,
  totalPages,
  disabled = false,
  onPageChange,
  onPageSizeChange,
}) => {
  const selectId = useId()
  const safeTotalPages = Math.max(totalPages, 0)
  const isFirstPage = page <= 0
  const isLastPage = safeTotalPages === 0 || page >= safeTotalPages - 1
  const pageItems = getPaginationItems(page, safeTotalPages)
  const rangeLabel = buildTradesPageRangeLabel(page, size, rowCount, totalElements)

  return (
    <div className="trades-pagination" data-trades-pagination="true">
      <div className="trades-pagination__summary">
        <span className="trades-pagination__range">{rangeLabel}</span>
        {safeTotalPages > 0 && (
          <span className="trades-pagination__meta">
            Page {page + 1} of {safeTotalPages}
          </span>
        )}
      </div>

      <div className="trades-pagination__controls">
        <label htmlFor={selectId} className="dash-kpi-card__sr-only">
          Trades per page
        </label>
        <div className="trades-pagination__size-wrap">
          <select
            id={selectId}
            className="trades-pagination__size"
            value={size}
            disabled={disabled}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {TRADES_PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} per page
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
              width="13"
              height="13"
            >
              <path d="M5.5 7.5L10 12l4.5-4.5" />
            </svg>
          </span>
        </div>

        <nav className="trades-pagination__nav" aria-label="Trades pagination">
          <button
            type="button"
            className="trades-page-btn trades-page-btn--arrow"
            disabled={disabled || isFirstPage}
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
          >
            {PrevIcon}
          </button>

          {pageItems.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`ellipsis-${idx}`} className="trades-page-ellipsis" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className={`trades-page-btn${
                  item === page ? ' trades-page-btn--active' : ''
                }`}
                disabled={disabled}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item + 1}`}
                onClick={() => onPageChange(item)}
              >
                {item + 1}
              </button>
            ),
          )}

          <button
            type="button"
            className="trades-page-btn trades-page-btn--arrow"
            disabled={disabled || isLastPage}
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
          >
            {NextIcon}
          </button>
        </nav>
      </div>
    </div>
  )
}
