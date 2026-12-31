import type { AssetClass, TradeSide, TradeStatus } from '../types/dashboard.ts'
import type { TradeDetailResponse, TradeUpdateRequest } from '../types/trades.ts'

export interface TradeEditFormValues {
  instrument: string
  assetClass: AssetClass
  side: TradeSide
  status: TradeStatus
  entryPrice: string
  exitPrice: string
  quantity: string
  stopLoss: string
  takeProfit: string
  plannedRisk: string
  fees: string
  swapFee: string
  openedAtLocal: string
  closedAtLocal: string
  notes: string
}

export type TradeEditFieldKey =
  | 'instrument'
  | 'assetClass'
  | 'side'
  | 'status'
  | 'entryPrice'
  | 'exitPrice'
  | 'quantity'
  | 'stopLoss'
  | 'takeProfit'
  | 'plannedRisk'
  | 'fees'
  | 'swapFee'
  | 'openedAt'
  | 'closedAt'
  | 'notes'

export type TradeEditFieldErrors = Partial<Record<TradeEditFieldKey, string>>

const UNSIGNED_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/
const SIGNED_DECIMAL_PATTERN = /^-?\d+(?:\.\d+)?$/
const MAX_INSTRUMENT_LENGTH = 32
const MAX_NOTES_LENGTH = 10000
const MAX_PRICE_QTY_INT_DIGITS = 11
const MAX_MONEY_INT_DIGITS = 15

export const ASSET_CLASS_OPTIONS: readonly AssetClass[] = [
  'FOREX',
  'STOCK',
  'OPTIONS',
  'CRYPTO',
  'FUTURES',
  'COMMODITY',
  'INDEX',
  'OTHER',
] as const

export const TRADE_SIDE_OPTIONS: readonly TradeSide[] = ['BUY', 'SELL'] as const

