import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AccountSelector } from '../components/dashboard/AccountSelector.tsx'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { DateRangeSelector } from '../components/dashboard/DateRangeSelector.tsx'
import { JournalReviewPanel } from '../components/journal/JournalReviewPanel.tsx'
import { JournalTradeContent } from '../components/journal/JournalTradeContent.tsx'
import { JournalTradeList } from '../components/journal/JournalTradeList.tsx'
import { useTradesData } from '../hooks/useTradesData.ts'
import { tradesApi } from '../services/tradesApi.ts'
import type { TradesOrchestratorState, TradesViewSnapshot } from '../services/tradesOrchestrator.ts'
import type { UserResponse } from '../types/auth.ts'
import { isValidTradeId } from '../utils/authRoute.ts'
import { buildFallbackCsvFilename, triggerBlobDownload } from '../utils/csvDownload.ts'
import {
  resolveAdjacentTradeIds,
  resolveDefaultJournalTradeId,
} from '../utils/journalSelection.ts'

export interface JournalPageProps {
  user: UserResponse | null
  selectedTradeId: string | null
  initialSnapshot?: TradesViewSnapshot | null
  onSnapshotChange?: (snapshot: TradesViewSnapshot) => void
  onNavigate?: (route: AppWorkspaceRoute) => void
  onSelectTrade?: (tradeId: string, options?: { replace?: boolean }) => void
  onEditJournal?: (tradeId: string) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: Partial<Pick<
    TradesOrchestratorState,
    | 'accountsStatus'
    | 'accounts'
    | 'accountsError'
    | 'selectedAccountId'
    | 'dateRange'
    | 'timezone'
    | 'appliedCustomRange'
    | 'customDateError'
    | 'search'
    | 'page'
    | 'size'
    | 'trades'
  >>
}

function getUserDisplayName(user: UserResponse | null): string | null {
  if (!user) return null
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
  return fullName || user.email?.trim() || null
}

function getUserInitials(user: UserResponse | null): string {
  if (!user) return 'SE'
  const first = user.firstName?.trim().charAt(0) ?? ''
  const last = user.lastName?.trim().charAt(0) ?? ''
  const combined = `${first}${last}`.toUpperCase()
  if (combined) return combined
  return user.email?.trim().charAt(0).toUpperCase() || 'SE'
}

