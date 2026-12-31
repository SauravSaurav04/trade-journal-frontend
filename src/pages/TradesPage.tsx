import React, { useCallback, useRef, useState } from 'react'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { TradeEditModal } from '../components/trades/TradeEditModal.tsx'
import { TradesHeader } from '../components/trades/TradesHeader.tsx'
import { TradesPagination } from '../components/trades/TradesPagination.tsx'
import { TradesTable } from '../components/trades/TradesTable.tsx'
import { TradesToolbar } from '../components/trades/TradesToolbar.tsx'
import {
  createDefaultVisibleColumns,
  toggleVisibleColumn,
  type TradeDataColumnKey,
} from '../constants/tradeColumns.ts'
import { useTradesData } from '../hooks/useTradesData.ts'
import { tradesApi } from '../services/tradesApi.ts'
import type { TradesViewSnapshot } from '../services/tradesOrchestrator.ts'
import type { UserResponse } from '../types/auth.ts'
import type { TradeDetailResponse } from '../types/trades.ts'

export interface TradesPageSnapshot extends TradesViewSnapshot {
  visibleColumns: TradeDataColumnKey[]
}

export interface TradesPageProps {
  user: UserResponse | null
  onNavigate?: (route: AppWorkspaceRoute) => void
  onViewTradeDetails?: (tradeId: string) => void
  initialSnapshot?: TradesPageSnapshot | null
  onSnapshotChange?: (snapshot: TradesPageSnapshot) => void
}

