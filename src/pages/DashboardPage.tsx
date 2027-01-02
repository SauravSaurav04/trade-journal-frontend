import React, { useState } from 'react'
import { DashboardHeader } from '../components/dashboard/DashboardHeader.tsx'
import { DashboardKpiCards } from '../components/dashboard/DashboardKpiCards.tsx'
import { DashboardSidebar, type AppWorkspaceRoute } from '../components/dashboard/DashboardSidebar.tsx'
import { PerformanceSummaryCard } from '../components/dashboard/PerformanceSummaryCard.tsx'
import { PnlCurveCard } from '../components/dashboard/PnlCurveCard.tsx'
import { RecentTradesCard } from '../components/dashboard/RecentTradesCard.tsx'
import { TradeOutcomesCard } from '../components/dashboard/TradeOutcomesCard.tsx'
import { TradePnlCurveCard } from '../components/dashboard/TradePnlCurveCard.tsx'
import { useDashboardData } from '../hooks/useDashboardData.ts'
import type { UserResponse } from '../types/auth.ts'

export interface DashboardPageProps {
  user: UserResponse | null
  onNavigate?: (route: AppWorkspaceRoute) => void
  onViewTrade?: (tradeId: string) => void
  onEditTrade?: (tradeId: string) => void
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  onNavigate,
  onViewTrade,
  onEditTrade,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [curveView, setCurveView] = useState<'trade' | 'daily'>('trade')
  const dashboard = useDashboardData()

  const awaitingCustomDates =
    dashboard.dateRange === 'CUSTOM' && !dashboard.appliedCustomRange

  const showReservedLayout =
    dashboard.accountsStatus === 'loading' ||
    (dashboard.accountsStatus === 'success' && dashboard.selectedAccountId !== null)

  const activeCurrency = dashboard.selectedAccount?.currency ?? dashboard.summary.data?.currency ?? null

  const curveToggle = (
    <div className="dash-curve-toggle" role="group" aria-label="P&L curve mode">
      <button
        type="button"
        className={`dash-curve-toggle__btn${curveView === 'trade' ? ' dash-curve-toggle__btn--active' : ''}`}
        aria-pressed={curveView === 'trade'}
        onClick={() => setCurveView('trade')}
      >
        By Trade
      </button>
      <button
        type="button"
        className={`dash-curve-toggle__btn${curveView === 'daily' ? ' dash-curve-toggle__btn--active' : ''}`}
        aria-pressed={curveView === 'daily'}
        onClick={() => setCurveView('daily')}
      >
        Daily
      </button>
    </div>
  )

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="dashboard"
        onNavigate={onNavigate}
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
              <DashboardKpiCards
                summary={dashboard.summary}
                currency={activeCurrency}
                selectedAccountId={dashboard.selectedAccountId}
                awaitingCustomDates={awaitingCustomDates}
              />

              {/* P&L Curve (By Trade default / Daily toggle) and Performance Summary */}
              <section className="dash-row dash-row--primary">
                {curveView === 'trade' ? (
                  <TradePnlCurveCard
                    tradePnlCurve={dashboard.tradePnlCurve}
                    currency={activeCurrency}
                    selectedAccountId={dashboard.selectedAccountId}
                    awaitingCustomDates={awaitingCustomDates}
                    headerAction={curveToggle}
                  />
                ) : (
                  <PnlCurveCard
                    pnlCurve={dashboard.pnlCurve}
                    currency={activeCurrency}
                    selectedAccountId={dashboard.selectedAccountId}
                    awaitingCustomDates={awaitingCustomDates}
                    headerAction={curveToggle}
                  />
                )}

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

                <RecentTradesCard
                  recentTrades={dashboard.recentTrades}
                  currency={activeCurrency}
                  selectedAccountId={dashboard.selectedAccountId}
                  timezone={dashboard.timezone}
                  onViewTrade={onViewTrade}
                  onEditTrade={onEditTrade}
                />
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
