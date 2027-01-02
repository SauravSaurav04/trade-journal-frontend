import React, { useEffect, useId, useRef, useState } from 'react'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { strategyApi } from '../services/strategyApi.ts'
import { tradesApi } from '../services/tradesApi.ts'
import { tradingAccountApi } from '../services/tradingAccountApi.ts'
import type { UserResponse } from '../types/auth.ts'
import type { AssetClass, TradeSide, TradeStatus, TradingAccount } from '../types/dashboard.ts'
import type { StrategyResponse } from '../types/strategy.ts'
import type { TradeDetailResponse } from '../types/trades.ts'
import { KPI_UNAVAILABLE } from '../utils/dashboardFormat.ts'
import {
  ASSET_CLASS_OPTIONS,
  buildTradeUpdatePayload,
  computeHybridNetPnl,
  createTradeEditFormValues,
  mapApiFieldErrors,
  TRADE_SIDE_OPTIONS,
  validateTradeEditForm,
  type TradeEditFieldErrors,
  type TradeEditFormValues,
} from '../utils/tradeEditValidation.ts'

export type EditTradeOrigin = 'dashboard' | 'trades' | 'trade-details'

export interface EditTradePageProps {
  tradeId: string
  user: UserResponse | null
  editOrigin?: EditTradeOrigin
  onNavigate?: (route: AppWorkspaceRoute) => void
  onBackToTrades: () => void
  onCancel: () => void
  onSaved: (updated: TradeDetailResponse) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    status: 'loading' | 'ready' | 'not-found' | 'error'
    trade?: TradeDetailResponse | null
    accounts?: TradingAccount[]
    strategies?: StrategyResponse[]
    error?: string | null
    values?: TradeEditFormValues | null
    fieldErrors?: TradeEditFieldErrors
    submitError?: string | null
    isSaving?: boolean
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

const SetupIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 17v-5M9 17V7M14 17v-6M19 17V5" />
  </svg>
)

const PriceIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v10M9.5 9.5c0-1.1 1.12-2 2.5-2s2.5.9 2.5 2-1.12 2-2.5 2-2.5.9-2.5 2 1.12 2 2.5 2 2.5-.9 2.5-2" />
  </svg>
)

const CostIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 10h18M7 15h4" />
  </svg>
)

const OutcomeIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 17l6-6 4 4 8-8" />
    <path d="M14 7h7v7" />
  </svg>
)

const NoteIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)