interface FeedbackBanner {
  tone: 'success' | 'error'
  message: string
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

function buildFallbackCsvFilename(accountName: string | undefined): string {
  const slug = (accountName ?? 'account')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const dateStamp = new Date().toISOString().slice(0, 10)
  return `trades-${slug || 'account'}-${dateStamp}.csv`
}

export const TradesPage: React.FC<TradesPageProps> = ({
  user,
  onNavigate,
  onViewTradeDetails,
  initialSnapshot,
  onSnapshotChange,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState<TradeDataColumnKey[]>(() =>
    initialSnapshot?.visibleColumns?.length
      ? [...initialSnapshot.visibleColumns]
      : createDefaultVisibleColumns(),
  )
  const [editingTradeId, setEditingTradeId] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null)
  const exportingRef = useRef(false)
  const trades = useTradesData(initialSnapshot)

  const handleToggleColumn = useCallback((key: TradeDataColumnKey) => {
    setVisibleColumns((prev) => toggleVisibleColumn(prev, key))
  }, [])

  const handleResetColumns = useCallback(() => {
    setVisibleColumns(createDefaultVisibleColumns())
  }, [])

  const handleViewTrade = useCallback(
    (tradeId: string) => {
      setEditingTradeId(null)
      onSnapshotChange?.({
        selectedAccountId: trades.selectedAccountId,
        dateRange: trades.dateRange,
        timezone: trades.timezone,
        appliedCustomRange: trades.appliedCustomRange,
        search: trades.search,
        sortBy: trades.sortBy,
        sortDir: trades.sortDir,
        page: trades.page,
        size: trades.size,
        visibleColumns,
      })
      onViewTradeDetails?.(tradeId)
    },
    [
      onSnapshotChange,
      onViewTradeDetails,
      trades.appliedCustomRange,
      trades.dateRange,
      trades.page,
      trades.search,
      trades.selectedAccountId,
      trades.size,
      trades.sortBy,
      trades.sortDir,
      trades.timezone,
      visibleColumns,
    ],
  )

  const handleEditTrade = useCallback(
    (tradeId: string) => {
      if (trades.selectedAccount?.archived) {
        setFeedback({
          tone: 'error',
          message: 'Archived trading accounts are read-only and cannot be edited.',
        })
        return
      }
      setEditingTradeId(tradeId)
    },
    [trades.selectedAccount?.archived],
  )

  const handleTradeSaved = useCallback(
    (updated: TradeDetailResponse) => {
      setEditingTradeId(null)
      setFeedback({
        tone: 'success',
        message: `Trade #${updated.tradeNumber} (${updated.instrument}) updated successfully.`,
      })
      // Refresh the current page while preserving search, filters, sort, page, size, and columns.
      trades.refresh()
    },
    [trades],
  )

  const awaitingCustomDates = trades.dateRange === 'CUSTOM' && !trades.appliedCustomRange

  const handleExportCsv = useCallback(async () => {
    if (!trades.selectedAccountId || awaitingCustomDates || exportingRef.current) {
      return
    }
    exportingRef.current = true
    setIsExporting(true)
    setFeedback(null)

    const trimmedSearch = trades.search.trim()
    const result = await tradesApi.exportTradesCsv({
      accountId: trades.selectedAccountId,
      dateRange: trades.dateRange,
      timezone: trades.timezone,
      fromDate: trades.dateRange === 'CUSTOM' ? trades.appliedCustomRange?.fromDate : undefined,
      toDate: trades.dateRange === 'CUSTOM' ? trades.appliedCustomRange?.toDate : undefined,
      search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
      sortBy: trades.sortBy,
      sortDir: trades.sortDir,
    })

    exportingRef.current = false
    setIsExporting(false)

    if (!result.ok) {
      if (result.code === 'ABORTED') {
        return
      }
      setFeedback({
        tone: 'error',
        message: result.message || 'Unable to export CSV right now. Please try again.',
      })
      return
    }

    const filename = result.data.filename ?? buildFallbackCsvFilename(trades.selectedAccount?.name)
    triggerBlobDownload(result.data.blob, filename)
    setFeedback({
      tone: 'success',
      message: `Exported trades to ${filename}.`,
    })
  }, [
    awaitingCustomDates,
    trades.appliedCustomRange,
    trades.dateRange,
    trades.search,
    trades.selectedAccount?.name,
    trades.selectedAccountId,
    trades.sortBy,
    trades.sortDir,
    trades.timezone,
  ])

  const noAccounts = trades.accountsStatus === 'success' && trades.accounts.length === 0
  const showTable =
    trades.accountsStatus === 'loading' ||
    (trades.accountsStatus === 'success' && trades.selectedAccountId !== null)
  const controlsDisabled =
    trades.accountsStatus !== 'success' || trades.selectedAccountId === null
  const activeCurrency = trades.selectedAccount?.currency ?? trades.trades.data?.currency ?? null

  const pageData =
    trades.trades.data && trades.trades.data.accountId === trades.selectedAccountId
      ? trades.trades.data
      : null

  const showPagination = showTable && !awaitingCustomDates && pageData !== null
  const paginationDisabled = trades.trades.status === 'loading'

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="trades"
        onNavigate={onNavigate}
      />

      <div className="dash-main">
        <TradesHeader
          user={user}
          accounts={trades.accounts}
          accountsStatus={trades.accountsStatus}
          selectedAccountId={trades.selectedAccountId}
          dateRange={trades.dateRange}
          timezone={trades.timezone}
          appliedCustomRange={trades.appliedCustomRange}
          customDateError={trades.customDateError}
          onSelectAccount={trades.selectAccount}
          onDateRangeChange={trades.setDateRange}
          onApplyCustomRange={trades.applyCustomDateRange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="dash-content trades-content" aria-label="Trades list">
          {trades.accountsStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error" role="alert">
              <h2 className="dash-state-card__title">Unable to load trading accounts</h2>
              <p className="dash-state-card__message">
                {trades.accountsError ??
                  'Something went wrong while loading your trading accounts. Please try again.'}
              </p>
              <button type="button" className="dash-btn dash-btn--gold" onClick={trades.refresh}>
                Retry
              </button>
            </section>
          )}

          {noAccounts && (
            <section className="dash-state-card" aria-live="polite">
              <h2 className="dash-state-card__title">No trading accounts yet</h2>
              <p className="dash-state-card__message">
                No trading accounts are associated with your profile yet. Once an account is
                created, your trades will appear here.
              </p>
              <button type="button" className="dash-btn dash-btn--ghost" onClick={trades.refresh}>
                Refresh Accounts
              </button>
            </section>
          )}

          {trades.selectedAccount?.archived && (
            <div className="dash-banner dash-banner--info" role="status">
              This trading account is archived and read-only. You can view and export historical
              trades, but editing is disabled.
            </div>
          )}

          {feedback && (
            <div
              className={`dash-banner ${
                feedback.tone === 'success' ? 'trades-banner--success' : 'dash-banner--error'
              }`}
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              <span>{feedback.message}</span>
              <button
                type="button"
                className="trades-banner__dismiss"
                aria-label="Dismiss notification"
                onClick={() => setFeedback(null)}
              >
                ×
              </button>
            </div>
          )}

          {trades.trades.status === 'error' && showTable && (
            <div className="dash-banner dash-banner--error" role="alert">
              <div className="dash-banner__body">
                <p className="dash-banner__title">Unable to load trades</p>
                <p className="trades-banner__text">{trades.trades.error}</p>
              </div>
              <button type="button" className="dash-btn dash-btn--ghost" onClick={trades.refresh}>
                Retry
              </button>
            </div>
          )}

          {showTable && (
            <>
              <TradesToolbar
                searchInput={trades.searchInput}
                visibleColumns={visibleColumns}
                disabled={controlsDisabled}
                isExporting={isExporting}
                exportDisabled={awaitingCustomDates}
                onSearchChange={trades.handleSearchInputChange}
                onSearchSubmit={trades.submitSearchImmediately}
                onSearchClear={trades.clearSearch}
                onToggleColumn={handleToggleColumn}
                onResetColumns={handleResetColumns}
                onExportCsv={handleExportCsv}
              />

              <TradesTable
                tradesState={trades.trades}
                currency={activeCurrency}
                selectedAccountId={trades.selectedAccountId}
                timezone={trades.timezone}
                awaitingCustomDates={awaitingCustomDates}
                accountArchived={trades.selectedAccount?.archived ?? false}
                visibleColumns={visibleColumns}
                sortBy={trades.sortBy}
                sortDir={trades.sortDir}
                searchQuery={trades.search}
                onSortChange={trades.toggleSort}
                onViewTrade={handleViewTrade}
                onEditTrade={handleEditTrade}
                footer={
                  showPagination ? (
                    <TradesPagination
                      page={pageData.page}
                      size={pageData.size}
                      rowCount={pageData.trades.length}
                      totalElements={pageData.totalElements}
                      totalPages={pageData.totalPages}
                      disabled={paginationDisabled}
                      onPageChange={trades.setPage}
                      onPageSizeChange={trades.setPageSize}
                    />
                  ) : undefined
                }
              />
            </>
          )}
        </main>
      </div>

      {editingTradeId && (
        <TradeEditModal
          tradeId={editingTradeId}
          onClose={() => setEditingTradeId(null)}
          onSaved={handleTradeSaved}
        />
      )}
    </div>
  )
}
