import React, { useEffect, useRef, useState } from 'react'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { TradeDetailsOverview } from '../components/trades/TradeDetailsOverview.tsx'
import { TradeScreenshotsWorkspace } from '../components/trades/TradeScreenshotsWorkspace.tsx'
import { tradesApi } from '../services/tradesApi.ts'
import type { UserResponse } from '../types/auth.ts'
import type { TradeDetailResponse } from '../types/trades.ts'
import { formatAssetClassLabel } from '../utils/tradeDetailsFormat.ts'
import { formatTradeDate } from '../utils/tradesFormat.ts'

export interface TradeDetailsPageProps {
  tradeId: string
  user: UserResponse | null
  timezone?: string
  onNavigate?: (route: AppWorkspaceRoute) => void
  onBackToTrades: () => void
  onEditTrade?: (tradeId: string) => void
  notice?: string | null
  onDismissNotice?: () => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    status: 'loading' | 'ready' | 'not-found' | 'error'
    trade?: TradeDetailResponse | null
    error?: string | null
    activeTab?: 'overview' | 'screenshots'
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

const BackArrowIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
    <path d="M19 12H5" />
    <path d="M11 6l-6 6 6 6" />
  </svg>
)

const EditPencilIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
)

const OverviewTabIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 15l3.5-3.5 3 3L17 11" />
  </svg>
)

const GalleryTabIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 15l-5-5L5 20" />
  </svg>
)

