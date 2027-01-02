import type { AssetClass, TradeSide, TradeStatus, TradingAccount } from '../types/dashboard.ts'
import type { TradeDetailResponse, TradeUpdateRequest } from '../types/trades.ts'

export interface TradeEditFormValues {
  accountId: string
  strategyId: string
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
  grossPnl: string
  netPnl: string
  rMultiple: string
  openedAtLocal: string
  closedAtLocal: string
  notes: string
}

export type TradeEditFieldKey =
  | 'accountId'
  | 'strategyId'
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
  | 'grossPnl'
  | 'netPnl'
  | 'rMultiple'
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
const MAX_R_MULTIPLE_INT_DIGITS = 6
const MAX_SCALE_8 = 8
const MAX_SCALE_4 = 4
const MAX_MONEY_SCALED_4 = 9999999999999999999n // 999,999,999,999,999.9999

export type HybridNetPnlResult =
  | { mode: 'auto'; value: string; error?: string }
  | { mode: 'manual' }

function parseScaled4BigInt(raw: string): bigint | null {
  const trimmed = raw.trim()
  if (!trimmed || !SIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return null
  }
  const isNegative = trimmed.startsWith('-')
  const unsigned = isNegative ? trimmed.slice(1) : trimmed
  const [intPart, fracPart = ''] = unsigned.split('.')
  if (fracPart.replace(/0+$/, '').length > MAX_SCALE_4) {
    return null
  }
  if ((intPart.replace(/^0+/, '') || '').length > MAX_MONEY_INT_DIGITS) {
    return null
  }
  const paddedFrac = fracPart.padEnd(MAX_SCALE_4, '0').slice(0, MAX_SCALE_4)
  const magnitude = BigInt(`${intPart}${paddedFrac}`)
  if (magnitude === 0n) {
    return 0n
  }
  return isNegative ? -magnitude : magnitude
}

function scaled4BigIntToDecimal(value: bigint): string {
  const isNegative = value < 0n
  const abs = isNegative ? -value : value
  const digits = abs.toString().padStart(MAX_SCALE_4 + 1, '0')
  const splitAt = digits.length - MAX_SCALE_4
  const raw = `${isNegative ? '-' : ''}${digits.slice(0, splitAt)}.${digits.slice(splitAt)}`
  return trimTrailingZeros(raw, 2)
}

/**
 * Authoritative frontend mirror of backend `Trade.resolveHybridNetPnl` using exact BigInt arithmetic.
 * - When Gross P&L, Fees (>= 0), and Swap Fee are all non-blank and valid 4-decimal values:
 *   returns `{ mode: 'auto', value }` where `value = Gross P&L - Fees - Swap Fee`.
 * - Otherwise returns `{ mode: 'manual' }`.
 */
export function computeHybridNetPnl(
  grossPnlRaw: string,
  feesRaw: string,
  swapFeeRaw: string,
): HybridNetPnlResult {
  const gross = parseScaled4BigInt(grossPnlRaw)
  const fees = parseScaled4BigInt(feesRaw)
  const swap = parseScaled4BigInt(swapFeeRaw)

  if (gross === null || fees === null || swap === null || fees < 0n) {
    return { mode: 'manual' }
  }

  const net = gross - fees - swap
  const abs = net < 0n ? -net : net
  if (abs > MAX_MONEY_SCALED_4) {
    return {
      mode: 'auto',
      value: '',
      error: 'Calculated Net P&L exceeds maximum supported precision.',
    }
  }

  return {
    mode: 'auto',
    value: scaled4BigIntToDecimal(net),
  }
}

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
    accountId: trade.accountId,
    strategyId: trade.strategyId ?? '',
    instrument: trade.instrument,
    assetClass: trade.assetClass,
    side: trade.side,
    status: trade.status,
    entryPrice: trade.entryPrice != null ? trimTrailingZeros(trade.entryPrice, 2) : '',
    exitPrice: trade.exitPrice != null ? trimTrailingZeros(trade.exitPrice, 2) : '',
    quantity: trimTrailingZeros(trade.quantity, 0),
    stopLoss: trade.stopLoss != null ? trimTrailingZeros(trade.stopLoss, 0) : '',
    takeProfit: trade.takeProfit != null ? trimTrailingZeros(trade.takeProfit, 0) : '',
    plannedRisk: trade.plannedRisk != null ? trimTrailingZeros(trade.plannedRisk, 0) : '',
    fees: trade.fees != null ? trimTrailingZeros(trade.fees, 2) : '',
    swapFee: trade.swapFee != null ? trimTrailingZeros(trade.swapFee, 2) : '',
    grossPnl: trade.grossPnl != null ? trimTrailingZeros(trade.grossPnl, 2) : '',
    netPnl: trade.netPnl != null ? trimTrailingZeros(trade.netPnl, 2) : '',
    rMultiple: trade.rMultiple != null ? trimTrailingZeros(trade.rMultiple, 0) : '',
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
  if (exceedsFractionDigits(trimmed, MAX_SCALE_8)) {
    return `${label} must have at most ${MAX_SCALE_8} decimal places.`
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
  if (exceedsFractionDigits(trimmed, MAX_SCALE_4)) {
    return `${label} must have at most ${MAX_SCALE_4} decimal places.`
  }
  return undefined
}