export const EditTradePage: React.FC<EditTradePageProps> = ({
  tradeId,
  user,
  editOrigin = 'trade-details',
  onNavigate,
  onBackToTrades,
  onCancel,
  onSaved,
  initialState,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isInvalidId = !UUID_PATTERN.test(tradeId.trim())
  const hasInitial = initialState !== undefined
  const idPrefix = useId()
  const formId = `${idPrefix}-edit-trade-form`

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>(
    initialState?.status ?? (isInvalidId ? 'not-found' : 'loading'),
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialState?.trade ?? null)
  const [accounts, setAccounts] = useState<TradingAccount[]>(initialState?.accounts ?? [])
  const [strategies, setStrategies] = useState<StrategyResponse[]>(initialState?.strategies ?? [])
  const [accountsLoadError, setAccountsLoadError] = useState<string | null>(null)
  const [strategiesLoadError, setStrategiesLoadError] = useState<string | null>(null)
  const [formValues, setFormValues] = useState<TradeEditFormValues | null>(
    initialState?.values ??
      (initialState?.trade ? createTradeEditFormValues(initialState.trade) : null),
  )
  const [loadError, setLoadError] = useState<string | null>(
    initialState?.error ?? (isInvalidId ? 'The requested trade ID is invalid.' : null),
  )
  const [fieldErrors, setFieldErrors] = useState<TradeEditFieldErrors>(
    initialState?.fieldErrors ?? {},
  )
  const [submitError, setSubmitError] = useState<string | null>(initialState?.submitError ?? null)
  const [isSaving, setIsSaving] = useState(initialState?.isSaving ?? false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const savingRef = useRef(false)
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

    void Promise.all([
      tradesApi.getTradeById(tradeId, { signal: controller.signal }),
      tradingAccountApi.getTradingAccounts({ signal: controller.signal }),
      strategyApi.getStrategies({ signal: controller.signal }),
    ]).then(([tradeResult, accountsResult, strategiesResult]) => {
      if (controller.signal.aborted || requestSeqRef.current !== seq) {
        return
      }
      if (!tradeResult.ok) {
        if (tradeResult.code === 'ABORTED') {
          return
        }
        if (tradeResult.code === 'NOT_FOUND') {
          setTrade(null)
          setFormValues(null)
          setLoadError('Trade was not found or you do not have permission to edit it.')
          setLoadStatus('not-found')
          return
        }
        setTrade(null)
        setFormValues(null)
        setLoadError(tradeResult.message)
        setLoadStatus('error')
        return
      }

      if (accountsResult.ok) {
        setAccounts(accountsResult.data.accounts)
        setAccountsLoadError(null)
      } else if (accountsResult.code !== 'ABORTED') {
        setAccounts([])
        setAccountsLoadError(accountsResult.message)
      }

      if (strategiesResult.ok) {
        setStrategies(strategiesResult.data.strategies)
        setStrategiesLoadError(null)
      } else if (strategiesResult.code !== 'ABORTED') {
        setStrategies([])
        setStrategiesLoadError(strategiesResult.message)
      }

      setTrade(tradeResult.data)
      setFormValues(createTradeEditFormValues(tradeResult.data))
      setLoadError(null)
      setFieldErrors({})
      setSubmitError(null)
      setLoadStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [tradeId, reloadNonce, hasInitial])

  const activeTrade =
    loadStatus === 'ready' && trade && trade.id.toLowerCase() === tradeId.trim().toLowerCase()
      ? trade
      : loadStatus === 'ready' && hasInitial
        ? trade
        : null

  const effectiveStatus: 'loading' | 'ready' | 'not-found' | 'error' = isInvalidId
    ? 'not-found'
    : loadStatus === 'ready' && !activeTrade
      ? 'loading'
      : loadStatus

  const isArchived = activeTrade?.accountArchived ?? false
  const isFormDisabled = isSaving || isArchived
  const isClosedTarget = formValues?.status === 'CLOSED'
  const canChangeStatus = activeTrade?.status === 'OPEN'
  const hybridNet =
    isClosedTarget && formValues
      ? computeHybridNetPnl(formValues.grossPnl, formValues.fees, formValues.swapFee)
      : ({ mode: 'manual' } as const)
  const isNetAuto = isClosedTarget && hybridNet.mode === 'auto'
  const displayedNetPnl = isNetAuto ? hybridNet.value : (formValues?.netPnl ?? '')

  const backLabel =
    editOrigin === 'dashboard'
      ? 'Back to Dashboard'
      : editOrigin === 'trades'
        ? 'Back to Trades'
        : 'Back to Trade Details'
  const sidebarActiveRoute: AppWorkspaceRoute =
    editOrigin === 'dashboard' ? 'dashboard' : 'trades'

  const accountOptions: ReadonlyArray<{
    id: string
    label: string
    disabled: boolean
  }> = activeTrade
    ? (() => {
        const list = accounts.map((acc) => {
          const isCurrent = acc.id === activeTrade.accountId
          const currencyMismatch = acc.currency !== activeTrade.currency
          const archivedOther = acc.archived && !isCurrent
          const reasons: string[] = []
          if (archivedOther) reasons.push('Archived')
          if (currencyMismatch) reasons.push('Different currency')
          return {
            id: acc.id,
            label:
              reasons.length > 0
                ? `${acc.name} (${acc.currency} · ${reasons.join(', ')})`
                : `${acc.name} (${acc.currency})${acc.archived ? ' · Archived' : ''}`,
            disabled: archivedOther || currencyMismatch,
          }
        })
        if (!list.some((item) => item.id === activeTrade.accountId)) {
          list.unshift({
            id: activeTrade.accountId,
            label: `${activeTrade.accountName} (${activeTrade.currency})${activeTrade.accountArchived ? ' · Archived' : ''}`,
            disabled: false,
          })
        }
        return list
      })()
    : []

  const strategyOptions: ReadonlyArray<{ id: string; label: string }> = activeTrade
    ? (() => {
        const list = strategies.map((strategy) => ({
          id: strategy.id,
          label: strategy.archived ? `${strategy.name} (Archived)` : strategy.name,
        }))
        if (
          activeTrade.strategyId &&
          !list.some((item) => item.id === activeTrade.strategyId)
        ) {
          list.unshift({
            id: activeTrade.strategyId,
            label: activeTrade.strategyName?.trim() || KPI_UNAVAILABLE,
          })
        }
        return list
      })()
    : []

  const handleChange = <K extends keyof TradeEditFormValues>(
    field: K,
    value: TradeEditFormValues[K],
  ) => {
    setFormValues((prev) => (prev ? { ...prev, [field]: value } : prev))
    setSubmitError(null)
    const mappedKey: keyof TradeEditFieldErrors =
      field === 'openedAtLocal' ? 'openedAt' : field === 'closedAtLocal' ? 'closedAt' : field
    setFieldErrors((prev) => {
      if (!prev[mappedKey]) {
        return prev
      }
      const next = { ...prev }
      delete next[mappedKey]
      return next
    })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activeTrade || !formValues || activeTrade.accountArchived || savingRef.current) {
      return
    }

    const errors = validateTradeEditForm(formValues, activeTrade, accounts.length > 0 ? accounts : undefined)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setSubmitError('Please fix the highlighted fields before saving.')
      return
    }

    const payload = buildTradeUpdatePayload(formValues, activeTrade)
    if (Object.keys(payload).length === 0) {
      setSubmitError('No changes to save.')
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setSubmitError(null)
    setFieldErrors({})

    const result = await tradesApi.updateTrade(activeTrade.id, payload)
    savingRef.current = false
    setIsSaving(false)

    if (!result.ok) {
      setFieldErrors(mapApiFieldErrors(result.fieldErrors))
      setSubmitError(result.message)
      return
    }

    onSaved(result.data)
  }

  const handleRetry = () => {
    setLoadStatus('loading')
    setLoadError(null)
    setReloadNonce((n) => n + 1)
  }

  const displayName = getUserDisplayName(user)
  const initials = getUserInitials(user)

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute={sidebarActiveRoute}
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
                {editOrigin === 'dashboard' ? (
                  <>
                    <button
                      type="button"
                      className="td-breadcrumb__link"
                      disabled={isSaving}
                      onClick={onCancel}
                    >
                      Dashboard
                    </button>
                    <span className="td-breadcrumb__sep" aria-hidden="true">
                      &gt;
                    </span>
                  </>
                ) : editOrigin === 'trades' ? (
                  <>
                    <button
                      type="button"
                      className="td-breadcrumb__link"
                      disabled={isSaving}
                      onClick={onBackToTrades}
                    >
                      Trades
                    </button>
                    <span className="td-breadcrumb__sep" aria-hidden="true">
                      &gt;
                    </span>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="td-breadcrumb__link"
                      disabled={isSaving}
                      onClick={onBackToTrades}
                    >
                      Trades
                    </button>
                    <span className="td-breadcrumb__sep" aria-hidden="true">
                      &gt;
                    </span>
                    <button
                      type="button"
                      className="td-breadcrumb__link"
                      disabled={isSaving || isInvalidId}
                      onClick={onCancel}
                    >
                      Trade Details
                    </button>
                    <span className="td-breadcrumb__sep" aria-hidden="true">
                      &gt;
                    </span>
                  </>
                )}
                <span className="td-breadcrumb__current" aria-current="page">
                  Edit Trade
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

        <main className="dash-content te-content" aria-label="Edit trade">
          {/* Page Hero Header */}
          <div className="te-hero">
            <div className="td-hero__left">
              <button
                type="button"
                className="td-back-btn"
                disabled={isSaving}
                aria-label={backLabel}
                title={backLabel}
                onClick={isInvalidId ? onBackToTrades : onCancel}
              >
                {BackArrowIcon}
              </button>

              <div className="td-hero__heading">
                <div className="td-hero__title-row">
                  <h1 className="td-hero__title">Edit Trade</h1>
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
                    Trade #{activeTrade.tradeNumber} – {activeTrade.instrument} ·{' '}
                    {activeTrade.accountName} ({activeTrade.currency})
                  </p>
                )}
              </div>
            </div>

            <div className="te-hero__actions">
              <button
                type="button"
                className="dash-btn dash-btn--ghost"
                disabled={isSaving}
                onClick={isInvalidId ? onBackToTrades : onCancel}
              >
                Cancel
              </button>
              {effectiveStatus === 'ready' && activeTrade && !isArchived && (
                <button
                  type="submit"
                  form={formId}
                  className="dash-btn dash-btn--gold"
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              )}
            </div>
          </div>

          {/* Loading Skeleton */}
          {effectiveStatus === 'loading' && (
            <div className="te-skeleton" role="status" aria-live="polite" aria-busy="true">
              <span className="dash-kpi-card__sr-only">Loading trade for editing</span>
              <div className="td-skeleton-block te-skeleton__meta" aria-hidden="true" />
              <div className="te-skeleton__grid" aria-hidden="true">
                <div className="td-skeleton-block te-skeleton__card" />
                <div className="td-skeleton-block te-skeleton__card" />
              </div>
              <div className="td-skeleton-block te-skeleton__notes" aria-hidden="true" />
            </div>
          )}

          {/* Invalid / 404 */}
          {effectiveStatus === 'not-found' && (
            <section className="dash-state-card td-state-card" role="alert">
              <h2 className="dash-state-card__title">Trade not found</h2>
              <p className="dash-state-card__message">
                {loadError ?? 'This trade does not exist or you do not have permission to edit it.'}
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

          {/* Error / Retry */}
          {effectiveStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error td-state-card" role="alert">
              <h2 className="dash-state-card__title">Unable to load trade</h2>
              <p className="dash-state-card__message">
                {loadError ?? 'Something went wrong while loading this trade for editing.'}
              </p>
              <div className="td-state-actions">
                <button type="button" className="dash-btn dash-btn--gold" onClick={handleRetry}>
                  Retry
                </button>
                <button
                  type="button"
                  className="dash-btn dash-btn--ghost"
                  onClick={onCancel}
                >
                  {backLabel}
                </button>
              </div>
            </section>
          )}

          {/* Edit Form */}
          {effectiveStatus === 'ready' && activeTrade && formValues && (
            <form
              id={formId}
              className="te-form"
              onSubmit={handleSubmit}
              noValidate
            >
              {isArchived && (
                <div className="dash-banner dash-banner--info" role="status">
                  This trading account is archived and read-only. Trades cannot be edited.
                </div>
              )}

              {submitError && (
                <div className="dash-banner dash-banner--error" role="alert">
                  <span>{submitError}</span>
                </div>
              )}

              {/* Identification, Account, Strategy & Lifecycle Strip */}
              <section className="te-meta-strip" aria-label="Trade identification and account settings">
                <div className="te-meta-item">
                  <span className="te-meta-item__label">Trade # (Read-only)</span>
                  <span className="te-meta-item__value">#{activeTrade.tradeNumber}</span>
                </div>
                <div className="te-meta-item">
                  <label htmlFor={`${idPrefix}-accountId`} className="te-meta-item__label">
                    Trading Account
                  </label>
                  <select
                    id={`${idPrefix}-accountId`}
                    className={`trades-field__input trades-field__input--compact${
                      fieldErrors.accountId ? ' trades-field__input--error' : ''
                    }`}
                    value={formValues.accountId}
                    disabled={isFormDisabled}
                    aria-invalid={fieldErrors.accountId ? true : undefined}
                    onChange={(event) => handleChange('accountId', event.target.value)}
                  >
                    {accountOptions.map((option) => (
                      <option
                        key={option.id}
                        value={option.id}
                        disabled={option.disabled}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {accountsLoadError ? (
                    <span className="trades-field__hint">
                      Could not load other accounts ({accountsLoadError}).
                    </span>
                  ) : (
                    <span className="trades-field__hint">
                      Same-currency active accounts only ({activeTrade.currency}).
                    </span>
                  )}
                  {fieldErrors.accountId && (
                    <span className="trades-field__error" role="alert">
                      {fieldErrors.accountId}
                    </span>
                  )}
                </div>
                <div className="te-meta-item">
                  <label htmlFor={`${idPrefix}-strategyId`} className="te-meta-item__label">
                    Strategy
                  </label>
                  <select
                    id={`${idPrefix}-strategyId`}
                    className={`trades-field__input trades-field__input--compact${
                      fieldErrors.strategyId ? ' trades-field__input--error' : ''
                    }`}
                    value={formValues.strategyId}
                    disabled={isFormDisabled}
                    aria-invalid={fieldErrors.strategyId ? true : undefined}
                    onChange={(event) => handleChange('strategyId', event.target.value)}
                  >
                    <option value="">No Strategy</option>
                    {strategyOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {strategiesLoadError && (
                    <span className="trades-field__hint">
                      Could not load strategies ({strategiesLoadError}).
                    </span>
                  )}
                  {fieldErrors.strategyId && (
                    <span className="trades-field__error" role="alert">
                      {fieldErrors.strategyId}
                    </span>
                  )}
                </div>
                <div className="te-meta-item">
                  <label htmlFor={`${idPrefix}-status`} className="te-meta-item__label">
                    Status
                  </label>
                  {canChangeStatus ? (
                    <select
                      id={`${idPrefix}-status`}
                      className="trades-field__input trades-field__input--compact"
                      value={formValues.status}
                      disabled={isFormDisabled}
                      onChange={(event) => {
                        const nextStatus = event.target.value as TradeStatus
                        handleChange('status', nextStatus)
                        if (nextStatus === 'OPEN') {
                          handleChange('exitPrice', '')
                          handleChange('closedAtLocal', '')
                          handleChange('grossPnl', '')
                          handleChange('netPnl', '')
                          handleChange('rMultiple', '')
                        }
                      }}
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="CLOSED">CLOSED (Close Trade)</option>
                    </select>
                  ) : (
                    <span
                      className="dash-trade-badge td-status-badge td-status-badge--closed"
                      title="Closed trades cannot be reopened"
                    >
                      CLOSED
                    </span>
                  )}
                </div>
              </section>

              {fieldErrors.status && (
                <p className="trades-field__error" role="alert">
                  {fieldErrors.status}
                </p>
              )}

              {/* Section 1: Core Setup & Direction */}
              <div className="te-sections-grid">
                <section className="td-panel" aria-labelledby={`${idPrefix}-setup-heading`}>
                  <header className="td-panel__header">
                    <span className="td-panel__icon">{SetupIcon}</span>
                    <h2 id={`${idPrefix}-setup-heading`} className="td-panel__title">
                      Trade Setup
                    </h2>
                  </header>

                  <div className="te-field-grid te-field-grid--2">
                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-instrument`} className="trades-field__label">
                        Instrument *
                      </label>
                      <input
                        id={`${idPrefix}-instrument`}
                        type="text"
                        className={`trades-field__input${
                          fieldErrors.instrument ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.instrument}
                        maxLength={32}
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.instrument ? true : undefined}
                        onChange={(event) => handleChange('instrument', event.target.value)}
                      />
                      {fieldErrors.instrument && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.instrument}
                        </span>
                      )}
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-assetClass`} className="trades-field__label">
                        Asset Class *
                      </label>
                      <select
                        id={`${idPrefix}-assetClass`}
                        className="trades-field__input"
                        value={formValues.assetClass}
                        disabled={isFormDisabled}
                        onChange={(event) =>
                          handleChange('assetClass', event.target.value as AssetClass)
                        }
                      >
                        {ASSET_CLASS_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-side`} className="trades-field__label">
                        Side *
                      </label>
                      <select
                        id={`${idPrefix}-side`}
                        className="trades-field__input"
                        value={formValues.side}
                        disabled={isFormDisabled}
                        onChange={(event) =>
                          handleChange('side', event.target.value as TradeSide)
                        }
                      >
                        {TRADE_SIDE_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-quantity`} className="trades-field__label">
                        Quantity *
                      </label>
                      <input
                        id={`${idPrefix}-quantity`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.quantity ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.quantity}
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.quantity ? true : undefined}
                        onChange={(event) => handleChange('quantity', event.target.value)}
                      />
                      {fieldErrors.quantity && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.quantity}
                        </span>
                      )}
                    </div>
                  </div>
                </section>

                {/* Section 2: Prices & Risk */}
                <section className="td-panel" aria-labelledby={`${idPrefix}-prices-heading`}>
                  <header className="td-panel__header">
                    <span className="td-panel__icon">{PriceIcon}</span>
                    <h2 id={`${idPrefix}-prices-heading`} className="td-panel__title">
                      Prices &amp; Risk
                    </h2>
                  </header>

                  <div className="te-field-grid te-field-grid--2">
                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-entryPrice`} className="trades-field__label">
                        Entry Price
                      </label>
                      <input
                        id={`${idPrefix}-entryPrice`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.entryPrice ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.entryPrice}
                        placeholder="Optional"
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.entryPrice ? true : undefined}
                        onChange={(event) => handleChange('entryPrice', event.target.value)}
                      />
                      {fieldErrors.entryPrice && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.entryPrice}
                        </span>
                      )}
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-exitPrice`} className="trades-field__label">
                        Exit Price
                      </label>
                      <input
                        id={`${idPrefix}-exitPrice`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.exitPrice ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.exitPrice}
                        placeholder={isClosedTarget ? 'Optional' : 'Unavailable for OPEN'}
                        disabled={isFormDisabled || !isClosedTarget}
                        aria-invalid={fieldErrors.exitPrice ? true : undefined}
                        onChange={(event) => handleChange('exitPrice', event.target.value)}
                      />
                      {fieldErrors.exitPrice && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.exitPrice}
                        </span>
                      )}
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-stopLoss`} className="trades-field__label">
                        Stop Loss
                      </label>
                      <input
                        id={`${idPrefix}-stopLoss`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.stopLoss ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.stopLoss}
                        placeholder="Optional"
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.stopLoss ? true : undefined}
                        onChange={(event) => handleChange('stopLoss', event.target.value)}
                      />
                      {fieldErrors.stopLoss && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.stopLoss}
                        </span>
                      )}
                    </div>

                    <div className="trades-field">
                      <label htmlFor={`${idPrefix}-takeProfit`} className="trades-field__label">
                        Take Profit
                      </label>
                      <input
                        id={`${idPrefix}-takeProfit`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.takeProfit ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.takeProfit}
                        placeholder="Optional"
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.takeProfit ? true : undefined}
                        onChange={(event) => handleChange('takeProfit', event.target.value)}
                      />
                      {fieldErrors.takeProfit && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.takeProfit}
                        </span>
                      )}
                    </div>

                    <div className="trades-field te-field--span2">
                      <label htmlFor={`${idPrefix}-plannedRisk`} className="trades-field__label">
                        Planned Risk ({activeTrade.currency})
                      </label>
                      <input
                        id={`${idPrefix}-plannedRisk`}
                        type="text"
                        inputMode="decimal"
                        className={`trades-field__input${
                          fieldErrors.plannedRisk ? ' trades-field__input--error' : ''
                        }`}
                        value={formValues.plannedRisk}
                        placeholder="Optional (0 or positive)"
                        disabled={isFormDisabled}
                        aria-invalid={fieldErrors.plannedRisk ? true : undefined}
                        onChange={(event) => handleChange('plannedRisk', event.target.value)}
                      />
                      {fieldErrors.plannedRisk && (
                        <span className="trades-field__error" role="alert">
                          {fieldErrors.plannedRisk}
                        </span>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Section 3: Costs & Timestamps */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-costs-heading`}>
                <header className="td-panel__header">
                  <span className="td-panel__icon">{CostIcon}</span>
                  <h2 id={`${idPrefix}-costs-heading`} className="td-panel__title">
                    Costs &amp; Timestamps
                  </h2>
                </header>

                <div className="te-field-grid te-field-grid--4">
                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-fees`} className="trades-field__label">
                      Fees ({activeTrade.currency})
                    </label>
                    <input
                      id={`${idPrefix}-fees`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.fees ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.fees}
                      placeholder="Optional"
                      disabled={isFormDisabled}
                      aria-invalid={fieldErrors.fees ? true : undefined}
                      onChange={(event) => handleChange('fees', event.target.value)}
                    />
                    {fieldErrors.fees && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.fees}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-swapFee`} className="trades-field__label">
                      Swap Fee ({activeTrade.currency})
                    </label>
                    <input
                      id={`${idPrefix}-swapFee`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.swapFee ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.swapFee}
                      placeholder="Optional"
                      disabled={isFormDisabled}
                      aria-invalid={fieldErrors.swapFee ? true : undefined}
                      onChange={(event) => handleChange('swapFee', event.target.value)}
                    />
                    <span className="trades-field__hint">Positive = charge, negative = credit.</span>
                    {fieldErrors.swapFee && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.swapFee}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-openedAt`} className="trades-field__label">
                      Opened At (local time)
                    </label>
                    <input
                      id={`${idPrefix}-openedAt`}
                      type="datetime-local"
                      className={`trades-field__input${
                        fieldErrors.openedAt ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.openedAtLocal}
                      disabled={isFormDisabled}
                      aria-invalid={fieldErrors.openedAt ? true : undefined}
                      onChange={(event) => handleChange('openedAtLocal', event.target.value)}
                    />
                    {fieldErrors.openedAt && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.openedAt}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-closedAt`} className="trades-field__label">
                      Closed At (local time)
                    </label>
                    <input
                      id={`${idPrefix}-closedAt`}
                      type="datetime-local"
                      className={`trades-field__input${
                        fieldErrors.closedAt ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.closedAtLocal}
                      disabled={isFormDisabled || !isClosedTarget}
                      aria-invalid={fieldErrors.closedAt ? true : undefined}
                      onChange={(event) => handleChange('closedAtLocal', event.target.value)}
                    />
                    {fieldErrors.closedAt && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.closedAt}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 4: Realized Metrics (Manual P&L & R Multiple) */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-outcome-heading`}>
                <header className="td-panel__header">
                  <span className="td-panel__icon">{OutcomeIcon}</span>
                  <h2 id={`${idPrefix}-outcome-heading`} className="td-panel__title">
                    Realized Metrics
                  </h2>
                </header>

                <div className="te-field-grid te-field-grid--3">
                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-grossPnl`} className="trades-field__label">
                      Gross P&amp;L ({activeTrade.currency})
                    </label>
                    <input
                      id={`${idPrefix}-grossPnl`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.grossPnl ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.grossPnl}
                      placeholder={!isClosedTarget ? 'Unavailable for OPEN' : 'Optional'}
                      disabled={isFormDisabled || !isClosedTarget}
                      aria-invalid={fieldErrors.grossPnl ? true : undefined}
                      onChange={(event) => handleChange('grossPnl', event.target.value)}
                    />
                    {fieldErrors.grossPnl && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.grossPnl}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-netPnl`} className="trades-field__label">
                      Net P&amp;L ({activeTrade.currency}){' '}
                      {isNetAuto && <span className="at-optional-tag">(Auto-calculated)</span>}
                    </label>
                    <input
                      id={`${idPrefix}-netPnl`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        isNetAuto ? ' trades-field__input--readonly' : ''
                      }${fieldErrors.netPnl ? ' trades-field__input--error' : ''}`}
                      value={displayedNetPnl}
                      placeholder={
                        !isClosedTarget
                          ? 'Unavailable for OPEN'
                          : isNetAuto
                            ? 'Calculated automatically'
                            : 'Optional'
                      }
                      disabled={isFormDisabled || !isClosedTarget}
                      readOnly={isNetAuto}
                      aria-readonly={isNetAuto ? true : undefined}
                      aria-invalid={fieldErrors.netPnl ? true : undefined}
                      data-net-pnl-mode={isNetAuto ? 'auto' : 'manual'}
                      onChange={(event) => {
                        if (!isNetAuto) {
                          handleChange('netPnl', event.target.value)
                        }
                      }}
                    />
                    {isNetAuto && (
                      <span className="trades-field__hint">
                        Auto-calculated: Gross P&amp;L − Fees − Swap Fee
                      </span>
                    )}
                    {fieldErrors.netPnl && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.netPnl}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-rMultiple`} className="trades-field__label">
                      R Multiple
                    </label>
                    <input
                      id={`${idPrefix}-rMultiple`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.rMultiple ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.rMultiple}
                      placeholder={!isClosedTarget ? 'Unavailable for OPEN' : 'Optional'}
                      disabled={isFormDisabled || !isClosedTarget}
                      aria-invalid={fieldErrors.rMultiple ? true : undefined}
                      onChange={(event) => handleChange('rMultiple', event.target.value)}
                    />
                    {fieldErrors.rMultiple && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.rMultiple}
                      </span>
                    )}
                  </div>
                </div>

                <p className="te-recalc-note">
                  {isClosedTarget
                    ? isNetAuto
                      ? 'Net P&L is automatically calculated as Gross P&L − Fees − Swap Fee when all three inputs are provided. R Multiple remains optional and manual.'
                      : 'When Gross P&L, Fees, and Swap Fee are all provided, Net P&L calculates automatically. Otherwise enter Net P&L manually or leave blank for NULL.'
                    : 'Available when status is CLOSED. OPEN trades keep Gross P&L, Net P&L, and R Multiple empty.'}
                </p>
              </section>

              {/* Section 5: Notes */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-notes-heading`}>
                <header className="td-panel__header">
                  <span className="td-panel__icon">{NoteIcon}</span>
                  <h2 id={`${idPrefix}-notes-heading`} className="td-panel__title">
                    Notes
                  </h2>
                </header>

                <div className="trades-field trades-field--full">
                  <label htmlFor={`${idPrefix}-notes`} className="dash-kpi-card__sr-only">
                    Trade Notes
                  </label>
                  <textarea
                    id={`${idPrefix}-notes`}
                    rows={3}
                    maxLength={10000}
                    className={`trades-field__input trades-field__textarea${
                      fieldErrors.notes ? ' trades-field__input--error' : ''
                    }`}
                    value={formValues.notes}
                    placeholder="Add execution notes, emotions, or lessons learned..."
                    disabled={isFormDisabled}
                    aria-invalid={fieldErrors.notes ? true : undefined}
                    onChange={(event) => handleChange('notes', event.target.value)}
                  />
                  {fieldErrors.notes && (
                    <span className="trades-field__error" role="alert">
                      {fieldErrors.notes}
                    </span>
                  )}
                </div>
              </section>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}
