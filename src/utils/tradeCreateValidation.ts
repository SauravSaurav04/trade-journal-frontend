import type { TradeSide, TradeStatus, TradingAccount } from '../types/dashboard.ts'
import type { TradeCreateRequest } from '../types/trades.ts'
import {
  computeHybridNetPnl,
  parseLocalDateTimeInputToIso,
  TRADE_SIDE_OPTIONS,
  type HybridNetPnlResult,
} from './tradeEditValidation.ts'

export { computeHybridNetPnl, TRADE_SIDE_OPTIONS, type HybridNetPnlResult }

export const TRADE_STATUS_OPTIONS: readonly TradeStatus[] = ['OPEN', 'CLOSED'] as const

export interface TradeCreateFormValues {
  accountId: string
  strategyId: string
  instrument: string
  side: TradeSide
  status: TradeStatus
  entryPrice: string
  exitPrice: string
  quantity: string
  stopLoss: string
  takeProfit: string
  openedAtLocal: string
  closedAtLocal: string
  plannedRisk: string
  fees: string
  swapFee: string
  grossPnl: string
  netPnl: string
  rMultiple: string
  notes: string
}

export type TradeCreateFieldKey =
  | 'accountId'
  | 'strategyId'
  | 'instrument'
  | 'side'
  | 'status'
  | 'entryPrice'
  | 'exitPrice'
  | 'quantity'
  | 'stopLoss'
  | 'takeProfit'
  | 'openedAt'
  | 'closedAt'
  | 'plannedRisk'
  | 'fees'
  | 'swapFee'
  | 'grossPnl'
  | 'netPnl'
  | 'rMultiple'
  | 'notes'

export type TradeCreateFieldErrors = Partial<Record<TradeCreateFieldKey, string>>

const UNSIGNED_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/
const SIGNED_DECIMAL_PATTERN = /^-?\d+(?:\.\d+)?$/
const MAX_INSTRUMENT_LENGTH = 32
const MAX_NOTES_LENGTH = 10000
const MAX_PRICE_QTY_INT_DIGITS = 11
const MAX_MONEY_INT_DIGITS = 15
const MAX_R_MULTIPLE_INT_DIGITS = 6
const MAX_SCALE_8 = 8
const MAX_SCALE_4 = 4

const VALID_SIDE_SET = new Set<TradeSide>(TRADE_SIDE_OPTIONS)
const VALID_STATUS_SET = new Set<TradeStatus>(TRADE_STATUS_OPTIONS)

export function createInitialTradeCreateFormValues(
  defaultAccountId = '',
): TradeCreateFormValues {
  return {
    accountId: defaultAccountId,
    strategyId: '',
    instrument: '',
    side: 'BUY',
    status: 'OPEN',
    entryPrice: '',
    exitPrice: '',
    quantity: '',
    stopLoss: '',
    takeProfit: '',
    openedAtLocal: '',
    closedAtLocal: '',
    plannedRisk: '',
    fees: '',
    swapFee: '',
    grossPnl: '',
    netPnl: '',
    rMultiple: '',
    notes: '',
  }
}

export function getEligibleTradingAccounts(
  accounts: ReadonlyArray<TradingAccount>,
): TradingAccount[] {
  return accounts.filter((account) => !account.archived)
}

function isDecimalZero(unsigned: string): boolean {
  const [intPart, fracPart = ''] = unsigned.split('.')
  return /^0*$/.test(intPart) && /^0*$/.test(fracPart)
}

function exceedsIntegerDigits(unsigned: string, maxDigits: number): boolean {
  const intPart = (unsigned.split('.')[0] ?? '').replace(/^0+/, '')
  return intPart.length > maxDigits
}

function exceedsFractionDigits(unsigned: string, maxDecimals: number): boolean {
  const fracPart = unsigned.split('.')[1] ?? ''
  return fracPart.replace(/0+$/, '').length > maxDecimals
}

function validatePositivePriceQty(
  raw: string,
  label: string,
  required: boolean,
): string | undefined {
  const trimmed = raw.trim()
  if (!trimmed) {
    return required ? `${label} is required.` : undefined
  }
  if (!UNSIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be a positive decimal number.`
  }
  if (isDecimalZero(trimmed)) {
    return `${label} must be greater than zero.`
  }
  if (exceedsIntegerDigits(trimmed, MAX_PRICE_QTY_INT_DIGITS)) {
    return `${label} exceeds maximum supported precision.`
  }
  if (exceedsFractionDigits(trimmed, MAX_SCALE_8)) {
    return `${label} must have at most ${MAX_SCALE_8} decimal places.`
  }
  return undefined
}

function validateOptionalNonNegativeMoney(
  raw: string,
  label: string,
): string | undefined {
  const trimmed = raw.trim()
  if (!trimmed) {
    return undefined
  }
  if (!UNSIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be zero or a positive decimal amount.`
  }
  if (exceedsIntegerDigits(trimmed, MAX_MONEY_INT_DIGITS)) {
    return `${label} exceeds maximum supported precision.`
  }
  if (exceedsFractionDigits(trimmed, MAX_SCALE_4)) {
    return `${label} must have at most ${MAX_SCALE_4} decimal places.`
  }
  return undefined
}

