import React, { useEffect, useId, useRef, useState } from 'react'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { TradeScreenshotsWorkspace } from '../components/trades/TradeScreenshotsWorkspace.tsx'
import { tradesApi } from '../services/tradesApi.ts'
import type { UserResponse } from '../types/auth.ts'
import type { AssetClass, TradeSide, TradeStatus } from '../types/dashboard.ts'
import type { TradeScreenshotListResponse } from '../types/screenshots.ts'
import type { TradeDetailResponse } from '../types/trades.ts'
import { isValidTradeId } from '../utils/authRoute.ts'
import { KPI_UNAVAILABLE } from '../utils/dashboardFormat.ts'
import {
  ASSET_CLASS_OPTIONS,
  buildTradeUpdatePayload,
  createTradeEditFormValues,
  mapApiFieldErrors,
  TRADE_SIDE_OPTIONS,
  validateTradeEditForm,
  type TradeEditFieldErrors,
  type TradeEditFormValues,
} from '../utils/tradeEditValidation.ts'

export interface EditJournalPageProps {
  tradeId: string
  user: UserResponse | null
  onNavigate?: (route: AppWorkspaceRoute) => void
  onBackToJournal: () => void
  onCancel: () => void
  onSaved?: (updated: TradeDetailResponse) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    status: 'loading' | 'ready' | 'not-found' | 'error'
    trade?: TradeDetailResponse | null
    error?: string | null
    values?: TradeEditFormValues | null
    fieldErrors?: TradeEditFieldErrors
    submitError?: string | null
    saveNotice?: string | null
    isSaving?: boolean
    screenshotsInitialState?: {
      status: 'loading' | 'ready' | 'error'
      data?: TradeScreenshotListResponse | null
      error?: string | null
    }
  }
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

const GalleryIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 15l-5-5L5 20" />
  </svg>
)