export const TradeDetailsPage: React.FC<TradeDetailsPageProps> = ({
  tradeId,
  user,
  timezone = 'UTC',
  onNavigate,
  onBackToTrades,
  onEditTrade,
  notice,
  onDismissNotice,
  initialState,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isInvalidId = !UUID_PATTERN.test(tradeId.trim())
  const hasInitial = initialState !== undefined

  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>(
    initialState?.status ?? (isInvalidId ? 'not-found' : 'loading'),
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialState?.trade ?? null)
  const [error, setError] = useState<string | null>(
    initialState?.error ?? (isInvalidId ? 'The requested trade ID is invalid.' : null),
  )
  const [reloadNonce, setReloadNonce] = useState(0)
  const [activeTab, setActiveTab] = useState<'overview' | 'screenshots'>(
    initialState?.activeTab ?? 'overview',
  )
  const [screenshotTotal, setScreenshotTotal] = useState<number | null>(null)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (hasInitial && reloadNonce === 0) {
      return
    }
    if (!UUID_PATTERN.test(tradeId.trim())) {
      return
    }

    const controller = new AbortController()
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    void tradesApi.getTradeById(tradeId, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || requestSeqRef.current !== seq) {
        return
      }
      if (!result.ok) {
        if (result.code === 'ABORTED') {
          return
        }
        if (result.code === 'NOT_FOUND') {
          setTrade(null)
          setError('Trade was not found or you do not have permission to view it.')
          setStatus('not-found')
          return
        }
        setTrade(null)
        setError(result.message)
        setStatus('error')
        return
      }
      setTrade(result.data)
      setError(null)
      setStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [tradeId, reloadNonce, hasInitial])

  const handleRetry = () => {
    setStatus('loading')
    setError(null)
    setReloadNonce((n) => n + 1)
  }

  // Guard against showing a previous trade while transitioning to a new tradeId.
  const activeTrade =
    status === 'ready' && trade && trade.id.toLowerCase() === tradeId.trim().toLowerCase()
      ? trade
      : status === 'ready' && hasInitial
        ? trade
        : null

  const effectiveStatus: 'loading' | 'ready' | 'not-found' | 'error' = isInvalidId
    ? 'not-found'
    : status === 'ready' && !activeTrade
      ? 'loading'
      : status

  const displayName = getUserDisplayName(user)
  const initials = getUserInitials(user)
  const isArchived = activeTrade?.accountArchived ?? false

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="trades"
        onNavigate={onNavigate}
      />

      <div className="dash-main">
        {/* Top Breadcrumb Bar */}
        <header className="dash-header td-topbar">
          <div className="dash-header__bar">
            <div className="dash-header__intro">
              <button
                type="button"
                className="dash-menu-toggle"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>

              <nav className="td-breadcrumb" aria-label="Breadcrumb">
                <button
                  type="button"
                  className="td-breadcrumb__link"
                  onClick={onBackToTrades}
                >
                  Trades
                </button>
                <span className="td-breadcrumb__sep" aria-hidden="true">
                  &gt;
                </span>
                <span className="td-breadcrumb__current" aria-current="page">
                  Trade Details
                </span>
              </nav>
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

        <main className="dash-content td-content" aria-label="Trade details">
          {/* Hero Header Row */}
          <div className="td-hero">
            <div className="td-hero__left">
              <button
                type="button"
                className="td-back-btn"
                aria-label="Back to Trades"
                title="Back to Trades"
                onClick={onBackToTrades}
              >
                {BackArrowIcon}
              </button>

              <div className="td-hero__heading">
                <div className="td-hero__title-row">
                  <h1 className="td-hero__title">
                    {activeTrade
                      ? `Trade #${activeTrade.tradeNumber} – ${activeTrade.instrument}`
                      : 'Trade Details'}
                  </h1>
                  {activeTrade && (
                    <span
                      className={`dash-trade-badge td-status-badge ${
                        activeTrade.status === 'CLOSED'
                          ? 'td-status-badge--closed'
                          : 'dash-trade-badge--open'
                      }`}
                    >
                      {activeTrade.status}
                    </span>
                  )}
                </div>
                {activeTrade && (
                  <p className="td-hero__subtitle">
                    {formatAssetClassLabel(activeTrade.assetClass)} ·{' '}
                    {formatTradeDate(activeTrade.tradeDate, timezone)}
                  </p>
                )}
              </div>
            </div>

            {activeTrade && (
              <div className="td-hero__actions">
                <button
                  type="button"
                  className="td-edit-btn"
                  disabled={isArchived || !onEditTrade}
                  aria-disabled={isArchived || !onEditTrade ? true : undefined}
                  title={
                    isArchived
                      ? 'Archived accounts are read-only'
                      : !onEditTrade
                        ? 'Edit Trade page is not available'
                        : `Edit trade #${activeTrade.tradeNumber}`
                  }
                  onClick={() => {
                    if (!isArchived && onEditTrade) {
                      onEditTrade(activeTrade.id)
                    }
                  }}
                >
                  {EditPencilIcon}
                  <span>Edit Trade</span>
                </button>
              </div>
            )}
          </div>

          {notice && (
            <div className="dash-banner trades-banner--success" role="status" aria-live="polite">
              <span>{notice}</span>
              {onDismissNotice && (
                <button
                  type="button"
                  className="trades-banner__dismiss"
                  aria-label="Dismiss notification"
                  onClick={onDismissNotice}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="td-tabs" role="tablist" aria-label="Trade details sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`td-tab${activeTab === 'overview' ? ' td-tab--active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <span className="td-tab__icon">{OverviewTabIcon}</span>
              <span>Overview</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'screenshots'}
              className={`td-tab${activeTab === 'screenshots' ? ' td-tab--active' : ''}`}
              disabled={!activeTrade && effectiveStatus !== 'ready'}
              onClick={() => setActiveTab('screenshots')}
            >
              <span className="td-tab__icon">{GalleryTabIcon}</span>
              <span>Screenshots &amp; Analysis</span>
              {screenshotTotal !== null && screenshotTotal > 0 && (
                <span className="td-tab__count">{screenshotTotal}</span>
              )}
            </button>
          </div>

          {/* States */}
          {effectiveStatus === 'loading' && (
            <div className="td-skeleton" role="status" aria-live="polite" aria-busy="true">
              <span className="dash-kpi-card__sr-only">Loading trade details</span>
              <div className="td-summary-grid" aria-hidden="true">
                <div className="td-skeleton-block td-skeleton-block--summary" />
                <div className="td-skeleton-block td-skeleton-block--summary" />
                <div className="td-skeleton-block td-skeleton-block--summary" />
              </div>
              <div className="td-skeleton-block td-skeleton-block--info" aria-hidden="true" />
              <div className="td-plan-outcome-grid" aria-hidden="true">
                <div className="td-skeleton-block td-skeleton-block--plan" />
                <div className="td-skeleton-block td-skeleton-block--outcome" />
              </div>
              <div className="td-skeleton-block td-skeleton-block--takeaways" aria-hidden="true" />
            </div>
          )}

          {effectiveStatus === 'not-found' && (
            <section className="dash-state-card td-state-card" role="alert">
              <h2 className="dash-state-card__title">Trade not found</h2>
              <p className="dash-state-card__message">
                {error ?? 'This trade does not exist or you do not have permission to view it.'}
              </p>
              <button
                type="button"
                className="dash-btn dash-btn--gold"
                onClick={onBackToTrades}
              >
                Back to Trades
              </button>
            </section>
          )}

          {effectiveStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error td-state-card" role="alert">
              <h2 className="dash-state-card__title">Unable to load trade details</h2>
              <p className="dash-state-card__message">
                {error ?? 'Something went wrong while loading this trade.'}
              </p>
              <div className="td-state-actions">
                <button type="button" className="dash-btn dash-btn--gold" onClick={handleRetry}>
                  Retry
                </button>
                <button
                  type="button"
                  className="dash-btn dash-btn--ghost"
                  onClick={onBackToTrades}
                >
                  Back to Trades
                </button>
              </div>
            </section>
          )}

          {effectiveStatus === 'ready' && activeTrade && activeTab === 'overview' && (
            <TradeDetailsOverview trade={activeTrade} timezone={timezone} />
          )}

          {effectiveStatus === 'ready' && activeTrade && activeTab === 'screenshots' && (
            <TradeScreenshotsWorkspace
              tradeId={activeTrade.id}
              tradeNumber={activeTrade.tradeNumber}
              instrument={activeTrade.instrument}
              readOnly={isArchived}
              onCountsChange={({ entryTotal, exitTotal }) =>
                setScreenshotTotal(entryTotal + exitTotal)
              }
            />
          )}
        </main>
      </div>
    </div>
  )
}