export const JournalPage: React.FC<JournalPageProps> = ({
  user,
  selectedTradeId,
  initialSnapshot,
  onSnapshotChange,
  onNavigate,
  onSelectTrade,
  onEditJournal,
  initialState,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportFeedback, setExportFeedback] = useState<{
    tone: 'success' | 'error'
    message: string
  } | null>(null)
  const exportingRef = useRef(false)
  const trades = useTradesData(initialSnapshot)

  // Support optional preloaded state for deterministic SSR rendering in tests.
  const accountsStatus = initialState?.accountsStatus ?? trades.accountsStatus
  const accounts = initialState?.accounts ?? trades.accounts
  const accountsError = initialState?.accountsError ?? trades.accountsError
  const selectedAccountId =
    initialState && 'selectedAccountId' in initialState
      ? (initialState.selectedAccountId ?? null)
      : trades.selectedAccountId
  const dateRange = initialState?.dateRange ?? trades.dateRange
  const timezone = initialState?.timezone ?? trades.timezone
  const appliedCustomRange =
    initialState && 'appliedCustomRange' in initialState
      ? (initialState.appliedCustomRange ?? null)
      : trades.appliedCustomRange
  const customDateError =
    initialState && 'customDateError' in initialState
      ? (initialState.customDateError ?? null)
      : trades.customDateError
  const search = initialState?.search ?? trades.search
  const searchInput = initialState?.search !== undefined ? initialState.search : trades.searchInput
  const page = initialState?.page ?? trades.page
  const size = initialState?.size ?? trades.size
  const tradesState = initialState?.trades ?? trades.trades

  const selectedAccount =
    selectedAccountId
      ? accounts.find((account) => account.id === selectedAccountId) ?? null
      : null

  const awaitingCustomDates = dateRange === 'CUSTOM' && !appliedCustomRange
  const controlsDisabled = accountsStatus !== 'success' || selectedAccountId === null
  const noAccounts = accountsStatus === 'success' && accounts.length === 0
  const showWorkspace =
    accountsStatus === 'loading' || (accountsStatus === 'success' && selectedAccountId !== null)

  const pageData =
    tradesState.status === 'success' &&
    tradesState.data &&
    tradesState.data.accountId === selectedAccountId
      ? tradesState.data
      : null

  const activeCurrency = selectedAccount?.currency ?? pageData?.currency ?? null

  // Persist current Journal filter/list snapshot when switching trades or navigating.
  useEffect(() => {
    if (!onSnapshotChange || initialState) {
      return
    }
    onSnapshotChange({
      selectedAccountId: trades.selectedAccountId,
      dateRange: trades.dateRange,
      timezone: trades.timezone,
      appliedCustomRange: trades.appliedCustomRange,
      search: trades.search,
      sortBy: trades.sortBy,
      sortDir: trades.sortDir,
      page: trades.page,
      size: trades.size,
    })
  }, [
    initialState,
    onSnapshotChange,
    trades.appliedCustomRange,
    trades.dateRange,
    trades.page,
    trades.search,
    trades.selectedAccountId,
    trades.size,
    trades.sortBy,
    trades.sortDir,
    trades.timezone,
  ])

  // Auto-select the first trade when landing on /journal with available trades.
  const defaultTradeId = resolveDefaultJournalTradeId({
    selectedTradeId,
    awaitingCustomDates,
    tradesStatus: tradesState.status,
    pageData,
  })

  useEffect(() => {
    if (defaultTradeId && onSelectTrade && !initialState) {
      onSelectTrade(defaultTradeId, { replace: true })
    }
  }, [defaultTradeId, onSelectTrade, initialState])

  const handleSelectTrade = useCallback(
    (tradeId: string) => {
      if (!isValidTradeId(tradeId)) {
        return
      }
      if (selectedTradeId && selectedTradeId.trim().toLowerCase() === tradeId.trim().toLowerCase()) {
        return
      }
      onSelectTrade?.(tradeId)
    },
    [onSelectTrade, selectedTradeId],
  )

  // Reuses existing tradesApi.exportTradesCsv endpoint which exports ALL matching
  // filtered trades across pagination using active account, date range, search & sort.
  const handleExportCsv = useCallback(async () => {
    if (!selectedAccountId || awaitingCustomDates || exportingRef.current) {
      return
    }
    exportingRef.current = true
    setIsExporting(true)
    setExportFeedback(null)

    const trimmedSearch = search.trim()
    const result = await tradesApi.exportTradesCsv({
      accountId: selectedAccountId,
      dateRange,
      timezone,
      fromDate: dateRange === 'CUSTOM' ? appliedCustomRange?.fromDate : undefined,
      toDate: dateRange === 'CUSTOM' ? appliedCustomRange?.toDate : undefined,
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
      setExportFeedback({
        tone: 'error',
        message: result.message || 'Unable to export CSV right now. Please try again.',
      })
      return
    }

    const filename = result.data.filename ?? buildFallbackCsvFilename(selectedAccount?.name)
    triggerBlobDownload(result.data.blob, filename)
    setExportFeedback({
      tone: 'success',
      message: `Exported trades to ${filename}.`,
    })
  }, [
    appliedCustomRange?.fromDate,
    appliedCustomRange?.toDate,
    awaitingCustomDates,
    dateRange,
    search,
    selectedAccount?.name,
    selectedAccountId,
    timezone,
    trades.sortBy,
    trades.sortDir,
  ])

  const displayName = getUserDisplayName(user)
  const initials = getUserInitials(user)
  const hasExplicitTradeId = selectedTradeId !== null && selectedTradeId.trim() !== ''
  const hasInvalidTradeId = hasExplicitTradeId && !isValidTradeId(selectedTradeId)
  const canEditJournal =
    hasExplicitTradeId &&
    !hasInvalidTradeId &&
    !selectedAccount?.archived &&
    Boolean(onEditJournal)
  const editDisabledReason = selectedAccount?.archived
    ? 'Archived accounts are read-only'
    : 'Select a valid trade to edit'
  const { prevTradeId, nextTradeId } =
    hasExplicitTradeId && !hasInvalidTradeId && pageData
      ? resolveAdjacentTradeIds(pageData.trades, selectedTradeId)
      : { prevTradeId: null, nextTradeId: null }

  return (
    <div className="dash-shell journal-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="journal"
        onNavigate={onNavigate}
      />

      <div className="dash-main journal-main">
        <header className="dash-header journal-header">
          <div className="dash-header__bar">
            <div className="dash-header__intro">
              <button
                type="button"
                className="dash-menu-toggle"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>

              <div className="dash-header__heading">
                <h1 className="dash-header__title">Journal</h1>
                <p className="dash-header__date">
                  Review your trades, setups, and execution notes.
                </p>
              </div>
            </div>

            <div className="dash-header__controls journal-header__controls">
              <AccountSelector
                accounts={accounts}
                selectedAccountId={selectedAccountId}
                status={accountsStatus}
                onSelectAccount={trades.selectAccount}
              />

              <DateRangeSelector
                dateRange={dateRange}
                timezone={timezone}
                appliedCustomRange={appliedCustomRange}
                customDateError={customDateError}
                disabled={controlsDisabled}
                onDateRangeChange={trades.setDateRange}
                onApplyCustomRange={trades.applyCustomDateRange}
              />
            </div>

            <div className="dash-profile" aria-label="Authenticated user profile">
              <div className="dash-profile__meta">
                {displayName && <span className="dash-profile__name">{displayName}</span>}
                {user?.email && displayName !== user.email && (
                  <span className="dash-profile__email">{user.email}</span>
                )}
              </div>
              <div className="dash-profile__avatar" aria-hidden="true">
                {initials}
              </div>
            </div>
          </div>
        </header>

        <main className="journal-content" aria-label="Trading journal">
          {accountsStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error" role="alert">
              <h2 className="dash-state-card__title">Unable to load trading accounts</h2>
              <p className="dash-state-card__message">
                {accountsError ??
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
                created, your journal trades will appear here.
              </p>
              <button type="button" className="dash-btn dash-btn--ghost" onClick={trades.refresh}>
                Refresh Accounts
              </button>
            </section>
          )}

          {selectedAccount?.archived && (
            <div className="dash-banner dash-banner--info journal-banner" role="status">
              This trading account is archived and read-only. You can review historical trades, but
              editing is disabled.
            </div>
          )}

          {showWorkspace && (
            <div className="journal-workspace" data-journal-workspace="true">
              {/* Left Column: Search + Trade List */}
              <aside className="journal-col journal-col--list" aria-label="Trades list column">
                <JournalTradeList
                  tradesState={tradesState}
                  selectedAccountId={selectedAccountId}
                  selectedTradeId={selectedTradeId}
                  currency={activeCurrency}
                  timezone={timezone}
                  searchInput={searchInput}
                  searchQuery={search}
                  controlsDisabled={controlsDisabled}
                  awaitingCustomDates={awaitingCustomDates}
                  page={page}
                  size={size}
                  onSearchChange={trades.handleSearchInputChange}
                  onSearchSubmit={trades.submitSearchImmediately}
                  onSearchClear={trades.clearSearch}
                  onSelectTrade={handleSelectTrade}
                  onPageChange={trades.setPage}
                  onPageSizeChange={trades.setPageSize}
                  onRetry={trades.refresh}
                />
              </aside>

              {/* Center Column: Trade Details & Read-Only Screenshot Viewer */}
              <section
                className="journal-col journal-col--detail"
                aria-label="Trade details"
                data-journal-center="true"
              >
                {hasInvalidTradeId ? (
                  <div className="journal-panel journal-placeholder">
                    <div className="journal-placeholder__body" role="alert">
                      <span className="journal-placeholder__eyebrow">Invalid Selection</span>
                      <h2 className="journal-placeholder__title">Invalid trade ID</h2>
                      <p className="journal-placeholder__text">
                        The requested trade ID is not a valid UUID. Select a trade from the list on
                        the left to continue.
                      </p>
                    </div>
                  </div>
                ) : hasExplicitTradeId && selectedTradeId ? (
                  <JournalTradeContent
                    key={selectedTradeId.trim().toLowerCase()}
                    tradeId={selectedTradeId}
                    timezone={timezone}
                    prevTradeId={prevTradeId}
                    nextTradeId={nextTradeId}
                    onPrevTrade={prevTradeId ? () => handleSelectTrade(prevTradeId) : undefined}
                    onNextTrade={nextTradeId ? () => handleSelectTrade(nextTradeId) : undefined}
                  />
                ) : !awaitingCustomDates && pageData && pageData.trades.length === 0 ? (
                  <div className="journal-panel journal-placeholder">
                    <div className="journal-placeholder__body" role="status">
                      <span className="journal-placeholder__eyebrow">No Trade Selected</span>
                      <h2 className="journal-placeholder__title">No trades to display</h2>
                      <p className="journal-placeholder__text">
                        Adjust your search, trading account, or date range filters to view trades in
                        the journal.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="journal-panel journal-placeholder">
                    <div className="journal-placeholder__body" role="status">
                      <span className="journal-placeholder__eyebrow">Loading</span>
                      <h2 className="journal-placeholder__title">Preparing trade details</h2>
                      <p className="journal-placeholder__text">
                        Select a trade from the list on the left to review its details and
                        screenshots.
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* Right Column: Review Cards & Journal Actions */}
              <aside className="journal-col journal-col--review" aria-label="Trade review and actions">
                <JournalReviewPanel
                  exportDisabled={controlsDisabled || awaitingCustomDates}
                  isExporting={isExporting}
                  editDisabled={!canEditJournal}
                  editDisabledReason={editDisabledReason}
                  feedback={exportFeedback}
                  onDismissFeedback={() => setExportFeedback(null)}
                  onExportCsv={() => void handleExportCsv()}
                  onEditJournal={
                    canEditJournal && selectedTradeId
                      ? () => onEditJournal?.(selectedTradeId)
                      : undefined
                  }
                />
              </aside>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