export const EditJournalPage: React.FC<EditJournalPageProps> = ({
  tradeId,
  user,
  onNavigate,
  onBackToJournal,
  onCancel,
  onSaved,
  initialState,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isInvalidId = !isValidTradeId(tradeId)
  const hasInitial = initialState !== undefined
  const idPrefix = useId()
  const formId = `${idPrefix}-edit-journal-form`

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>(
    initialState?.status ?? (isInvalidId ? 'not-found' : 'loading'),
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialState?.trade ?? null)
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
  const [saveNotice, setSaveNotice] = useState<string | null>(initialState?.saveNotice ?? null)
  const [isSaving, setIsSaving] = useState(initialState?.isSaving ?? false)
  const [screenshotTotal, setScreenshotTotal] = useState<number | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)
  const savingRef = useRef(false)
  const requestSeqRef = useRef(0)

  // Fetch trade details only (account & strategy are read-only in Edit Journal).
  useEffect(() => {
    if (hasInitial && reloadNonce === 0) {
      return
    }
    if (!isValidTradeId(tradeId)) {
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
        if (result.code === 'ABORTED') return
        if (result.code === 'NOT_FOUND') {
          setTrade(null)
          setFormValues(null)
          setLoadError('Trade was not found or you do not have permission to edit it.')
          setLoadStatus('not-found')
          return
        }
        setTrade(null)
        setFormValues(null)
        setLoadError(result.message)
        setLoadStatus('error')
        return
      }

      setTrade(result.data)
      setFormValues(createTradeEditFormValues(result.data))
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
    loadStatus === 'ready' &&
    trade &&
    (hasInitial || trade.id.toLowerCase() === tradeId.trim().toLowerCase())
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
  const isClosingFromOpen = activeTrade?.status === 'OPEN' && isClosedTarget
  const canChangeStatus = activeTrade?.status === 'OPEN'

  const handleChange = <K extends keyof TradeEditFormValues>(
    field: K,
    value: TradeEditFormValues[K],
  ) => {
    setFormValues((prev) => (prev ? { ...prev, [field]: value } : prev))
    setSubmitError(null)
    setSaveNotice(null)
    const mappedKey: keyof TradeEditFieldErrors =
      field === 'openedAtLocal' ? 'openedAt' : field === 'closedAtLocal' ? 'closedAt' : field
    setFieldErrors((prev) => {
      if (!prev[mappedKey]) return prev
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

    const errors = validateTradeEditForm(formValues, activeTrade)
    // Immutable fields in Edit Journal are never validated as user-changed edits.
    delete errors.accountId
    delete errors.strategyId

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setSubmitError('Please fix the highlighted fields before saving.')
      return
    }

    const payload = buildTradeUpdatePayload(formValues, activeTrade)
    // Guarantee immutable fields are never sent from Edit Journal.
    delete payload.accountId
    delete payload.strategyId

    if (Object.keys(payload).length === 0) {
      setSaveNotice(null)
      setSubmitError('No trade information changes to save.')
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setSubmitError(null)
    setSaveNotice(null)
    setFieldErrors({})

    const result = await tradesApi.updateTrade(activeTrade.id, payload)
    savingRef.current = false
    setIsSaving(false)

    if (!result.ok) {
      setFieldErrors(mapApiFieldErrors(result.fieldErrors))
      setSubmitError(result.message)
      return
    }

    setTrade(result.data)
    setFormValues(createTradeEditFormValues(result.data))
    setSaveNotice(
      `Trade #${result.data.tradeNumber} (${result.data.instrument}) saved successfully.`,
    )
    onSaved?.(result.data)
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
        activeRoute="journal"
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
                  disabled={isSaving}
                  onClick={onBackToJournal}
                >
                  Journal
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
                <span className="td-breadcrumb__current" aria-current="page">
                  Edit Journal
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

        <main className="dash-content te-content journal-edit-content" aria-label="Edit journal">
          {/* Page Hero Header */}
          <div className="te-hero">
            <div className="td-hero__left">
              <button
                type="button"
                className="td-back-btn"
                disabled={isSaving}
                aria-label="Back to Journal"
                title="Back to Journal"
                onClick={isInvalidId ? onBackToJournal : onCancel}
              >
                {BackArrowIcon}
              </button>

              <div className="td-hero__heading">
                <div className="td-hero__title-row">
                  <h1 className="td-hero__title">Edit Journal</h1>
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
                onClick={isInvalidId ? onBackToJournal : onCancel}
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
              <span className="dash-kpi-card__sr-only">Loading journal entry for editing</span>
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
                onClick={onBackToJournal}
              >
                Back to Journal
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
                  Back to Journal
                </button>
              </div>
            </section>
          )}

          {/* Unified Edit Journal Workspace: Section A (Trade Information) + Section B (Screenshots & Analysis) */}
          {effectiveStatus === 'ready' && activeTrade && formValues && (
            <div className="journal-edit-sections">
              {isArchived && (
                <div className="dash-banner dash-banner--info" role="status">
                  This trading account is archived and read-only. Trade information cannot be
                  edited.
                </div>
              )}

              {saveNotice && (
                <div
                  className="dash-banner trades-banner--success journal-edit-notice"
                  role="status"
                  aria-live="polite"
                >
                  <span>{saveNotice}</span>
                  <div className="journal-edit-notice__actions">
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost journal-edit-notice__btn"
                      onClick={onCancel}
                    >
                      Back to Journal
                    </button>
                    <button
                      type="button"
                      className="trades-banner__dismiss"
                      aria-label="Dismiss notification"
                      onClick={() => setSaveNotice(null)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="dash-banner dash-banner--error" role="alert">
                  <span>{submitError}</span>
                </div>
              )}

              {/* Section A: Trade Information */}
              <section
                className="journal-edit-group"
                aria-labelledby={`${idPrefix}-section-a-heading`}
                data-edit-journal-section="trade-info"
              >
                <div className="journal-edit-group__header">
                  <span className="journal-edit-group__eyebrow">Section A</span>
                  <h2 id={`${idPrefix}-section-a-heading`} className="journal-edit-group__title">
                    Trade Information
                  </h2>
                </div>

                <form
                  id={formId}
                  className="te-form"
                  onSubmit={handleSubmit}
                  noValidate
                >
                  {/* Read-only Immutable Identification Strip */}
                  <section
                    className="te-meta-strip"
                    aria-label="Read-only trade identification"
                    data-edit-journal-immutable="true"
                  >
                    <div className="te-meta-item" data-immutable-field="tradeNumber">
                      <span className="te-meta-item__label">Trade # (Read-only)</span>
                      <span className="te-meta-item__value">#{activeTrade.tradeNumber}</span>
                    </div>
                    <div className="te-meta-item" data-immutable-field="accountName">
                      <span className="te-meta-item__label">Trading Account (Read-only)</span>
                      <span className="te-meta-item__value">{activeTrade.accountName}</span>
                    </div>
                    <div className="te-meta-item" data-immutable-field="currency">
                      <span className="te-meta-item__label">Currency (Read-only)</span>
                      <span className="te-meta-item__value">{activeTrade.currency}</span>
                    </div>
                    <div className="te-meta-item" data-immutable-field="strategyName">
                      <span className="te-meta-item__label">Strategy (Read-only)</span>
                      <span className="te-meta-item__value">
                        {activeTrade.strategyName?.trim() || KPI_UNAVAILABLE}
                      </span>
                    </div>
                  </section>

                  {/* Setup & Prices */}
                  <div className="te-sections-grid">
                    <section className="td-panel" aria-labelledby={`${idPrefix}-setup-heading`}>
                      <header className="td-panel__header">
                        <span className="td-panel__icon">{SetupIcon}</span>
                        <h3 id={`${idPrefix}-setup-heading`} className="td-panel__title">
                          Trade Setup
                        </h3>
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
                          <label htmlFor={`${idPrefix}-status`} className="trades-field__label">
                            Status *
                          </label>
                          {canChangeStatus ? (
                            <select
                              id={`${idPrefix}-status`}
                              className="trades-field__input"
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
                              className="dash-trade-badge td-status-badge td-status-badge--closed journal-edit-status-static"
                              title="Closed trades cannot be reopened"
                            >
                              CLOSED (Cannot reopen)
                            </span>
                          )}
                          {fieldErrors.status && (
                            <span className="trades-field__error" role="alert">
                              {fieldErrors.status}
                            </span>
                          )}
                        </div>

                        <div className="trades-field te-field--span2">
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

                    <section className="td-panel" aria-labelledby={`${idPrefix}-prices-heading`}>
                      <header className="td-panel__header">
                        <span className="td-panel__icon">{PriceIcon}</span>
                        <h3 id={`${idPrefix}-prices-heading`} className="td-panel__title">
                          Prices &amp; Risk
                        </h3>
                      </header>

                      <div className="te-field-grid te-field-grid--2">
                        <div className="trades-field">
                          <label htmlFor={`${idPrefix}-entryPrice`} className="trades-field__label">
                            Entry Price *
                          </label>
                          <input
                            id={`${idPrefix}-entryPrice`}
                            type="text"
                            inputMode="decimal"
                            className={`trades-field__input${
                              fieldErrors.entryPrice ? ' trades-field__input--error' : ''
                            }`}
                            value={formValues.entryPrice}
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
                            Exit Price {isClosedTarget ? '*' : ''}
                          </label>
                          <input
                            id={`${idPrefix}-exitPrice`}
                            type="text"
                            inputMode="decimal"
                            className={`trades-field__input${
                              fieldErrors.exitPrice ? ' trades-field__input--error' : ''
                            }`}
                            value={formValues.exitPrice}
                            placeholder={isClosedTarget ? 'Required to close' : 'Unavailable for OPEN'}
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

                  {/* Costs & Timestamps */}
                  <section className="td-panel" aria-labelledby={`${idPrefix}-costs-heading`}>
                    <header className="td-panel__header">
                      <span className="td-panel__icon">{CostIcon}</span>
                      <h3 id={`${idPrefix}-costs-heading`} className="td-panel__title">
                        Costs &amp; Timestamps
                      </h3>
                    </header>

                    <div className="te-field-grid te-field-grid--4">
                      <div className="trades-field">
                        <label htmlFor={`${idPrefix}-fees`} className="trades-field__label">
                          Fees ({activeTrade.currency}) *
                        </label>
                        <input
                          id={`${idPrefix}-fees`}
                          type="text"
                          inputMode="decimal"
                          className={`trades-field__input${
                            fieldErrors.fees ? ' trades-field__input--error' : ''
                          }`}
                          value={formValues.fees}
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
                          Swap Fee ({activeTrade.currency}) *
                        </label>
                        <input
                          id={`${idPrefix}-swapFee`}
                          type="text"
                          inputMode="decimal"
                          className={`trades-field__input${
                            fieldErrors.swapFee ? ' trades-field__input--error' : ''
                          }`}
                          value={formValues.swapFee}
                          disabled={isFormDisabled}
                          aria-invalid={fieldErrors.swapFee ? true : undefined}
                          onChange={(event) => handleChange('swapFee', event.target.value)}
                        />
                        <span className="trades-field__hint">
                          Positive = charge, negative = credit.
                        </span>
                        {fieldErrors.swapFee && (
                          <span className="trades-field__error" role="alert">
                            {fieldErrors.swapFee}
                          </span>
                        )}
                      </div>

                      <div className="trades-field">
                        <label htmlFor={`${idPrefix}-openedAt`} className="trades-field__label">
                          Opened At (local time) *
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
                          Closed At (local time) {isClosedTarget ? '*' : ''}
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

                  {/* Realized Metrics */}
                  <section className="td-panel" aria-labelledby={`${idPrefix}-outcome-heading`}>
                    <header className="td-panel__header">
                      <span className="td-panel__icon">{OutcomeIcon}</span>
                      <h3 id={`${idPrefix}-outcome-heading`} className="td-panel__title">
                        Realized Metrics
                      </h3>
                    </header>

                    <div className="te-field-grid te-field-grid--3">
                      <div className="trades-field">
                        <label htmlFor={`${idPrefix}-grossPnl`} className="trades-field__label">
                          Gross P&amp;L ({activeTrade.currency})
                          {isClosedTarget && !isClosingFromOpen ? ' *' : ''}
                        </label>
                        <input
                          id={`${idPrefix}-grossPnl`}
                          type="text"
                          inputMode="decimal"
                          className={`trades-field__input${
                            fieldErrors.grossPnl ? ' trades-field__input--error' : ''
                          }`}
                          value={formValues.grossPnl}
                          placeholder={
                            !isClosedTarget
                              ? 'Unavailable for OPEN'
                              : isClosingFromOpen
                                ? 'Optional (auto-calculated)'
                                : '0.00'
                          }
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
                          Net P&amp;L ({activeTrade.currency})
                          {isClosedTarget && !isClosingFromOpen ? ' *' : ''}
                        </label>
                        <input
                          id={`${idPrefix}-netPnl`}
                          type="text"
                          inputMode="decimal"
                          className={`trades-field__input${
                            fieldErrors.netPnl ? ' trades-field__input--error' : ''
                          }`}
                          value={formValues.netPnl}
                          placeholder={
                            !isClosedTarget
                              ? 'Unavailable for OPEN'
                              : isClosingFromOpen
                                ? 'Optional (auto-calculated)'
                                : '0.00'
                          }
                          disabled={isFormDisabled || !isClosedTarget}
                          aria-invalid={fieldErrors.netPnl ? true : undefined}
                          onChange={(event) => handleChange('netPnl', event.target.value)}
                        />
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
                          placeholder={
                            !isClosedTarget
                              ? 'Unavailable for OPEN'
                              : isClosingFromOpen
                                ? 'Optional (auto-calculated)'
                                : 'Optional'
                          }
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
                        ? isClosingFromOpen
                          ? 'Leave blank when closing to auto-calculate initial values, or enter manual Gross P&L, Net P&L, and R Multiple (up to 4 decimals).'
                          : 'Manually entered Gross P&L, Net P&L, and R Multiple values are saved verbatim (up to 4 decimals) and are not overwritten when editing other fields.'
                        : 'Available when status is CLOSED. OPEN trades keep Gross P&L, Net P&L, and R Multiple empty.'}
                    </p>
                  </section>

                  {/* Notes */}
                  <section className="td-panel" aria-labelledby={`${idPrefix}-notes-heading`}>
                    <header className="td-panel__header">
                      <span className="td-panel__icon">{NoteIcon}</span>
                      <h3 id={`${idPrefix}-notes-heading`} className="td-panel__title">
                        Notes
                      </h3>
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
              </section>

              {/* Section B: Screenshots & Analysis (reuses existing TradeScreenshotsWorkspace verbatim) */}
              <section
                className="journal-edit-group"
                aria-labelledby={`${idPrefix}-section-b-heading`}
                data-edit-journal-section="screenshots"
              >
                <div className="journal-edit-group__header journal-edit-group__header--row">
                  <div className="journal-edit-group__heading">
                    <span className="journal-edit-group__eyebrow">Section B</span>
                    <div className="journal-edit-group__title-row">
                      <span className="journal-section__icon">{GalleryIcon}</span>
                      <h2
                        id={`${idPrefix}-section-b-heading`}
                        className="journal-edit-group__title"
                      >
                        Screenshots &amp; Analysis
                      </h2>
                      {screenshotTotal !== null && screenshotTotal > 0 && (
                        <span className="td-ss-total-badge">
                          {screenshotTotal} {screenshotTotal === 1 ? 'file' : 'files'}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="journal-edit-group__note">
                    {isArchived
                      ? 'This trading account is archived. Existing screenshots remain viewable and downloadable, but uploads and deletions are disabled.'
                      : 'Screenshot uploads and deletions are saved immediately and are independent of Save Changes.'}
                  </p>
                </div>

                <TradeScreenshotsWorkspace
                  tradeId={activeTrade.id}
                  tradeNumber={activeTrade.tradeNumber}
                  instrument={activeTrade.instrument}
                  readOnly={isArchived}
                  onCountsChange={({ entryTotal, exitTotal }) =>
                    setScreenshotTotal(entryTotal + exitTotal)
                  }
                  initialState={initialState?.screenshotsInitialState}
                />
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
