import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  DashboardSidebar,
  type AppWorkspaceRoute,
} from '../components/dashboard/DashboardSidebar.tsx'
import { PendingScreenshotsSection } from '../components/trades/PendingScreenshotsSection.tsx'
import { screenshotsApi } from '../services/screenshotsApi.ts'
import { strategyApi } from '../services/strategyApi.ts'
import { tradesApi } from '../services/tradesApi.ts'
import { tradingAccountApi } from '../services/tradingAccountApi.ts'
import type { UserResponse } from '../types/auth.ts'
import type { TradeSide, TradeStatus, TradingAccount } from '../types/dashboard.ts'
import type { ScreenshotCategory, ScreenshotTimeframe } from '../types/screenshots.ts'
import type { StrategyResponse } from '../types/strategy.ts'
import type { TradeDetailResponse } from '../types/trades.ts'
import {
  uploadPendingScreenshotBatches,
  type PendingScreenshotItem,
} from '../utils/pendingScreenshots.ts'
import {
  buildTradeCreatePayload,
  computeHybridNetPnl,
  createInitialTradeCreateFormValues,
  getEligibleTradingAccounts,
  mapCreateApiFieldErrors,
  TRADE_SIDE_OPTIONS,
  TRADE_STATUS_OPTIONS,
  validateTradeCreateForm,
  type TradeCreateFieldErrors,
  type TradeCreateFieldKey,
  type TradeCreateFormValues,
} from '../utils/tradeCreateValidation.ts'

export interface AddTradePageProps {
  user: UserResponse | null
  onNavigate?: (route: AppWorkspaceRoute) => void
  onCancel: () => void
  onSaved: (created: TradeDetailResponse, uploadedScreenshotCount?: number) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialState?: {
    status: 'loading' | 'ready' | 'empty-accounts' | 'error'
    accounts?: TradingAccount[]
    strategies?: StrategyResponse[]
    error?: string | null
    strategiesError?: string | null
    values?: TradeCreateFormValues
    fieldErrors?: TradeCreateFieldErrors
    submitError?: string | null
    isSaving?: boolean
    pendingScreenshots?: PendingScreenshotItem[]
    createdTrade?: TradeDetailResponse | null
    screenshotFailureMessage?: string | null
  }
}

