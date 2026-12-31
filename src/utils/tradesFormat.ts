import type { TradeStatus } from '../types/dashboard.ts'
import { KPI_UNAVAILABLE } from './dashboardFormat.ts'

const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/
const GROUP_DIGITS_PATTERN = /\B(?=(\d{3})+(?!\d))/g

export type AvgRiskRewardTone = 'positive' | 'negative' | 'neutral' | 'muted'

export interface FormattedAvgRiskReward {
  display: string
  tone: AvgRiskRewardTone
}

/**
 * Formats Entry / Exit / Stop Loss / Take Profit decimal strings using pure
 * string operations (zero floating-point math):
 * - trims unnecessary trailing zeros
 * - maintains a minimum of 2 decimal places
 * - groups integer digits with commas
 * - preserves full non-zero precision
 */
export function formatTradePrice(value: string | null | undefined): string {
  if (typeof value !== 'string') {
    return KPI_UNAVAILABLE
  }
  const match = DECIMAL_PATTERN.exec(value.trim())
  if (!match) {
    return KPI_UNAVAILABLE
  }

  const rawSign = match[1]
  const rawInteger = match[2].replace(/^0+/, '') || '0'
  const rawFraction = match[3] ?? ''
  const isZero = rawInteger === '0' && /^0*$/.test(rawFraction)

  let fraction = rawFraction.replace(/0+$/, '')
  if (fraction.length < 2) {
    fraction = fraction.padEnd(2, '0')
  }

  const groupedInteger = rawInteger.replace(GROUP_DIGITS_PATTERN, ',')
  const sign = rawSign === '-' && !isZero ? '-' : ''
  return `${sign}${groupedInteger}.${fraction}`
}

/**
 * Rounds an unsigned decimal string to 2 decimal places using exact BigInt
 * HALF_UP arithmetic (zero floating-point operations).
 */
function roundUnsignedDecimalTo2(integerPart: string, fractionPart: string): bigint {
  if (fractionPart.length <= 2) {
    const padded = fractionPart.padEnd(2, '0')
    return BigInt(`${integerPart}${padded}`)
  }

  const kept = BigInt(`${integerPart}${fractionPart.slice(0, 2)}`)
  const roundDigit = Number(fractionPart[2])
  return roundDigit >= 5 ? kept + 1n : kept
}

/**
 * Formats AVG R:R derived from backend `rMultiple`:
 * - OPEN trades or NULL rMultiple -> '—' (muted)
 * - Break-even (0 or rounds to 0.00) -> '0 : 0' (neutral)
 * - Positive -> '+1 : X.XX' (positive)
 * - Negative -> '-1 : X.XX' (negative)
 */
export function formatAvgRiskReward(
  rMultiple: string | null | undefined,
  status: TradeStatus,
): FormattedAvgRiskReward {
  if (status === 'OPEN' || typeof rMultiple !== 'string') {
    return { display: KPI_UNAVAILABLE, tone: 'muted' }
  }

  const match = DECIMAL_PATTERN.exec(rMultiple.trim())
  if (!match) {
    return { display: KPI_UNAVAILABLE, tone: 'muted' }
  }

  const isNegative = match[1] === '-'
  const integerPart = match[2].replace(/^0+/, '') || '0'
  const fractionPart = match[3] ?? ''
  const scaled = roundUnsignedDecimalTo2(integerPart, fractionPart)

  if (scaled === 0n) {
    return { display: '0 : 0', tone: 'neutral' }
  }

  const whole = scaled / 100n
  const frac = (scaled % 100n).toString().padStart(2, '0')
  const groupedWhole = whole.toString().replace(GROUP_DIGITS_PATTERN, ',')
  const prefix = isNegative ? '-1' : '+1'

  return {
    display: `${prefix} : ${groupedWhole}.${frac}`,
    tone: isNegative ? 'negative' : 'positive',
  }
}

/**
 * Formats a trade timestamp (ISO-8601 UTC instant) into a concise display date
 * matching the Trades table design (e.g., "Dec 30, 2026") in the active timezone.
 */
export function formatTradeDate(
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
      timeZone: timezone || 'UTC',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
  }
}
