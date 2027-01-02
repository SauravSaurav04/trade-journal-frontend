import type { AssetClass, TradeSide, TradeStatus } from '../types/dashboard.ts'
import { getDecimalSign, KPI_UNAVAILABLE } from './dashboardFormat.ts'

const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/
const GROUP_DIGITS_PATTERN = /\B(?=(\d{3})+(?!\d))/g

const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  FOREX: 'Forex',
  STOCK: 'Stock',
  OPTIONS: 'Options',
  CRYPTO: 'Crypto',
  FUTURES: 'Futures',
  COMMODITY: 'Commodity',
  INDEX: 'Index',
  OTHER: 'Other',
}

export type TradeOutcomeResult = 'WIN' | 'LOSS' | 'BREAK EVEN' | null

function parseScaledBigInt(value: string | null | undefined, scale: number): bigint | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = DECIMAL_PATTERN.exec(value.trim())
  if (!match) {
    return null
  }
  const isNegative = match[1] === '-'
  const intPart = match[2]
  const fracPart = match[3] ?? ''
  const paddedFrac = fracPart.padEnd(scale, '0').slice(0, scale)
  const magnitude = BigInt(`${intPart}${paddedFrac}`)
  if (magnitude === 0n) {
    return 0n
  }
  return isNegative ? -magnitude : magnitude
}

function formatScaledBigInt(value: bigint, scale: number): string {
  const isNegative = value < 0n
  const abs = isNegative ? -value : value
  const digits = abs.toString().padStart(scale + 1, '0')
  const intPart = digits.slice(0, digits.length - scale)
  const fracPart = digits.slice(digits.length - scale)
  return `${isNegative ? '-' : ''}${intPart}.${fracPart}`
}

/**
 * Computes Planned Risk : Reward strictly from actual stored price levels
 * (side, entryPrice, stopLoss, takeProfit) using exact BigInt arithmetic.
 *
 * Returns null (never substituting realized rMultiple) when stopLoss or takeProfit
 * is absent or when price geometry is invalid (zero/negative risk or reward distance).
 */
export function calculatePlannedRiskReward(
  side: TradeSide,
  entryPrice: string | null | undefined,
  stopLoss: string | null | undefined,
  takeProfit: string | null | undefined,
): string | null {
  const scale = 8
  const entry = parseScaledBigInt(entryPrice, scale)
  const sl = parseScaledBigInt(stopLoss, scale)
  const tp = parseScaledBigInt(takeProfit, scale)

  if (entry === null || sl === null || tp === null) {
    return null
  }

  const riskDistance = side === 'BUY' ? entry - sl : sl - entry
  const rewardDistance = side === 'BUY' ? tp - entry : entry - tp

  if (riskDistance <= 0n || rewardDistance <= 0n) {
    return null
  }

  // Compute rewardDistance / riskDistance rounded HALF_UP to 2 decimal places using BigInt.
  const scaledNumerator = rewardDistance * 100n
  const quotient = scaledNumerator / riskDistance
  const remainder = scaledNumerator % riskDistance
  const rounded = remainder * 2n >= riskDistance ? quotient + 1n : quotient

  if (rounded <= 0n) {
    return null
  }

  const whole = rounded / 100n
  const frac = (rounded % 100n).toString().padStart(2, '0')
  const groupedWhole = whole.toString().replace(GROUP_DIGITS_PATTERN, ',')
  const formattedRatio = frac === '00' ? groupedWhole : `${groupedWhole}.${frac}`
  return `1 : ${formattedRatio}`
}

/**
 * Computes exact Fees & Swap total (fees + swapFee) preserving negative swap credits.
 * Approved V4 rule:
 * - Both null -> null (renders '—').
 * - One null, one provided -> returns the provided value.
 * - Both provided -> returns their sum.
 */
export function sumFeesAndSwap(
  fees: string | null | undefined,
  swapFee: string | null | undefined,
): string | null {
  const scale = 4
  const parsedFees = parseScaledBigInt(fees, scale)
  const parsedSwap = parseScaledBigInt(swapFee, scale)
  if (parsedFees === null && parsedSwap === null) {
    return null
  }
  if (parsedFees === null) {
    return formatScaledBigInt(parsedSwap!, scale)
  }
  if (parsedSwap === null) {
    return formatScaledBigInt(parsedFees, scale)
  }
  return formatScaledBigInt(parsedFees + parsedSwap, scale)
}

/**
 * Determines realized trade outcome for CLOSED trades only.
 */
export function getTradeOutcomeResult(
  status: TradeStatus,
  netPnl: string | null | undefined,
): TradeOutcomeResult {
  if (status === 'OPEN') {
    return null
  }
  const sign = getDecimalSign(netPnl)
  if (sign === 'positive') return 'WIN'
  if (sign === 'negative') return 'LOSS'
  if (sign === 'zero') return 'BREAK EVEN'
  return null
}

/**
 * Formats trade duration between openedAt and closedAt for CLOSED trades.
 */
export function formatTradeDuration(
  openedAt: string | null | undefined,
  closedAt: string | null | undefined,
  status: TradeStatus,
): string {
  if (status === 'OPEN' || !openedAt || !closedAt) {
    return KPI_UNAVAILABLE
  }
  const openMs = Date.parse(openedAt)
  const closeMs = Date.parse(closedAt)
  if (Number.isNaN(openMs) || Number.isNaN(closeMs) || closeMs < openMs) {
    return KPI_UNAVAILABLE
  }
  const totalSeconds = Math.floor((closeMs - openMs) / 1000)
  if (totalSeconds < 60) {
    return totalSeconds === 0 ? '0 min' : '< 1 min'
  }
  const totalMinutes = Math.floor(totalSeconds / 60)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) {
    const parts = [`${days}d`]
    if (hours > 0) parts.push(`${hours}h`)
    if (minutes > 0) parts.push(`${minutes}m`)
    return parts.join(' ')
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
  }
  return `${minutes} min`
}

/**
 * Formats an ISO-8601 timestamp with date and time (e.g., "Dec 30, 2026, 10:15 AM").
 */
export function formatTradeDateTime(
  isoTimestamp: string | null | undefined,
  timezone = 'UTC',
): string {
  if (typeof isoTimestamp !== 'string' || !isoTimestamp.trim()) {
    return KPI_UNAVAILABLE
  }
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) {
    return KPI_UNAVAILABLE
  }
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timezone || 'UTC',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(date)
  }
}

export function formatAssetClassLabel(assetClass: AssetClass): string {
  return ASSET_CLASS_LABELS[assetClass] ?? assetClass
}
