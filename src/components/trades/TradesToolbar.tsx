import React, { useEffect, useId, useRef, useState } from 'react'
import {
  TRADE_COLUMN_DEFINITIONS,
  type TradeDataColumnKey,
} from '../../constants/tradeColumns.ts'
import { TRADES_SEARCH_MAX_LENGTH } from '../../services/tradesOrchestrator.ts'

export interface TradesToolbarProps {
  searchInput: string
  visibleColumns: readonly TradeDataColumnKey[]
  disabled?: boolean
  isExporting?: boolean
  exportDisabled?: boolean
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
  onSearchClear: () => void
  onToggleColumn: (key: TradeDataColumnKey) => void
  onResetColumns: () => void
  onExportCsv?: () => void
}

const SearchIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="17"
    height="17"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)

const ColumnsIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="16"
    height="16"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16M15 4v16M3 10h18" />
  </svg>
)

const ChevronDownIcon = (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="14"
    height="14"
    aria-hidden="true"
  >
    <path d="M5.5 7.5L10 12l4.5-4.5" />
  </svg>
)

const DownloadIcon = (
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
    <path d="M12 3v12" />
    <path d="M7 10l5 5 5-5" />
    <path d="M4 19h16" />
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

export const TradesToolbar: React.FC<TradesToolbarProps> = ({
  searchInput,
  visibleColumns,
  disabled = false,
  isExporting = false,
  exportDisabled = false,
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  onToggleColumn,
  onResetColumns,
  onExportCsv,
}) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuContainerRef = useRef<HTMLDivElement | null>(null)
  const searchInputId = useId()
  const menuId = useId()

  const activeSet = new Set(visibleColumns)
  const defaultColumns = TRADE_COLUMN_DEFINITIONS.filter((col) => !col.optional)
  const optionalColumns = TRADE_COLUMN_DEFINITIONS.filter((col) => col.optional)

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSearchSubmit()
  }

  return (
    <div className="trades-toolbar" role="region" aria-label="Trades controls">
      <div className="trades-toolbar__left">
        <form className="trades-search" onSubmit={handleFormSubmit} role="search">
          <label htmlFor={searchInputId} className="dash-kpi-card__sr-only">
            Search trades by instrument or trade number
          </label>
          <span className="trades-search__icon">{SearchIcon}</span>
          <input
            id={searchInputId}
            type="search"
            className="trades-search__input"
            value={searchInput}
            maxLength={TRADES_SEARCH_MAX_LENGTH}
            disabled={disabled}
            placeholder="Search trades (e.g. EURUSD, #38)..."
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchInput.length > 0 && !disabled && (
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

        <div className="trades-columns" ref={menuContainerRef}>
          <button
            type="button"
            className={`trades-columns__btn${menuOpen ? ' trades-columns__btn--open' : ''}`}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-haspopup="true"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="trades-columns__btn-icon">{ColumnsIcon}</span>
            <span>Columns</span>
            <span className="trades-columns__chevron">{ChevronDownIcon}</span>
          </button>

          {menuOpen && (
            <div
              id={menuId}
              className="trades-columns__popover"
              role="group"
              aria-label="Toggle table columns"
            >
              <div className="trades-columns__header">
                <span className="trades-columns__title">Columns</span>
                <button
                  type="button"
                  className="trades-columns__reset"
                  onClick={onResetColumns}
                >
                  Reset defaults
                </button>
              </div>

              <div className="trades-columns__section">
                <span className="trades-columns__section-label">Default Columns</span>
                {defaultColumns.map((col) => {
                  const checked = activeSet.has(col.key)
                  const lockLast = checked && activeSet.size <= 1
                  return (
                    <label
                      key={col.key}
                      className={`trades-columns__option${
                        lockLast ? ' trades-columns__option--locked' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="trades-columns__checkbox"
                        checked={checked}
                        disabled={lockLast}
                        onChange={() => onToggleColumn(col.key)}
                      />
                      <span>{col.menuLabel}</span>
                    </label>
                  )
                })}
              </div>

              <div className="trades-columns__divider" />

              <div className="trades-columns__section">
                <span className="trades-columns__section-label">Optional Columns</span>
                {optionalColumns.map((col) => {
                  const checked = activeSet.has(col.key)
                  const lockLast = checked && activeSet.size <= 1
                  return (
                    <label
                      key={col.key}
                      className={`trades-columns__option${
                        lockLast ? ' trades-columns__option--locked' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="trades-columns__checkbox"
                        checked={checked}
                        disabled={lockLast}
                        onChange={() => onToggleColumn(col.key)}
                      />
                      <span>{col.menuLabel}</span>
                    </label>
                  )
                })}
              </div>

              <p className="trades-columns__hint">Actions column is always visible.</p>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        className="trades-export-btn"
        disabled={disabled || exportDisabled || isExporting || !onExportCsv}
        aria-busy={isExporting || undefined}
        title={isExporting ? 'Exporting CSV...' : 'Export matching trades as CSV'}
        onClick={() => onExportCsv?.()}
      >
        {DownloadIcon}
        <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
      </button>
    </div>
  )
}
