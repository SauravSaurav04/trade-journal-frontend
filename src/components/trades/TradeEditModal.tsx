import React, { useEffect, useId, useRef, useState } from 'react'
import { tradesApi } from '../../services/tradesApi.ts'
import type { AssetClass, TradeSide, TradeStatus } from '../../types/dashboard.ts'
import type { TradeDetailResponse } from '../../types/trades.ts'
import { KPI_UNAVAILABLE } from '../../utils/dashboardFormat.ts'
import {
  ASSET_CLASS_OPTIONS,
  buildTradeUpdatePayload,
  createTradeEditFormValues,
  mapApiFieldErrors,
  TRADE_SIDE_OPTIONS,
  validateTradeEditForm,
  type TradeEditFieldErrors,
  type TradeEditFormValues,
} from '../../utils/tradeEditValidation.ts'
import { TradeModalShell } from './TradeModalShell.tsx'

export interface TradeEditModalProps {
  tradeId: string
  onClose: () => void
  onSaved: (updated: TradeDetailResponse) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialDetail?: TradeDetailResponse | null
  initialError?: string | null
}

export const TradeEditFormBody: React.FC<{
  trade: TradeDetailResponse
  values: TradeEditFormValues
  fieldErrors: TradeEditFieldErrors
  submitError: string | null
  isSaving: boolean
  disabled: boolean
  onChange: <K extends keyof TradeEditFormValues>(field: K, value: TradeEditFormValues[K]) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
}> = ({ trade, values, fieldErrors, submitError, isSaving, disabled, onChange, onSubmit }) => {
  const idPrefix = useId()
  const isFormDisabled = disabled || isSaving || trade.accountArchived
  const isClosedTarget = values.status === 'CLOSED'
  const canChangeStatus = trade.status === 'OPEN'

  return (
    <form
      id={`${idPrefix}-form`}
      className="trades-edit-form"
      onSubmit={onSubmit}
      noValidate
    >
      {trade.accountArchived && (
        <div className="dash-banner dash-banner--info" role="status">
          This trading account is archived and read-only. Trades cannot be edited.
        </div>
      )}

      {submitError && (
        <div className="dash-banner dash-banner--error" role="alert">
          <p>{submitError}</p>
        </div>
      )}

      <div className="trades-edit-readonly" aria-label="Immutable trade metadata">
        <div className="trades-edit-readonly__item">
          <span className="trades-edit-readonly__label">Trade #</span>
          <span className="trades-edit-readonly__value">#{trade.tradeNumber}</span>
        </div>
        <div className="trades-edit-readonly__item">
          <span className="trades-edit-readonly__label">Account</span>
          <span className="trades-edit-readonly__value">
            {trade.accountName} ({trade.currency})
          </span>
        </div>
        <div className="trades-edit-readonly__item">
          <span className="trades-edit-readonly__label">Strategy</span>
          <span className="trades-edit-readonly__value">
            {trade.strategyName?.trim() || KPI_UNAVAILABLE}
          </span>
        </div>
        <div className="trades-edit-readonly__item">
          <span className="trades-edit-readonly__label">Status</span>
          {canChangeStatus ? (
            <select
              id={`${idPrefix}-status`}
              className="trades-field__input trades-field__input--compact"
              value={values.status}
              disabled={isFormDisabled}
              onChange={(event) => {
                const nextStatus = event.target.value as TradeStatus
                onChange('status', nextStatus)
                if (nextStatus === 'OPEN') {
                  onChange('exitPrice', '')
                  onChange('closedAtLocal', '')
                }
              }}
            >
              <option value="OPEN">OPEN</option>
              <option value="CLOSED">CLOSED (Close Trade)</option>
            </select>
          ) : (
            <span
              className="dash-trade-badge dash-trade-badge--closed"
              title="Closed trades cannot be reopened"
            >
              CLOSED
            </span>
          )}
        </div>
      </div>

      {fieldErrors.status && (
        <p className="trades-field__error" role="alert">
          {fieldErrors.status}
        </p>
      )}

      <div className="trades-edit-grid">
        <div className="trades-field">
          <label htmlFor={`${idPrefix}-instrument`} className="trades-field__label">
            Instrument *
          </label>
          <input
            id={`${idPrefix}-instrument`}
            type="text"
            className={`trades-field__input${fieldErrors.instrument ? ' trades-field__input--error' : ''}`}
            value={values.instrument}
            maxLength={32}
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.instrument ? true : undefined}
            onChange={(event) => onChange('instrument', event.target.value)}
          />
          {fieldErrors.instrument && <span className="trades-field__error">{fieldErrors.instrument}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-assetClass`} className="trades-field__label">
            Asset Class *
          </label>
          <select
            id={`${idPrefix}-assetClass`}
            className="trades-field__input"
            value={values.assetClass}
            disabled={isFormDisabled}
            onChange={(event) => onChange('assetClass', event.target.value as AssetClass)}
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
            value={values.side}
            disabled={isFormDisabled}
            onChange={(event) => onChange('side', event.target.value as TradeSide)}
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
            className={`trades-field__input${fieldErrors.quantity ? ' trades-field__input--error' : ''}`}
            value={values.quantity}
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.quantity ? true : undefined}
            onChange={(event) => onChange('quantity', event.target.value)}
          />
          {fieldErrors.quantity && <span className="trades-field__error">{fieldErrors.quantity}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-entryPrice`} className="trades-field__label">
            Entry Price
          </label>
          <input
            id={`${idPrefix}-entryPrice`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.entryPrice ? ' trades-field__input--error' : ''}`}
            value={values.entryPrice}
            placeholder="Optional"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.entryPrice ? true : undefined}
            onChange={(event) => onChange('entryPrice', event.target.value)}
          />
          {fieldErrors.entryPrice && <span className="trades-field__error">{fieldErrors.entryPrice}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-exitPrice`} className="trades-field__label">
            Exit Price
          </label>
          <input
            id={`${idPrefix}-exitPrice`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.exitPrice ? ' trades-field__input--error' : ''}`}
            value={values.exitPrice}
            placeholder={isClosedTarget ? 'Optional' : 'Unavailable for OPEN'}
            disabled={isFormDisabled || !isClosedTarget}
            aria-invalid={fieldErrors.exitPrice ? true : undefined}
            onChange={(event) => onChange('exitPrice', event.target.value)}
          />
          {fieldErrors.exitPrice && <span className="trades-field__error">{fieldErrors.exitPrice}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-stopLoss`} className="trades-field__label">
            Stop Loss
          </label>
          <input
            id={`${idPrefix}-stopLoss`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.stopLoss ? ' trades-field__input--error' : ''}`}
            value={values.stopLoss}
            placeholder="Optional"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.stopLoss ? true : undefined}
            onChange={(event) => onChange('stopLoss', event.target.value)}
          />
          {fieldErrors.stopLoss && <span className="trades-field__error">{fieldErrors.stopLoss}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-takeProfit`} className="trades-field__label">
            Take Profit
          </label>
          <input
            id={`${idPrefix}-takeProfit`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.takeProfit ? ' trades-field__input--error' : ''}`}
            value={values.takeProfit}
            placeholder="Optional"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.takeProfit ? true : undefined}
            onChange={(event) => onChange('takeProfit', event.target.value)}
          />
          {fieldErrors.takeProfit && <span className="trades-field__error">{fieldErrors.takeProfit}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-plannedRisk`} className="trades-field__label">
            Planned Risk ({trade.currency})
          </label>
          <input
            id={`${idPrefix}-plannedRisk`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.plannedRisk ? ' trades-field__input--error' : ''}`}
            value={values.plannedRisk}
            placeholder="Optional (0 or positive)"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.plannedRisk ? true : undefined}
            onChange={(event) => onChange('plannedRisk', event.target.value)}
          />
          {fieldErrors.plannedRisk && <span className="trades-field__error">{fieldErrors.plannedRisk}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-fees`} className="trades-field__label">
            Fees ({trade.currency})
          </label>
          <input
            id={`${idPrefix}-fees`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.fees ? ' trades-field__input--error' : ''}`}
            value={values.fees}
            placeholder="Optional"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.fees ? true : undefined}
            onChange={(event) => onChange('fees', event.target.value)}
          />
          {fieldErrors.fees && <span className="trades-field__error">{fieldErrors.fees}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-swapFee`} className="trades-field__label">
            Swap Fee ({trade.currency})
          </label>
          <input
            id={`${idPrefix}-swapFee`}
            type="text"
            inputMode="decimal"
            className={`trades-field__input${fieldErrors.swapFee ? ' trades-field__input--error' : ''}`}
            value={values.swapFee}
            placeholder="Optional"
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.swapFee ? true : undefined}
            onChange={(event) => onChange('swapFee', event.target.value)}
          />
          <span className="trades-field__hint">Positive = charge, negative = credit.</span>
          {fieldErrors.swapFee && <span className="trades-field__error">{fieldErrors.swapFee}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-openedAt`} className="trades-field__label">
            Opened At (local time)
          </label>
          <input
            id={`${idPrefix}-openedAt`}
            type="datetime-local"
            className={`trades-field__input${fieldErrors.openedAt ? ' trades-field__input--error' : ''}`}
            value={values.openedAtLocal}
            disabled={isFormDisabled}
            aria-invalid={fieldErrors.openedAt ? true : undefined}
            onChange={(event) => onChange('openedAtLocal', event.target.value)}
          />
          {fieldErrors.openedAt && <span className="trades-field__error">{fieldErrors.openedAt}</span>}
        </div>

        <div className="trades-field">
          <label htmlFor={`${idPrefix}-closedAt`} className="trades-field__label">
            Closed At (local time)
          </label>
          <input
            id={`${idPrefix}-closedAt`}
            type="datetime-local"
            className={`trades-field__input${fieldErrors.closedAt ? ' trades-field__input--error' : ''}`}
            value={values.closedAtLocal}
            disabled={isFormDisabled || !isClosedTarget}
            aria-invalid={fieldErrors.closedAt ? true : undefined}
            onChange={(event) => onChange('closedAtLocal', event.target.value)}
          />
          {fieldErrors.closedAt && <span className="trades-field__error">{fieldErrors.closedAt}</span>}
        </div>
      </div>

      <div className="trades-field trades-field--full">
        <label htmlFor={`${idPrefix}-notes`} className="trades-field__label">
          Notes
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={3}
          maxLength={10000}
          className={`trades-field__input trades-field__textarea${
            fieldErrors.notes ? ' trades-field__input--error' : ''
          }`}
          value={values.notes}
          placeholder="Add execution notes, emotions, or lessons learned..."
          disabled={isFormDisabled}
          aria-invalid={fieldErrors.notes ? true : undefined}
          onChange={(event) => onChange('notes', event.target.value)}
        />
        {fieldErrors.notes && <span className="trades-field__error">{fieldErrors.notes}</span>}
      </div>

      <p className="trades-edit-note">
        Gross P&amp;L, Net P&amp;L, and R Multiple are optional manual values and are never
        automatically calculated or overwritten on save.
      </p>
    </form>
  )
}

export const TradeEditModal: React.FC<TradeEditModalProps> = ({
  tradeId,
  onClose,
  onSaved,
  initialDetail,
  initialError,
}) => {
  const hasInitial = initialDetail !== undefined || initialError !== undefined
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(
    initialError ? 'error' : initialDetail ? 'ready' : 'loading',
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialDetail ?? null)
  const [formValues, setFormValues] = useState<TradeEditFormValues | null>(
    initialDetail ? createTradeEditFormValues(initialDetail) : null,
  )
  const [loadError, setLoadError] = useState<string | null>(initialError ?? null)
  const [fieldErrors, setFieldErrors] = useState<TradeEditFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const savingRef = useRef(false)
  const formId = useId()

  useEffect(() => {
    if (hasInitial && reloadKey === 0) {
      return
    }
    const controller = new AbortController()
    void tradesApi.getTradeById(tradeId, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) {
        return
      }
      if (!result.ok) {
        if (result.code === 'ABORTED') {
          return
        }
        setLoadError(result.message)
        setLoadStatus('error')
        return
      }
      setTrade(result.data)
      setFormValues(createTradeEditFormValues(result.data))
      setLoadError(null)
      setLoadStatus('ready')
    })
    return () => {
      controller.abort()
    }
  }, [tradeId, reloadKey, hasInitial])

  const handleChange = <K extends keyof TradeEditFormValues>(
    field: K,
    value: TradeEditFormValues[K],
  ) => {
    setFormValues((prev) => (prev ? { ...prev, [field]: value } : prev))
    setSubmitError(null)
    const mappedField: keyof TradeEditFieldErrors =
      field === 'openedAtLocal' ? 'openedAt' : field === 'closedAtLocal' ? 'closedAt' : field
    setFieldErrors((prev) => {
      if (!prev[mappedField]) {
        return prev
      }
      const next = { ...prev }
      delete next[mappedField]
      return next
    })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!trade || !formValues || trade.accountArchived || savingRef.current) {
      return
    }

    const errors = validateTradeEditForm(formValues, trade)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setSubmitError('Please fix the highlighted fields before saving.')
      return
    }

    const payload = buildTradeUpdatePayload(formValues, trade)
    if (Object.keys(payload).length === 0) {
      setSubmitError('No changes to save.')
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setSubmitError(null)
    setFieldErrors({})

    const result = await tradesApi.updateTrade(trade.id, payload)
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
    setReloadKey((n) => n + 1)
  }

  const title = trade ? `Edit Trade #${trade.tradeNumber}` : 'Edit Trade'
  const subtitle = trade
    ? `${trade.instrument} · ${trade.accountName} (${trade.currency})`
    : 'Loading trade record...'

  return (
    <TradeModalShell
      title={title}
      subtitle={subtitle}
      closeDisabled={isSaving}
      onClose={onClose}
      footer={
        <div className="trades-modal__footer-actions">
          <button
            type="button"
            className="dash-btn dash-btn--ghost"
            disabled={isSaving}
            onClick={onClose}
          >
            Cancel
          </button>
          {loadStatus === 'ready' && trade && !trade.accountArchived && (
            <button
              type="button"
              className="dash-btn dash-btn--gold"
              disabled={isSaving}
              onClick={(event) => {
                const dialog = event.currentTarget.closest('.trades-modal')
                const form = dialog?.querySelector<HTMLFormElement>('form')
                form?.requestSubmit()
              }}
              data-save-form={formId}
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      }
    >
      {loadStatus === 'loading' && (
        <div className="trades-modal-state" role="status" aria-live="polite">
          <div className="dash-auth-loading__spinner" aria-hidden="true" />
          <p className="trades-modal-state__text">Loading trade for editing...</p>
        </div>
      )}

      {loadStatus === 'error' && (
        <div className="trades-modal-state trades-modal-state--error" role="alert">
          <p className="trades-modal-state__title">Unable to load trade</p>
          <p className="trades-modal-state__text">
            {loadError ?? 'Something went wrong while loading this trade.'}
          </p>
          <button type="button" className="dash-btn dash-btn--ghost" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {loadStatus === 'ready' && trade && formValues && (
        <TradeEditFormBody
          trade={trade}
          values={formValues}
          fieldErrors={fieldErrors}
          submitError={submitError}
          isSaving={isSaving}
          disabled={false}
          onChange={handleChange}
          onSubmit={handleSubmit}
        />
      )}
    </TradeModalShell>
  )
}
