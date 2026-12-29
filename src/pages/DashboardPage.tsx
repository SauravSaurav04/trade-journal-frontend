import React, { useState } from 'react'
import { DashboardHeader } from '../components/dashboard/DashboardHeader.tsx'
import { DashboardKpiCards } from '../components/dashboard/DashboardKpiCards.tsx'
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar.tsx'
import { PerformanceSummaryCard } from '../components/dashboard/PerformanceSummaryCard.tsx'
import { PnlCurveCard } from '../components/dashboard/PnlCurveCard.tsx'
import { TradeOutcomesCard } from '../components/dashboard/TradeOutcomesCard.tsx'
import { useDashboardData } from '../hooks/useDashboardData.ts'
import type { ResourceStatus } from '../services/dashboardOrchestrator.ts'
import type { UserResponse } from '../types/auth.ts'

export interface DashboardPageProps {
  user: UserResponse | null
}

function getSectionStatusLabel(status: ResourceStatus, awaitingCustomDates: boolean): string {
  if (awaitingCustomDates && status === 'idle') {
    return 'Select custom dates'
  }
  switch (status) {
    case 'loading':
      return 'Loading...'
    case 'success':
      return 'Data loaded'
    case 'error':
      return 'Unavailable'
    default:
      return 'Waiting'
  }
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ user }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const dashboard = useDashboardData()

  const awaitingCustomDates =
    dashboard.dateRange === 'CUSTOM' && !dashboard.appliedCustomRange

  const showReservedLayout =
    dashboard.accountsStatus === 'loading' ||
    (dashboard.accountsStatus === 'success' && dashboard.selectedAccountId !== null)

  const resolvedPeriod = dashboard.summary.data?.period ?? null
  const activeCurrency = dashboard.selectedAccount?.currency ?? dashboard.summary.data?.currency ?? null

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="dash-main">
        <DashboardHeader
          user={user}
          accounts={dashboard.accounts}
          accountsStatus={dashboard.accountsStatus}
          selectedAccountId={dashboard.selectedAccountId}
          dateRange={dashboard.dateRange}
          timezone={dashboard.timezone}
          appliedCustomRange={dashboard.appliedCustomRange}
          customDateError={dashboard.customDateError}
          onSelectAccount={dashboard.selectAccount}
          onDateRangeChange={dashboard.setDateRange}
          onApplyCustomRange={dashboard.applyCustomDateRange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="dash-content" aria-label="Dashboard overview">
          {dashboard.accountsStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error" role="alert">
              <h2 className="dash-state-card__title">Unable to load trading accounts</h2>
              <p className="dash-state-card__message">
                {dashboard.accountsError ??
                  'Something went wrong while loading your trading accounts. Please try again.'}
              </p>
              <button type="button" className="dash-btn dash-btn--gold" onClick={dashboard.refreshAll}>
                Retry
              </button>
            </section>
          )}

          {dashboard.emptyStates.noAccounts && (
            <section className="dash-state-card" aria-live="polite">
              <h2 className="dash-state-card__title">No trading accounts yet</h2>
              <p className="dash-state-card__message">
                No trading accounts are associated with your profile yet. Once an account is created,
                your dashboard metrics and recent trades will appear here.
              </p>
              <button type="button" className="dash-btn dash-btn--ghost" onClick={dashboard.refreshAll}>
                Refresh Accounts
              </button>
            </section>
          )}

          {dashboard.emptyStates.onlyArchivedAccounts && (
            <div className="dash-banner dash-banner--info" role="status">
              Only archived trading accounts are available. You can still view historical dashboard
              data for any selected account.
            </div>
          )}

          {dashboard.aggregatedErrors.length > 0 && showReservedLayout && (
            <div className="dash-banner dash-banner--error" role="alert">
              <div className="dash-banner__body">
                <p className="dash-banner__title">Some dashboard data could not be loaded</p>
                <ul className="dash-banner__list">
                  {dashboard.aggregatedErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
              <button type="button" className="dash-btn dash-btn--ghost" onClick={dashboard.refreshAll}>
                Retry
              </button>
            </div>
          )}

          {showReservedLayout && (
            <>
              <div className="dash-meta-bar" aria-live="polite">
                {activeCurrency && (
                  <span className="dash-meta-bar__item">
                    Currency: <strong>{activeCurrency}</strong>
                  </span>
                )}
                {resolvedPeriod && (
                  <span className="dash-meta-bar__item">
                    Period: <strong>{resolvedPeriod.dateRange}</strong> ({resolvedPeriod.timezone})
                    {resolvedPeriod.from && resolvedPeriod.to
                      ? ` · ${resolvedPeriod.from} to ${resolvedPeriod.to}`
                      : ''}
                  </span>
                )}
                {dashboard.emptyStates.noTradesInPeriod && (
                  <span className="dash-meta-bar__note">
                    No closed trades recorded for the selected period.
                  </span>
                )}
              </div>

              <DashboardKpiCards
                summary={dashboard.summary}
                currency={activeCurrency}
                selectedAccountId={dashboard.selectedAccountId}
                awaitingCustomDates={awaitingCustomDates}
              />

              {/* Reserved P&L Curve and Performance Summary sections (Phases 3.5 & 3.6) */}
              <section className="dash-row dash-row--primary">
                <PnlCurveCard
                  pnlCurve={dashboard.pnlCurve}
                  currency={activeCurrency}
                  selectedAccountId={dashboard.selectedAccountId}
                  awaitingCustomDates={awaitingCustomDates}
                />

                <PerformanceSummaryCard
                  summary={dashboard.summary}
                  currency={activeCurrency}
                  selectedAccountId={dashboard.selectedAccountId}
                  awaitingCustomDates={awaitingCustomDates}
                />
              </section>

              {/* Reserved Trade Outcomes and Recent Trades sections (Phases 3.6 & 3.7) */}
              <section className="dash-row dash-row--secondary">
                <TradeOutcomesCard
                  tradeOutcomes={dashboard.tradeOutcomes}
                  currency={activeCurrency}
                  selectedAccountId={dashboard.selectedAccountId}
                  awaitingCustomDates={awaitingCustomDates}
                />

                <div
                  className={`dash-placeholder dash-placeholder--panel dash-placeholder--trades${
                    dashboard.recentTrades.status === 'loading' ? ' dash-placeholder--loading' : ''
                  }`}
                  aria-label="Recent trades section"
                  aria-busy={dashboard.recentTrades.status === 'loading'}
                >
                  <div className="dash-placeholder__header">
                    <h2 className="dash-placeholder__title">Recent Trades</h2>
                    <span className="dash-placeholder__status">
                      {dashboard.emptyStates.emptyRecentTrades
                        ? 'No trades yet'
                        : getSectionStatusLabel(dashboard.recentTrades.status, false)}
                    </span>
                  </div>
                  <div className="dash-placeholder__rows" aria-hidden="true">
                    <div className="dash-placeholder__bar" />
                    <div className="dash-placeholder__bar" />
                    <div className="dash-placeholder__bar" />
                    <div className="dash-placeholder__bar" />
                    <div className="dash-placeholder__bar" />
                  </div>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