const MAX_NOTES_LENGTH = 10000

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

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `ss-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const BackArrowIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
    <path d="M19 12H5" />
    <path d="M11 6l-6 6 6 6" />
  </svg>
)

const InfoIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 17v-5M9 17V7M14 17v-6M19 17V5" />
  </svg>
)

const ExecutionIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

const FinancialIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v10M9.5 9.5c0-1.1 1.12-2 2.5-2s2.5.9 2.5 2-1.12 2-2.5 2-2.5.9-2.5 2 1.12 2 2.5 2 2.5-.9 2.5-2" />
  </svg>
)

const ScreenshotIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 15l-5-5L5 20" />
  </svg>
)

const NoteIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)

export const AddTradePage: React.FC<AddTradePageProps> = ({
  user,
  onNavigate,
  onCancel,
  onSaved,
  initialState,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const hasInitial = initialState !== undefined
  const idPrefix = useId()
  const formId = `${idPrefix}-add-trade-form`

  const initialEligibleAccounts = getEligibleTradingAccounts(initialState?.accounts ?? [])
  const initialDefaultAccountId =
    initialEligibleAccounts.length === 1 ? initialEligibleAccounts[0].id : ''

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'empty-accounts' | 'error'>(
    initialState?.status ?? 'loading',
  )
  const [eligibleAccounts, setEligibleAccounts] = useState<TradingAccount[]>(initialEligibleAccounts)
  const [strategies, setStrategies] = useState<StrategyResponse[]>(initialState?.strategies ?? [])
  const [loadError, setLoadError] = useState<string | null>(initialState?.error ?? null)
  const [strategiesLoadError, setStrategiesLoadError] = useState<string | null>(
    initialState?.strategiesError ?? null,
  )
  const [formValues, setFormValues] = useState<TradeCreateFormValues>(() =>
    initialState?.values ?? createInitialTradeCreateFormValues(initialDefaultAccountId),
  )
  const [fieldErrors, setFieldErrors] = useState<TradeCreateFieldErrors>(
    initialState?.fieldErrors ?? {},
  )
  const [submitError, setSubmitError] = useState<string | null>(initialState?.submitError ?? null)
  const [isSaving, setIsSaving] = useState(initialState?.isSaving ?? false)
  const [savePhaseLabel, setSavePhaseLabel] = useState<string>('Saving Trade...')

  const [pendingScreenshots, setPendingScreenshots] = useState<PendingScreenshotItem[]>(
    initialState?.pendingScreenshots ?? [],
  )
  const [createdTrade, setCreatedTrade] = useState<TradeDetailResponse | null>(
    initialState?.createdTrade ?? null,
  )
  const [screenshotFailureMessage, setScreenshotFailureMessage] = useState<string | null>(
    initialState?.screenshotFailureMessage ?? null,
  )

  const [reloadNonce, setReloadNonce] = useState(0)
  const savingRef = useRef(false)
  const createdTradeRef = useRef<TradeDetailResponse | null>(initialState?.createdTrade ?? null)
  const previewUrlsRef = useRef<Set<string>>(new Set())
  const requestSeqRef = useRef(0)

  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      for (const url of urls) {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(url)
        }
      }
      urls.clear()
    }
  }, [])

  useEffect(() => {
    if (hasInitial && reloadNonce === 0) {
      return
    }

    const controller = new AbortController()
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    void Promise.all([
      tradingAccountApi.getTradingAccounts({ signal: controller.signal }),
      strategyApi.getStrategies({ signal: controller.signal }),
    ]).then(([accountsResult, strategiesResult]) => {
      if (controller.signal.aborted || requestSeqRef.current !== seq) {
        return
      }

      if (!accountsResult.ok) {
        if (accountsResult.code === 'ABORTED') {
          return
        }
        setEligibleAccounts([])
        setLoadError(accountsResult.message)
        setLoadStatus('error')
        return
      }

      const activeAccounts = getEligibleTradingAccounts(accountsResult.data.accounts)
      setEligibleAccounts(activeAccounts)
      setLoadError(null)

      if (strategiesResult.ok) {
        setStrategies(strategiesResult.data.strategies)
        setStrategiesLoadError(null)
      } else if (strategiesResult.code !== 'ABORTED') {
        setStrategies([])
        setStrategiesLoadError(strategiesResult.message)
      }

      if (activeAccounts.length === 0) {
        setLoadStatus('empty-accounts')
        return
      }

      setFormValues((prev) => {
        if (prev.accountId && activeAccounts.some((acc) => acc.id === prev.accountId)) {
          return prev
        }
        // Automatically select only when the user has exactly one eligible account.
        if (activeAccounts.length === 1) {
          return { ...prev, accountId: activeAccounts[0].id }
        }
        return { ...prev, accountId: '' }
      })
      setLoadStatus('ready')
    })

    return () => {
      controller.abort()
    }
  }, [hasInitial, reloadNonce])

  const selectedAccount =
    eligibleAccounts.find((account) => account.id === formValues.accountId) ?? null
  const currency = selectedAccount?.currency ?? createdTrade?.currency ?? null
  const isClosed = formValues.status === 'CLOSED'
  const isTradeLocked = createdTrade !== null
  const isFormDisabled = isSaving || isTradeLocked
  const isClosingDisabled = isFormDisabled || !isClosed
  const hybridNet = isClosed
    ? computeHybridNetPnl(formValues.grossPnl, formValues.fees, formValues.swapFee)
    : ({ mode: 'manual' } as const)
  const isNetAuto = isClosed && hybridNet.mode === 'auto'
  const displayedNetPnl = isNetAuto ? hybridNet.value : formValues.netPnl

  const handleStatusChange = (nextStatus: TradeStatus) => {
    if (nextStatus !== 'OPEN' && nextStatus !== 'CLOSED') {
      return
    }
    setSubmitError(null)
    setFormValues((prev) =>
      nextStatus === 'OPEN'
        ? {
            ...prev,
            status: 'OPEN',
            exitPrice: '',
            closedAtLocal: '',
            grossPnl: '',
            netPnl: '',
            rMultiple: '',
          }
        : { ...prev, status: 'CLOSED' },
    )
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.status
      if (nextStatus === 'OPEN') {
        delete next.exitPrice
        delete next.closedAt
        delete next.grossPnl
        delete next.netPnl
        delete next.rMultiple
      }
      return next
    })
  }

  const handleChange = <K extends keyof TradeCreateFormValues>(
    field: K,
    value: TradeCreateFormValues[K],
  ) => {
    setFormValues((prev) => ({ ...prev, [field]: value }))
    setSubmitError(null)
    const mappedKey: TradeCreateFieldKey =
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

  const handleAddFiles = useCallback(
    (category: ScreenshotCategory, timeframe: ScreenshotTimeframe, files: File[]) => {
      const additions: PendingScreenshotItem[] = files.map((file) => {
        let previewUrl: string | null = null
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          previewUrl = URL.createObjectURL(file)
          previewUrlsRef.current.add(previewUrl)
        }
        return {
          localId: createLocalId(),
          category,
          timeframe,
          file,
          previewUrl,
          status: 'pending',
          errorMessage: null,
        }
      })
      setPendingScreenshots((prev) => [...prev, ...additions])
      setScreenshotFailureMessage(null)
    },
    [],
  )

  const handleRemoveScreenshot = useCallback((localId: string) => {
    setPendingScreenshots((prev) => {
      const target = prev.find((item) => item.localId === localId)
      if (target?.previewUrl) {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(target.previewUrl)
        }
        previewUrlsRef.current.delete(target.previewUrl)
      }
      return prev.filter((item) => item.localId !== localId)
    })
  }, [])

  const uploadRemainingScreenshots = async (trade: TradeDetailResponse) => {
    const itemsToUpload = pendingScreenshots
    const hasPending = itemsToUpload.some((item) => item.status !== 'uploaded')
    if (!hasPending) {
      const uploadedTotal = itemsToUpload.filter((item) => item.status === 'uploaded').length
      onSaved(trade, uploadedTotal)
      return
    }

    setSavePhaseLabel('Uploading Screenshots...')
    const outcome = await uploadPendingScreenshotBatches(
      trade.id,
      itemsToUpload,
      (tradeId, category, timeframe, files) =>
        screenshotsApi.uploadScreenshots(tradeId, category, timeframe, files),
      (updated) => setPendingScreenshots(updated),
    )

    if (outcome.failedCount > 0) {
      const detail = outcome.errorMessages.join(' ')
      setScreenshotFailureMessage(
        `Trade #${trade.tradeNumber} (${trade.instrument}) was saved, but ${outcome.failedCount} ${
          outcome.failedCount === 1 ? 'screenshot' : 'screenshots'
        } failed to upload. ${detail} You can retry below without creating a duplicate trade.`,
      )
      return
    }

    const totalUploaded = outcome.updatedItems.filter((item) => item.status === 'uploaded').length
    setScreenshotFailureMessage(null)
    onSaved(trade, totalUploaded)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loadStatus !== 'ready' || savingRef.current) {
      return
    }

    // Never create a duplicate trade when retrying failed screenshot uploads.
    if (createdTradeRef.current) {
      savingRef.current = true
      setIsSaving(true)
      setSubmitError(null)
      await uploadRemainingScreenshots(createdTradeRef.current)
      savingRef.current = false
      setIsSaving(false)
      setSavePhaseLabel('Saving Trade...')
      return
    }

    const errors = validateTradeCreateForm(formValues, eligibleAccounts)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setSubmitError('Please fix the highlighted fields before saving.')
      return
    }

    const payload = buildTradeCreatePayload(formValues)

    savingRef.current = true
    setIsSaving(true)
    setSavePhaseLabel('Saving Trade...')
    setSubmitError(null)
    setFieldErrors({})

    const result = await tradesApi.createTrade(payload)
    if (!result.ok) {
      savingRef.current = false
      setIsSaving(false)
      setFieldErrors(mapCreateApiFieldErrors(result.fieldErrors))
      setSubmitError(result.message)
      return
    }

    createdTradeRef.current = result.data
    setCreatedTrade(result.data)

    const hasPending = pendingScreenshots.some((item) => item.status !== 'uploaded')
    if (hasPending) {
      await uploadRemainingScreenshots(result.data)
      savingRef.current = false
      setIsSaving(false)
      setSavePhaseLabel('Saving Trade...')
      return
    }

    savingRef.current = false
    setIsSaving(false)
    onSaved(result.data, 0)
  }

  const handleRetry = () => {
    setLoadStatus('loading')
    setLoadError(null)
    setReloadNonce((n) => n + 1)
  }

  const displayName = getUserDisplayName(user)
  const initials = getUserInitials(user)
  const hasFailedScreenshots = pendingScreenshots.some((item) => item.status === 'failed')

  return (
    <div className="dash-shell">
      <DashboardSidebar
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="add-trade"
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
                <span className="td-breadcrumb__current" aria-current="page">
                  Add Trade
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

        <main className="dash-content te-content at-content" aria-label="Add trade">
          {/* Page Hero Header */}
          <div className="te-hero">
            <div className="td-hero__left">
              <button
                type="button"
                className="td-back-btn"
                disabled={isSaving}
                aria-label="Go back"
                title="Go back"
                onClick={createdTrade ? () => onSaved(createdTrade, 0) : onCancel}
              >
                {BackArrowIcon}
              </button>

              <div className="td-hero__heading">
                <div className="td-hero__title-row">
                  <h1 className="td-hero__title">Add Trade</h1>
                </div>
                <p className="td-hero__subtitle">
                  Provide Instrument, Side, Status, Trading Account, and Quantity. All other fields, manual financial values, and screenshots are optional.
                </p>
              </div>
            </div>
          </div>

          {/* Loading Skeleton */}
          {loadStatus === 'loading' && (
            <div className="te-skeleton" role="status" aria-live="polite" aria-busy="true">
              <span className="dash-kpi-card__sr-only">Loading accounts and strategies</span>
              <div className="td-skeleton-block at-skeleton__panel" aria-hidden="true" />
              <div className="td-skeleton-block at-skeleton__panel" aria-hidden="true" />
              <div className="td-skeleton-block at-skeleton__panel" aria-hidden="true" />
            </div>
          )}

          {/* Error Loading Accounts */}
          {loadStatus === 'error' && (
            <section className="dash-state-card dash-state-card--error td-state-card" role="alert">
              <h2 className="dash-state-card__title">Unable to load trading accounts</h2>
              <p className="dash-state-card__message">
                {loadError ?? 'Something went wrong while loading your trading accounts.'}
              </p>
              <div className="td-state-actions">
                <button type="button" className="dash-btn dash-btn--gold" onClick={handleRetry}>
                  Retry
                </button>
                <button type="button" className="dash-btn dash-btn--ghost" onClick={onCancel}>
                  Cancel
                </button>
              </div>
            </section>
          )}

          {/* Empty Eligible Accounts State */}
          {loadStatus === 'empty-accounts' && (
            <section className="dash-state-card td-state-card" aria-live="polite">
              <h2 className="dash-state-card__title">No eligible trading accounts</h2>
              <p className="dash-state-card__message">
                The database requires an active, non-archived trading account for every trade.
                Archived accounts are read-only and cannot receive new trades.
              </p>
              <div className="td-state-actions">
                <button type="button" className="dash-btn dash-btn--gold" onClick={handleRetry}>
                  Refresh Accounts
                </button>
                <button type="button" className="dash-btn dash-btn--ghost" onClick={onCancel}>
                  Go Back
                </button>
              </div>
            </section>
          )}

          {/* Main Add Trade Form */}
          {loadStatus === 'ready' && (
            <form id={formId} className="te-form" onSubmit={handleSubmit} noValidate>
              {screenshotFailureMessage && (
                <div className="dash-banner dash-banner--info" role="alert">
                  <span>{screenshotFailureMessage}</span>
                </div>
              )}

              {submitError && (
                <div className="dash-banner dash-banner--error" role="alert">
                  <span>{submitError}</span>
                </div>
              )}

              {/* Trade Information */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-info-heading`}>
                <header className="at-panel__header">
                  <div className="at-panel__heading">
                    <span className="td-panel__icon">{InfoIcon}</span>
                    <div className="at-panel__titles">
                      <span className="at-section-eyebrow">Section A</span>
                      <h2 id={`${idPrefix}-info-heading`} className="td-panel__title">
                        Trade Information
                      </h2>
                    </div>
                  </div>
                  <p className="at-status-hint">
                    Trade # and Asset Class are determined automatically by the server.
                  </p>
                </header>

                <div className="te-field-grid te-field-grid--3">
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
                      placeholder="e.g. EURUSD, BTCUSD, XAUUSD"
                      disabled={isFormDisabled}
                      aria-required="true"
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
                    <label htmlFor={`${idPrefix}-side`} className="trades-field__label">
                      Side *
                    </label>
                    <select
                      id={`${idPrefix}-side`}
                      className={`trades-field__input${
                        fieldErrors.side ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.side}
                      disabled={isFormDisabled}
                      aria-required="true"
                      aria-invalid={fieldErrors.side ? true : undefined}
                      onChange={(event) => handleChange('side', event.target.value as TradeSide)}
                    >
                      {TRADE_SIDE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.side && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.side}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-status`} className="trades-field__label">
                      Status *
                    </label>
                    <select
                      id={`${idPrefix}-status`}
                      className={`trades-field__input${
                        fieldErrors.status ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.status}
                      disabled={isFormDisabled}
                      aria-required="true"
                      aria-invalid={fieldErrors.status ? true : undefined}
                      onChange={(event) => handleStatusChange(event.target.value as TradeStatus)}
                    >
                      {TRADE_STATUS_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <span className="trades-field__hint">
                      {isClosed
                        ? 'Closing fields are optional and entered manually.'
                        : 'Closing fields are disabled and kept empty for OPEN.'}
                    </span>
                    {fieldErrors.status && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.status}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-accountId`} className="trades-field__label">
                      Trading Account *
                    </label>
                    <select
                      id={`${idPrefix}-accountId`}
                      className={`trades-field__input${
                        fieldErrors.accountId ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.accountId}
                      disabled={isFormDisabled}
                      aria-required="true"
                      aria-invalid={fieldErrors.accountId ? true : undefined}
                      onChange={(event) => handleChange('accountId', event.target.value)}
                    >
                      <option value="">Select trading account</option>
                      {eligibleAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.currency} · {acc.accountType})
                        </option>
                      ))}
                    </select>
                    <span className="trades-field__hint">
                      {eligibleAccounts.length === 1
                        ? 'Your only active account is selected automatically.'
                        : 'Active, non-archived accounts only.'}
                    </span>
                    {fieldErrors.accountId && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.accountId}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-strategyId`} className="trades-field__label">
                      Strategy <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <select
                      id={`${idPrefix}-strategyId`}
                      className={`trades-field__input${
                        fieldErrors.strategyId ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.strategyId}
                      disabled={isFormDisabled}
                      aria-invalid={fieldErrors.strategyId ? true : undefined}
                      onChange={(event) => handleChange('strategyId', event.target.value)}
                    >
                      <option value="">No Strategy</option>
                      {strategies.map((strategy) => (
                        <option key={strategy.id} value={strategy.id}>
                          {strategy.archived ? `${strategy.name} (Archived)` : strategy.name}
                        </option>
                      ))}
                    </select>
                    {strategiesLoadError ? (
                      <span className="trades-field__hint">
                        Could not load strategies ({strategiesLoadError}).
                      </span>
                    ) : strategies.length === 0 ? (
                      <span className="trades-field__hint">
                        No strategies created yet. Leave blank if not needed.
                      </span>
                    ) : null}
                    {fieldErrors.strategyId && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.strategyId}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Execution Details */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-execution-heading`}>
                <header className="at-panel__header">
                  <div className="at-panel__heading">
                    <span className="td-panel__icon">{ExecutionIcon}</span>
                    <div className="at-panel__titles">
                      <span className="at-section-eyebrow">Section B</span>
                      <h2 id={`${idPrefix}-execution-heading`} className="td-panel__title">
                        Execution Details
                      </h2>
                    </div>
                  </div>
                  <p className="at-status-hint">
                    {isClosed
                      ? 'Entry Price, Exit Price, Opened At, and Closed At are optional.'
                      : 'Exit Price and Closed At are disabled for OPEN trades.'}
                  </p>
                </header>

                <div className="te-field-grid te-field-grid--3">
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
                      placeholder="e.g. 100"
                      disabled={isFormDisabled}
                      aria-required="true"
                      aria-invalid={fieldErrors.quantity ? true : undefined}
                      onChange={(event) => handleChange('quantity', event.target.value)}
                    />
                    {fieldErrors.quantity && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.quantity}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-entryPrice`} className="trades-field__label">
                      Entry Price <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-entryPrice`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.entryPrice ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.entryPrice}
                      placeholder="e.g. 1.0850"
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
                      Exit Price <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-exitPrice`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.exitPrice ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.exitPrice}
                      placeholder={isClosed ? 'Optional' : 'Unavailable for OPEN'}
                      disabled={isClosingDisabled}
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
                      Stop Loss <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-stopLoss`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.stopLoss ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.stopLoss}
                      placeholder="e.g. 1.0800"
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
                      Take Profit <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-takeProfit`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.takeProfit ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.takeProfit}
                      placeholder="e.g. 1.0950"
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

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-openedAt`} className="trades-field__label">
                      Opened At <span className="at-optional-tag">(Optional)</span>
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
                    <span className="trades-field__hint">
                      Leave blank to store NULL.
                    </span>
                    {fieldErrors.openedAt && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.openedAt}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-closedAt`} className="trades-field__label">
                      Closed At <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-closedAt`}
                      type="datetime-local"
                      className={`trades-field__input${
                        fieldErrors.closedAt ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.closedAtLocal}
                      disabled={isClosingDisabled}
                      aria-invalid={fieldErrors.closedAt ? true : undefined}
                      onChange={(event) => handleChange('closedAtLocal', event.target.value)}
                    />
                    <span className="trades-field__hint">
                      {isClosed ? 'Leave blank to store NULL.' : 'Unavailable for OPEN.'}
                    </span>
                    {fieldErrors.closedAt && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.closedAt}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Financial Information (All Manual, Zero Auto-Calculation) */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-financial-heading`}>
                <header className="at-panel__header">
                  <div className="at-panel__heading">
                    <span className="td-panel__icon">{FinancialIcon}</span>
                    <div className="at-panel__titles">
                      <span className="at-section-eyebrow">Section C</span>
                      <h2 id={`${idPrefix}-financial-heading`} className="td-panel__title">
                        Financial Information
                      </h2>
                    </div>
                  </div>
                  <p className="at-status-hint">
                    {currency
                      ? `Optional values (${currency}). Net P&L auto-calculates when Gross P&L, Fees, and Swap Fee are all provided.`
                      : 'Optional values. Net P&L auto-calculates when Gross P&L, Fees, and Swap Fee are all provided.'}
                  </p>
                </header>

                <div className="te-field-grid te-field-grid--3">
                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-plannedRisk`} className="trades-field__label">
                      Planned Risk{currency ? ` (${currency})` : ''}{' '}
                      <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-plannedRisk`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.plannedRisk ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.plannedRisk}
                      placeholder="0 or positive"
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

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-fees`} className="trades-field__label">
                      Fees{currency ? ` (${currency})` : ''}{' '}
                      <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-fees`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.fees ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.fees}
                      placeholder="0 or positive"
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
                      Swap Fee{currency ? ` (${currency})` : ''}{' '}
                      <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-swapFee`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.swapFee ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.swapFee}
                      placeholder="Signed (+ charge / - credit)"
                      disabled={isFormDisabled}
                      aria-invalid={fieldErrors.swapFee ? true : undefined}
                      onChange={(event) => handleChange('swapFee', event.target.value)}
                    />
                    {fieldErrors.swapFee && (
                      <span className="trades-field__error" role="alert">
                        {fieldErrors.swapFee}
                      </span>
                    )}
                  </div>

                  <div className="trades-field">
                    <label htmlFor={`${idPrefix}-grossPnl`} className="trades-field__label">
                      Gross P&amp;L{currency ? ` (${currency})` : ''}{' '}
                      <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-grossPnl`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.grossPnl ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.grossPnl}
                      placeholder={isClosed ? 'Manual (negative allowed)' : 'Unavailable for OPEN'}
                      disabled={isClosingDisabled}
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
                      Net P&amp;L{currency ? ` (${currency})` : ''}{' '}
                      <span className="at-optional-tag">
                        {isNetAuto ? '(Auto-calculated)' : '(Optional)'}
                      </span>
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
                        !isClosed
                          ? 'Unavailable for OPEN'
                          : isNetAuto
                            ? 'Calculated automatically'
                            : 'Manual (negative allowed)'
                      }
                      disabled={isClosingDisabled}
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
                      R Multiple <span className="at-optional-tag">(Optional)</span>
                    </label>
                    <input
                      id={`${idPrefix}-rMultiple`}
                      type="text"
                      inputMode="decimal"
                      className={`trades-field__input${
                        fieldErrors.rMultiple ? ' trades-field__input--error' : ''
                      }`}
                      value={formValues.rMultiple}
                      placeholder={isClosed ? 'Manual (e.g. 2.5 or -1)' : 'Unavailable for OPEN'}
                      disabled={isClosingDisabled}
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
              </section>

              {/* Screenshot Information (Optional, Reuses Existing Upload API & Validation) */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-screenshots-heading`}>
                <header className="at-panel__header">
                  <div className="at-panel__heading">
                    <span className="td-panel__icon">{ScreenshotIcon}</span>
                    <div className="at-panel__titles">
                      <span className="at-section-eyebrow">Section D</span>
                      <h2 id={`${idPrefix}-screenshots-heading`} className="td-panel__title">
                        Screenshots <span className="at-optional-tag">(Optional)</span>
                      </h2>
                    </div>
                  </div>
                  <p className="at-status-hint">
                    Uploaded to the new trade immediately after save (supports Ctrl+V paste).
                  </p>
                </header>

                <PendingScreenshotsSection
                  items={pendingScreenshots}
                  disabled={isSaving}
                  onAddFiles={handleAddFiles}
                  onRemoveItem={handleRemoveScreenshot}
                />
              </section>

              {/* Additional Information */}
              <section className="td-panel" aria-labelledby={`${idPrefix}-notes-heading`}>
                <header className="at-panel__header">
                  <div className="at-panel__heading">
                    <span className="td-panel__icon">{NoteIcon}</span>
                    <div className="at-panel__titles">
                      <span className="at-section-eyebrow">Section E</span>
                      <h2 id={`${idPrefix}-notes-heading`} className="td-panel__title">
                        Additional Information
                      </h2>
                    </div>
                  </div>
                </header>

                <div className="trades-field trades-field--full">
                  <label htmlFor={`${idPrefix}-notes`} className="trades-field__label">
                    Trade Notes <span className="at-optional-tag">(Optional)</span>
                  </label>
                  <textarea
                    id={`${idPrefix}-notes`}
                    rows={3}
                    maxLength={MAX_NOTES_LENGTH}
                    className={`trades-field__input trades-field__textarea${
                      fieldErrors.notes ? ' trades-field__input--error' : ''
                    }`}
                    value={formValues.notes}
                    placeholder="Record your setup thesis, execution quality, emotions, or lessons learned..."
                    disabled={isFormDisabled}
                    aria-invalid={fieldErrors.notes ? true : undefined}
                    onChange={(event) => handleChange('notes', event.target.value)}
                  />
                  <div className="at-notes-meta">
                    <span className="trades-field__hint">
                      Stored with this trade entry.
                    </span>
                    <span className="trades-field__hint">
                      {formValues.notes.length} / {MAX_NOTES_LENGTH}
                    </span>
                  </div>
                  {fieldErrors.notes && (
                    <span className="trades-field__error" role="alert">
                      {fieldErrors.notes}
                    </span>
                  )}
                </div>
              </section>

              {/* Bottom Save & Cancel Action Bar */}
              <div className="at-actions-bar">
                <p className="at-actions-bar__note">
                  {createdTrade
                    ? `Trade #${createdTrade.tradeNumber} (${createdTrade.instrument}) is already saved.`
                    : 'Required (*): Instrument, Side, Status, Trading Account, and Quantity.'}
                </p>

                {createdTrade ? (
                  <>
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      disabled={isSaving}
                      onClick={() => onSaved(createdTrade, 0)}
                    >
                      Continue to Trade Details
                    </button>
                    {hasFailedScreenshots && (
                      <button
                        type="submit"
                        className="dash-btn dash-btn--gold"
                        disabled={isSaving}
                      >
                        {isSaving ? savePhaseLabel : 'Retry Screenshot Uploads'}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      disabled={isSaving}
                      onClick={onCancel}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="dash-btn dash-btn--gold"
                      disabled={isSaving}
                    >
                      {isSaving ? savePhaseLabel : 'Save Trade'}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}