function trimTrailingZeros(value: string | null | undefined, minDecimals = 0): string {
  if (typeof value !== 'string') {
    return ''
  }
  const trimmed = value.trim()
  if (!SIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return trimmed
  }
  const isNegative = trimmed.startsWith('-')
  const unsigned = isNegative ? trimmed.slice(1) : trimmed
  const [intPart, fracPart = ''] = unsigned.split('.')
  let cleanedFrac = fracPart.replace(/0+$/, '')
  if (cleanedFrac.length < minDecimals) {
    cleanedFrac = cleanedFrac.padEnd(minDecimals, '0')
  }
  const normalizedInt = intPart.replace(/^0+/, '') || '0'
  const sign = isNegative && !(normalizedInt === '0' && /^0*$/.test(cleanedFrac)) ? '-' : ''
  return cleanedFrac.length > 0 ? `${sign}${normalizedInt}.${cleanedFrac}` : `${sign}${normalizedInt}`
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatIsoToLocalDateTimeInput(isoUtc: string | null | undefined): string {
  if (!isoUtc) {
    return ''
  }
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export function parseLocalDateTimeInputToIso(localValue: string): string | null {
  const trimmed = localValue.trim()
  if (!trimmed) {
    return null
  }
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return date.toISOString()
}

export function createTradeEditFormValues(trade: TradeDetailResponse): TradeEditFormValues {
  return {
    instrument: trade.instrument,
    assetClass: trade.assetClass,
    side: trade.side,
    status: trade.status,
    entryPrice: trimTrailingZeros(trade.entryPrice, 2),
    exitPrice: trimTrailingZeros(trade.exitPrice, 2),
    quantity: trimTrailingZeros(trade.quantity, 0),
    stopLoss: trimTrailingZeros(trade.stopLoss, 0),
    takeProfit: trimTrailingZeros(trade.takeProfit, 0),
    plannedRisk: trimTrailingZeros(trade.plannedRisk, 0),
    fees: trimTrailingZeros(trade.fees, 2),
    swapFee: trimTrailingZeros(trade.swapFee, 2),
    openedAtLocal: formatIsoToLocalDateTimeInput(trade.openedAt),
    closedAtLocal: formatIsoToLocalDateTimeInput(trade.closedAt),
    notes: trade.notes ?? '',
  }
}

function isDecimalZero(unsigned: string): boolean {
  const [intPart, fracPart = ''] = unsigned.split('.')
  return /^0*$/.test(intPart) && /^0*$/.test(fracPart)
}

function exceedsIntegerDigits(unsigned: string, maxDigits: number): boolean {
  const intPart = (unsigned.split('.')[0] ?? '').replace(/^0+/, '')
  return intPart.length > maxDigits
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
  return undefined
}

function validateNonNegativeMoney(
  raw: string,
  label: string,
  required: boolean,
): string | undefined {
  const trimmed = raw.trim()
  if (!trimmed) {
    return required ? `${label} is required.` : undefined
  }
  if (!UNSIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be zero or a positive decimal amount.`
  }
  if (exceedsIntegerDigits(trimmed, MAX_MONEY_INT_DIGITS)) {
    return `${label} exceeds maximum supported precision.`
  }
  return undefined
}

function validateSignedMoney(raw: string, label: string): string | undefined {
  const trimmed = raw.trim()
  if (!trimmed) {
    return `${label} is required.`
  }
  if (!SIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be a valid decimal amount (negative allowed for credits).`
  }
  const unsigned = trimmed.startsWith('-') ? trimmed.slice(1) : trimmed
  if (exceedsIntegerDigits(unsigned, MAX_MONEY_INT_DIGITS)) {
    return `${label} exceeds maximum supported precision.`
  }
  return undefined
}

function decimalsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = a == null || a.trim() === '' ? null : trimTrailingZeros(a, 0)
  const normB = b == null || b.trim() === '' ? null : trimTrailingZeros(b, 0)
  return normA === normB
}

export function validateTradeEditForm(
  form: TradeEditFormValues,
  original: TradeDetailResponse,
): TradeEditFieldErrors {
  const errors: TradeEditFieldErrors = {}

  if (original.status === 'CLOSED' && form.status === 'OPEN') {
    errors.status = 'Closed trades cannot be reopened.'
  }

  const instrument = form.instrument.trim()
  if (!instrument) {
    errors.instrument = 'Instrument is required.'
  } else if (instrument.length > MAX_INSTRUMENT_LENGTH) {
    errors.instrument = `Instrument must not exceed ${MAX_INSTRUMENT_LENGTH} characters.`
  }

  const entryErr = validatePositivePriceQty(form.entryPrice, 'Entry price', true)
  if (entryErr) errors.entryPrice = entryErr

  const qtyErr = validatePositivePriceQty(form.quantity, 'Quantity', true)
  if (qtyErr) errors.quantity = qtyErr

  const slErr = validatePositivePriceQty(form.stopLoss, 'Stop loss', false)
  if (slErr) errors.stopLoss = slErr

  const tpErr = validatePositivePriceQty(form.takeProfit, 'Take profit', false)
  if (tpErr) errors.takeProfit = tpErr

  const feesErr = validateNonNegativeMoney(form.fees, 'Fees', true)
  if (feesErr) errors.fees = feesErr

  const swapErr = validateSignedMoney(form.swapFee, 'Swap fee')
  if (swapErr) errors.swapFee = swapErr

  const riskErr = validateNonNegativeMoney(form.plannedRisk, 'Planned risk', false)
  if (riskErr) errors.plannedRisk = riskErr

  const openedChanged = form.openedAtLocal !== formatIsoToLocalDateTimeInput(original.openedAt)
  const resolvedOpenedIso = openedChanged
    ? parseLocalDateTimeInputToIso(form.openedAtLocal)
    : original.openedAt
  if (!resolvedOpenedIso) {
    errors.openedAt = 'Opened at must be a valid date and time.'
  }

  if (form.status === 'CLOSED') {
    const exitErr = validatePositivePriceQty(form.exitPrice, 'Exit price', true)
    if (exitErr) errors.exitPrice = exitErr

    const closedChanged = form.closedAtLocal !== formatIsoToLocalDateTimeInput(original.closedAt)
    const resolvedClosedIso = closedChanged
      ? parseLocalDateTimeInputToIso(form.closedAtLocal)
      : original.closedAt
    if (!resolvedClosedIso) {
      errors.closedAt = 'Closed at is required when closing a trade.'
    } else if (resolvedOpenedIso && Date.parse(resolvedClosedIso) < Date.parse(resolvedOpenedIso)) {
      errors.closedAt = 'Closed at must not be earlier than Opened at.'
    }
  } else {
    if (form.exitPrice.trim() !== '') {
      errors.exitPrice = 'Exit price must be empty for OPEN trades.'
    }
    if (form.closedAtLocal.trim() !== '') {
      errors.closedAt = 'Closed at must be empty for OPEN trades.'
    }
  }

  if (form.notes.length > MAX_NOTES_LENGTH) {
    errors.notes = `Notes must not exceed ${MAX_NOTES_LENGTH} characters.`
  }

  return errors
}

/**
 * Builds a minimal PATCH payload containing only changed editable fields.
 * Explicit null is emitted when the user clears a nullable field.
 * Immutable fields (tradeNumber, accountId, userId) and strategyId are never included.
 */
export function buildTradeUpdatePayload(
  form: TradeEditFormValues,
  original: TradeDetailResponse,
): TradeUpdateRequest {
  const payload: TradeUpdateRequest = {}

  const trimmedInstrument = form.instrument.trim()
  if (trimmedInstrument !== original.instrument) {
    payload.instrument = trimmedInstrument
  }
  if (form.assetClass !== original.assetClass) {
    payload.assetClass = form.assetClass
  }
  if (form.side !== original.side) {
    payload.side = form.side
  }
  if (original.status === 'OPEN' && form.status === 'CLOSED') {
    payload.status = 'CLOSED'
  }
  if (!decimalsEqual(form.entryPrice, original.entryPrice)) {
    payload.entryPrice = form.entryPrice.trim()
  }
  if (!decimalsEqual(form.quantity, original.quantity)) {
    payload.quantity = form.quantity.trim()
  }
  if (!decimalsEqual(form.stopLoss, original.stopLoss)) {
    payload.stopLoss = form.stopLoss.trim() === '' ? null : form.stopLoss.trim()
  }
  if (!decimalsEqual(form.takeProfit, original.takeProfit)) {
    payload.takeProfit = form.takeProfit.trim() === '' ? null : form.takeProfit.trim()
  }
  if (!decimalsEqual(form.plannedRisk, original.plannedRisk)) {
    payload.plannedRisk = form.plannedRisk.trim() === '' ? null : form.plannedRisk.trim()
  }
  if (!decimalsEqual(form.fees, original.fees)) {
    payload.fees = form.fees.trim()
  }
  if (!decimalsEqual(form.swapFee, original.swapFee)) {
    payload.swapFee = form.swapFee.trim()
  }

  const origOpenedLocal = formatIsoToLocalDateTimeInput(original.openedAt)
  if (form.openedAtLocal !== origOpenedLocal) {
    const parsed = parseLocalDateTimeInputToIso(form.openedAtLocal)
    if (parsed) {
      payload.openedAt = parsed
    }
  }

  if (form.status === 'CLOSED') {
    if (!decimalsEqual(form.exitPrice, original.exitPrice)) {
      payload.exitPrice = form.exitPrice.trim()
    }
    const origClosedLocal = formatIsoToLocalDateTimeInput(original.closedAt)
    if (form.closedAtLocal !== origClosedLocal) {
      const parsed = parseLocalDateTimeInputToIso(form.closedAtLocal)
      if (parsed) {
        payload.closedAt = parsed
      }
    }
  }

  const normalizedNotes = form.notes.trim() === '' ? null : form.notes
  const origNotes = original.notes && original.notes.trim() !== '' ? original.notes : null
  if (normalizedNotes !== origNotes) {
    payload.notes = normalizedNotes
  }

  return payload
}

export function mapApiFieldErrors(
  fieldErrors: ReadonlyArray<{ field: string; message: string }> | undefined,
): TradeEditFieldErrors {
  const mapped: TradeEditFieldErrors = {}
  if (!fieldErrors) {
    return mapped
  }
  const allowedKeys = new Set<TradeEditFieldKey>([
    'instrument',
    'assetClass',
    'side',
    'status',
    'entryPrice',
    'exitPrice',
    'quantity',
    'stopLoss',
    'takeProfit',
    'plannedRisk',
    'fees',
    'swapFee',
    'openedAt',
    'closedAt',
    'notes',
  ])
  for (const entry of fieldErrors) {
    if (allowedKeys.has(entry.field as TradeEditFieldKey)) {
      mapped[entry.field as TradeEditFieldKey] = entry.message
    }
  }
  return mapped
}