function exceedsFractionDigits(unsigned: string, maxDecimals: number): boolean {
  const fracPart = unsigned.split('.')[1] ?? ''
  return fracPart.replace(/0+$/, '').length > maxDecimals
}

function validateSignedMoney(
  raw: string,
  label: string,
  options: { required?: boolean; maxIntDigits?: number; maxScale?: number } = {},
): string | undefined {
  const { required = true, maxIntDigits = MAX_MONEY_INT_DIGITS, maxScale } = options
  const trimmed = raw.trim()
  if (!trimmed) {
    return required ? `${label} is required.` : undefined
  }
  if (!SIGNED_DECIMAL_PATTERN.test(trimmed)) {
    return `${label} must be a valid decimal amount (negative allowed).`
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

function decimalsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = a == null || a.trim() === '' ? null : trimTrailingZeros(a, 0)
  const normB = b == null || b.trim() === '' ? null : trimTrailingZeros(b, 0)
  return normA === normB
}

export function validateTradeEditForm(
  form: TradeEditFormValues,
  original: TradeDetailResponse,
  accounts?: ReadonlyArray<TradingAccount>,
): TradeEditFieldErrors {
  const errors: TradeEditFieldErrors = {}

  if (!form.accountId.trim()) {
    errors.accountId = 'Trading account is required.'
  } else if (accounts && form.accountId !== original.accountId) {
    const targetAccount = accounts.find((account) => account.id === form.accountId)
    if (!targetAccount) {
      errors.accountId = 'Selected trading account is unavailable.'
    } else if (targetAccount.archived) {
      errors.accountId = 'Cannot move a trade to an archived trading account.'
    } else if (targetAccount.currency !== original.currency) {
      errors.accountId = `Cross-currency transfers are not allowed (${original.currency} to ${targetAccount.currency}).`
    }
  }

  if (original.status === 'CLOSED' && form.status === 'OPEN') {
    errors.status = 'Closed trades cannot be reopened.'
  }

  const instrument = form.instrument.trim()
  if (!instrument) {
    errors.instrument = 'Instrument is required.'
  } else if (instrument.length > MAX_INSTRUMENT_LENGTH) {
    errors.instrument = `Instrument must not exceed ${MAX_INSTRUMENT_LENGTH} characters.`
  }

  const entryErr = validatePositivePriceQty(form.entryPrice, 'Entry price', false)
  if (entryErr) errors.entryPrice = entryErr

  const qtyErr = validatePositivePriceQty(form.quantity, 'Quantity', true)
  if (qtyErr) errors.quantity = qtyErr

  const slErr = validatePositivePriceQty(form.stopLoss, 'Stop loss', false)
  if (slErr) errors.stopLoss = slErr

  const tpErr = validatePositivePriceQty(form.takeProfit, 'Take profit', false)
  if (tpErr) errors.takeProfit = tpErr

  const feesErr = validateNonNegativeMoney(form.fees, 'Fees', false)
  if (feesErr) errors.fees = feesErr

  const swapErr = validateSignedMoney(form.swapFee, 'Swap fee', {
    required: false,
    maxIntDigits: MAX_MONEY_INT_DIGITS,
    maxScale: MAX_SCALE_4,
  })
  if (swapErr) errors.swapFee = swapErr

  const riskErr = validateNonNegativeMoney(form.plannedRisk, 'Planned risk', false)
  if (riskErr) errors.plannedRisk = riskErr

  const origOpenedLocal = formatIsoToLocalDateTimeInput(original.openedAt)
  const openedRaw = form.openedAtLocal.trim()
  const openedChanged = form.openedAtLocal !== origOpenedLocal
  const resolvedOpenedIso =
    openedRaw === ''
      ? null
      : openedChanged
        ? parseLocalDateTimeInputToIso(form.openedAtLocal)
        : original.openedAt
  if (openedRaw !== '' && !resolvedOpenedIso) {
    errors.openedAt = 'Opened at must be a valid date and time.'
  }

  if (form.status === 'CLOSED') {
    const exitErr = validatePositivePriceQty(form.exitPrice, 'Exit price', false)
    if (exitErr) errors.exitPrice = exitErr

    const origClosedLocal = formatIsoToLocalDateTimeInput(original.closedAt)
    const closedRaw = form.closedAtLocal.trim()
    const closedChanged = form.closedAtLocal !== origClosedLocal
    const resolvedClosedIso =
      closedRaw === ''
        ? null
        : closedChanged
          ? parseLocalDateTimeInputToIso(form.closedAtLocal)
          : original.closedAt
    if (closedRaw !== '' && !resolvedClosedIso) {
      errors.closedAt = 'Closed at must be a valid date and time.'
    } else if (
      resolvedOpenedIso &&
      resolvedClosedIso &&
      Date.parse(resolvedClosedIso) < Date.parse(resolvedOpenedIso)
    ) {
      errors.closedAt = 'Closed at must not be earlier than Opened at.'
    }

    const grossErr = validateSignedMoney(form.grossPnl, 'Gross P&L', {
      required: false,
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
      const netErr = validateSignedMoney(form.netPnl, 'Net P&L', {
        required: false,
        maxIntDigits: MAX_MONEY_INT_DIGITS,
        maxScale: MAX_SCALE_4,
      })
      if (netErr) errors.netPnl = netErr
    }

    const rErr = validateSignedMoney(form.rMultiple, 'R Multiple', {
      required: false,
      maxIntDigits: MAX_R_MULTIPLE_INT_DIGITS,
      maxScale: MAX_SCALE_4,
    })
    if (rErr) errors.rMultiple = rErr
  } else {
    if (form.exitPrice.trim() !== '') {
      errors.exitPrice = 'Exit price must be empty for OPEN trades.'
    }
    if (form.closedAtLocal.trim() !== '') {
      errors.closedAt = 'Closed at must be empty for OPEN trades.'
    }
    if (form.grossPnl.trim() !== '') {
      errors.grossPnl = 'Gross P&L must be empty for OPEN trades.'
    }
    if (form.netPnl.trim() !== '') {
      errors.netPnl = 'Net P&L must be empty for OPEN trades.'
    }
    if (form.rMultiple.trim() !== '') {
      errors.rMultiple = 'R Multiple must be empty for OPEN trades.'
    }
  }

  if (form.notes.length > MAX_NOTES_LENGTH) {
    errors.notes = `Notes must not exceed ${MAX_NOTES_LENGTH} characters.`
  }

  return errors
}

/**
 * Builds a minimal PATCH payload containing only changed editable fields.
 * Explicit null is emitted when the user clears a nullable field (strategyId,
 * entryPrice, openedAt, fees, swapFee, exitPrice, closedAt, stopLoss, takeProfit,
 * plannedRisk, grossPnl, netPnl, rMultiple, notes).
 * tradeNumber (and userId) are never included.
 */
export function buildTradeUpdatePayload(
  form: TradeEditFormValues,
  original: TradeDetailResponse,
): TradeUpdateRequest {
  const payload: TradeUpdateRequest = {}

  if (form.accountId && form.accountId !== original.accountId) {
    payload.accountId = form.accountId
  }
  const origStrategyId = original.strategyId ?? ''
  if (form.strategyId !== origStrategyId) {
    payload.strategyId = form.strategyId ? form.strategyId : null
  }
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
    payload.entryPrice = form.entryPrice.trim() === '' ? null : form.entryPrice.trim()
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
    payload.fees = form.fees.trim() === '' ? null : form.fees.trim()
  }
  if (!decimalsEqual(form.swapFee, original.swapFee)) {
    payload.swapFee = form.swapFee.trim() === '' ? null : form.swapFee.trim()
  }

  const origOpenedLocal = formatIsoToLocalDateTimeInput(original.openedAt)
  if (form.openedAtLocal !== origOpenedLocal) {
    if (form.openedAtLocal.trim() === '') {
      payload.openedAt = null
    } else {
      const parsed = parseLocalDateTimeInputToIso(form.openedAtLocal)
      if (parsed) {
        payload.openedAt = parsed
      }
    }
  }

  if (form.status === 'CLOSED') {
    if (!decimalsEqual(form.exitPrice, original.exitPrice)) {
      payload.exitPrice = form.exitPrice.trim() === '' ? null : form.exitPrice.trim()
    }
    const origClosedLocal = formatIsoToLocalDateTimeInput(original.closedAt)
    if (form.closedAtLocal !== origClosedLocal) {
      if (form.closedAtLocal.trim() === '') {
        payload.closedAt = null
      } else {
        const parsed = parseLocalDateTimeInputToIso(form.closedAtLocal)
        if (parsed) {
          payload.closedAt = parsed
        }
      }
    }

    const grossTrimmed = form.grossPnl.trim()
    if (original.status === 'OPEN') {
      if (grossTrimmed !== '') {
        payload.grossPnl = grossTrimmed
      }
    } else if (!decimalsEqual(grossTrimmed, original.grossPnl)) {
      payload.grossPnl = grossTrimmed === '' ? null : grossTrimmed
    }

    const hybridNet = computeHybridNetPnl(form.grossPnl, form.fees, form.swapFee)
    const netTrimmed = hybridNet.mode === 'auto' ? hybridNet.value : form.netPnl.trim()
    if (original.status === 'OPEN') {
      if (netTrimmed !== '') {
        payload.netPnl = netTrimmed
      }
    } else if (!decimalsEqual(netTrimmed, original.netPnl)) {
      payload.netPnl = netTrimmed === '' ? null : netTrimmed
    }

    const rTrimmed = form.rMultiple.trim()
    if (original.status === 'OPEN') {
      if (rTrimmed !== '') {
        payload.rMultiple = rTrimmed
      }
    } else if (!decimalsEqual(rTrimmed, original.rMultiple)) {
      payload.rMultiple = rTrimmed === '' ? null : rTrimmed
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
    'accountId',
    'strategyId',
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
    'grossPnl',
    'netPnl',
    'rMultiple',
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