function validateOptionalSignedDecimal(
  raw: string,
  label: string,
  options: { maxIntDigits?: number; maxScale?: number } = {},
): string | undefined {
  const { maxIntDigits = MAX_MONEY_INT_DIGITS, maxScale } = options
  const trimmed = raw.trim()
  if (!trimmed) {
    return undefined
  }
  if (!SIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be a valid decimal value (negative allowed).`
  }
  const unsigned = trimmed.startsWith('-') ? trimmed.slice(1) : trimmed
  if (exceedsIntegerDigits(unsigned, maxIntDigits)) {
    return `${label} exceeds maximum supported precision.`
  }
  if (maxScale !== undefined && exceedsFractionDigits(unsigned, maxScale)) {
    return `${label} must have at most ${maxScale} decimal places.`
  }
  return undefined
}

/**
 * Validates the Add Trade form under the V4 schema contract.
 * Required: Instrument, Side, Status, Trading Account, Quantity (> 0).
 * For OPEN trades, all five closing fields must be empty.
 * For CLOSED trades, all five closing fields are independently optional.
 */
export function validateTradeCreateForm(
  form: TradeCreateFormValues,
  eligibleAccounts: ReadonlyArray<TradingAccount>,
): TradeCreateFieldErrors {
  const errors: TradeCreateFieldErrors = {}

  const accountId = form.accountId.trim()
  if (!accountId) {
    errors.accountId = 'Trading account is required.'
  } else {
    const matched = eligibleAccounts.find((account) => account.id === accountId)
    if (!matched) {
      errors.accountId = 'Please select an active, non-archived trading account.'
    } else if (matched.archived) {
      errors.accountId = 'Archived trading accounts cannot receive new trades.'
    }
  }

  const instrument = form.instrument.trim()
  if (!instrument) {
    errors.instrument = 'Instrument is required.'
  } else if (instrument.length > MAX_INSTRUMENT_LENGTH) {
    errors.instrument = `Instrument must not exceed ${MAX_INSTRUMENT_LENGTH} characters.`
  }

  if (!VALID_SIDE_SET.has(form.side)) {
    errors.side = 'Please select BUY or SELL.'
  }

  if (!VALID_STATUS_SET.has(form.status)) {
    errors.status = 'Status is required (OPEN or CLOSED).'
  }

  const qtyErr = validatePositivePriceQty(form.quantity, 'Quantity', true)
  if (qtyErr) errors.quantity = qtyErr

  const entryErr = validatePositivePriceQty(form.entryPrice, 'Entry price', false)
  if (entryErr) errors.entryPrice = entryErr

  const stopLossErr = validatePositivePriceQty(form.stopLoss, 'Stop loss', false)
  if (stopLossErr) errors.stopLoss = stopLossErr

  const takeProfitErr = validatePositivePriceQty(form.takeProfit, 'Take profit', false)
  if (takeProfitErr) errors.takeProfit = takeProfitErr

  const openedRaw = form.openedAtLocal.trim()
  const resolvedOpenedIso = openedRaw ? parseLocalDateTimeInputToIso(openedRaw) : null
  if (openedRaw && !resolvedOpenedIso) {
    errors.openedAt = 'Opened at must be a valid date and time.'
  }

  const riskErr = validateOptionalNonNegativeMoney(form.plannedRisk, 'Planned risk')
  if (riskErr) errors.plannedRisk = riskErr

  const feesErr = validateOptionalNonNegativeMoney(form.fees, 'Fees')
  if (feesErr) errors.fees = feesErr

  const swapErr = validateOptionalSignedDecimal(form.swapFee, 'Swap fee', {
    maxIntDigits: MAX_MONEY_INT_DIGITS,
    maxScale: MAX_SCALE_4,
  })
  if (swapErr) errors.swapFee = swapErr

  if (form.status === 'OPEN') {
    if (form.exitPrice.trim().length > 0) {
      errors.exitPrice = 'Exit price must be empty for OPEN trades.'
    }
    if (form.closedAtLocal.trim().length > 0) {
      errors.closedAt = 'Closed at must be empty for OPEN trades.'
    }
    if (form.grossPnl.trim().length > 0) {
      errors.grossPnl = 'Gross P&L must be empty for OPEN trades.'
    }
    if (form.netPnl.trim().length > 0) {
      errors.netPnl = 'Net P&L must be empty for OPEN trades.'
    }
    if (form.rMultiple.trim().length > 0) {
      errors.rMultiple = 'R Multiple must be empty for OPEN trades.'
    }
  } else if (form.status === 'CLOSED') {
    const exitErr = validatePositivePriceQty(form.exitPrice, 'Exit price', false)
    if (exitErr) errors.exitPrice = exitErr

    const closedRaw = form.closedAtLocal.trim()
    const resolvedClosedIso = closedRaw ? parseLocalDateTimeInputToIso(closedRaw) : null
    if (closedRaw && !resolvedClosedIso) {
      errors.closedAt = 'Closed at must be a valid date and time.'
    }

    if (
      resolvedOpenedIso &&
      resolvedClosedIso &&
      Date.parse(resolvedClosedIso) < Date.parse(resolvedOpenedIso)
    ) {
      errors.closedAt = 'Closed at cannot precede Opened at.'
    }

    const grossErr = validateOptionalSignedDecimal(form.grossPnl, 'Gross P&L', {
      maxIntDigits: MAX_MONEY_INT_DIGITS,
      maxScale: MAX_SCALE_4,
    })
    if (grossErr) errors.grossPnl = grossErr

    const hybridNet = computeHybridNetPnl(form.grossPnl, form.fees, form.swapFee)
    if (hybridNet.mode === 'auto') {
      if (hybridNet.error) {
        errors.netPnl = hybridNet.error
      }
    } else {
      const netErr = validateOptionalSignedDecimal(form.netPnl, 'Net P&L', {
        maxIntDigits: MAX_MONEY_INT_DIGITS,
        maxScale: MAX_SCALE_4,
      })
      if (netErr) errors.netPnl = netErr
    }

    const rErr = validateOptionalSignedDecimal(form.rMultiple, 'R Multiple', {
      maxIntDigits: MAX_R_MULTIPLE_INT_DIGITS,
      maxScale: MAX_SCALE_4,
    })
    if (rErr) errors.rMultiple = rErr
  }

  if (form.notes.length > MAX_NOTES_LENGTH) {
    errors.notes = `Trade notes must not exceed ${MAX_NOTES_LENGTH} characters.`
  }

  return errors
}

/**
 * Builds the creation payload for POST /api/v1/trades.
 * Always includes accountId, instrument, side, status, quantity.
 * Never includes userId, tradeNumber, or assetClass.
 * Empty optional fields are omitted (never converted to zero); explicit "0" is preserved.
 * For OPEN trades, all five closing fields are strictly omitted.
 */
export function buildTradeCreatePayload(form: TradeCreateFormValues): TradeCreateRequest {
  const payload: TradeCreateRequest = {
    accountId: form.accountId.trim(),
    instrument: form.instrument.trim(),
    side: form.side,
    status: form.status,
    quantity: form.quantity.trim(),
  }

  const strategyId = form.strategyId.trim()
  if (strategyId) payload.strategyId = strategyId

  const entryPrice = form.entryPrice.trim()
  if (entryPrice) payload.entryPrice = entryPrice

  const stopLoss = form.stopLoss.trim()
  if (stopLoss) payload.stopLoss = stopLoss

  const takeProfit = form.takeProfit.trim()
  if (takeProfit) payload.takeProfit = takeProfit

  const openedRaw = form.openedAtLocal.trim()
  if (openedRaw) {
    const iso = parseLocalDateTimeInputToIso(openedRaw)
    if (iso) payload.openedAt = iso
  }

  const plannedRisk = form.plannedRisk.trim()
  if (plannedRisk) payload.plannedRisk = plannedRisk

  const fees = form.fees.trim()
  if (fees) payload.fees = fees

  const swapFee = form.swapFee.trim()
  if (swapFee) payload.swapFee = swapFee

  if (form.status === 'CLOSED') {
    const exitPrice = form.exitPrice.trim()
    if (exitPrice) payload.exitPrice = exitPrice

    const closedRaw = form.closedAtLocal.trim()
    if (closedRaw) {
      const iso = parseLocalDateTimeInputToIso(closedRaw)
      if (iso) payload.closedAt = iso
    }

    const grossPnl = form.grossPnl.trim()
    if (grossPnl) payload.grossPnl = grossPnl

    const hybridNet = computeHybridNetPnl(form.grossPnl, form.fees, form.swapFee)
    const netPnl = hybridNet.mode === 'auto' ? hybridNet.value : form.netPnl.trim()
    if (netPnl) payload.netPnl = netPnl

    const rMultiple = form.rMultiple.trim()
    if (rMultiple) payload.rMultiple = rMultiple
  }

  if (form.notes.trim().length > 0) {
    payload.notes = form.notes
  }

  return payload
}

export function mapCreateApiFieldErrors(
  fieldErrors: ReadonlyArray<{ field: string; message: string }> | undefined,
): TradeCreateFieldErrors {
  const mapped: TradeCreateFieldErrors = {}
  if (!fieldErrors) {
    return mapped
  }
  const allowedKeys = new Set<TradeCreateFieldKey>([
    'accountId',
    'strategyId',
    'instrument',
    'side',
    'status',
    'entryPrice',
    'exitPrice',
    'quantity',
    'stopLoss',
    'takeProfit',
    'openedAt',
    'closedAt',
    'plannedRisk',
    'fees',
    'swapFee',
    'grossPnl',
    'netPnl',
    'rMultiple',
    'notes',
  ])
  for (const entry of fieldErrors) {
    if (allowedKeys.has(entry.field as TradeCreateFieldKey)) {
      mapped[entry.field as TradeCreateFieldKey] = entry.message
    }
  }
  return mapped
}
