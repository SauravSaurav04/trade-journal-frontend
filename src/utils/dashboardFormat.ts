const DECIMAL_STRING_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/
const ISO_CURRENCY_PATTERN = /^[A-Z]{3}$/
const GROUP_DIGITS_PATTERN = /\B(?=(\d{3})+(?!\d))/g
const ASCII_LETTERS_ONLY_PATTERN = /^[A-Za-z]+$/

export const KPI_UNAVAILABLE = '—'
export const KPI_INFINITY = '∞'

export type DecimalSign = 'positive' | 'negative' | 'zero' | 'none'

interface ParsedDecimal {
  isNegative: boolean
  integerPart: string
  fractionPart: string
  isZero: boolean
}

function parseDecimalString(value: string | null | undefined): ParsedDecimal | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  const match = DECIMAL_STRING_PATTERN.exec(trimmed)
  if (!match) {
    return null
  }

  const rawSign = match[1]
  const rawInteger = match[2]
  const rawFraction = match[3] ?? ''

  const normalizedInteger = rawInteger.replace(/^0+/, '') || '0'
  const isZero = normalizedInteger === '0' && /^0*$/.test(rawFraction)

  return {
    isNegative: rawSign === '-' && !isZero,
    integerPart: normalizedInteger,
    fractionPart: rawFraction,
    isZero,
  }
}

function groupIntegerDigits(integerPart: string): string {
  return integerPart.replace(GROUP_DIGITS_PATTERN, ',')
}

/**
 * Trims trailing zeros beyond minDecimals without ever truncating or rounding
 * non-zero digits, preserving full backend decimal precision.
 */
function formatFractionPart(fractionPart: string, minDecimals: number): string {
  let trimmed = fractionPart.replace(/0+$/, '')
  if (trimmed.length < minDecimals) {
    trimmed = trimmed.padEnd(minDecimals, '0')
  }
  return trimmed
}

interface CurrencyMeta {
  prefix: string
  minDecimals: number
}

function resolveCurrencyMeta(currency: string | null | undefined): CurrencyMeta {
  const normalized = typeof currency === 'string' ? currency.trim().toUpperCase() : ''
  if (!normalized) {
    return { prefix: '', minDecimals: 2 }
  }

  if (!ISO_CURRENCY_PATTERN.test(normalized)) {
    return { prefix: `${normalized} `, minDecimals: 2 }
  }

  try {
    const formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalized,
    })
    const currencyPart = formatter.formatToParts(0).find((part) => part.type === 'currency')
    const resolvedOptions = formatter.resolvedOptions()
    const minDecimals =
      typeof resolvedOptions.maximumFractionDigits === 'number'
        ? resolvedOptions.maximumFractionDigits
        : 2

    const symbol = currencyPart?.value?.trim() || normalized
    const prefix = ASCII_LETTERS_ONLY_PATTERN.test(symbol) ? `${symbol} ` : symbol
    return { prefix, minDecimals }
  } catch {
    return { prefix: `${normalized} `, minDecimals: 2 }
  }
}

/**
 * Determines the numeric sign of a backend decimal string without converting
 * it to a JavaScript floating-point number.
 */
export function getDecimalSign(value: string | null | undefined): DecimalSign {
  const parsed = parseDecimalString(value)
  if (!parsed) {
    return 'none'
  }
  if (parsed.isZero) {
    return 'zero'
  }
  return parsed.isNegative ? 'negative' : 'positive'
}

/**
 * Formats a backend monetary decimal string using the account's currency code.
 * Uses pure string operations so precision is never lost to IEEE-754 floats.
 * Displays an explicit '+' sign for positive values, '-' for negative values,
 * and no sign for zero.
 */
export function formatCurrencyDecimal(
  value: string | null | undefined,
  currency: string | null | undefined,
): string {
  const parsed = parseDecimalString(value)
  if (!parsed) {
    return KPI_UNAVAILABLE
  }

  const { prefix, minDecimals } = resolveCurrencyMeta(currency)
  const groupedInteger = groupIntegerDigits(parsed.integerPart)
  const fraction = formatFractionPart(parsed.fractionPart, minDecimals)
  const magnitude = fraction.length > 0 ? `${groupedInteger}.${fraction}` : groupedInteger

  if (parsed.isZero) {
    return `${prefix}${magnitude}`
  }

  const sign = parsed.isNegative ? '-' : '+'
  return `${sign}${prefix}${magnitude}`
}

/**
 * Formats a backend percentage decimal string with at least the contract-defined
 * scale of 2 decimal places without losing any extra precision.
 */
export function formatPercentDecimal(
  value: string | null | undefined,
  minDecimals = 2,
): string {
  const parsed = parseDecimalString(value)
  if (!parsed) {
    return KPI_UNAVAILABLE
  }

  const groupedInteger = groupIntegerDigits(parsed.integerPart)
  const fraction = formatFractionPart(parsed.fractionPart, minDecimals)
  const magnitude = fraction.length > 0 ? `${groupedInteger}.${fraction}` : groupedInteger
  const sign = parsed.isNegative ? '-' : ''

  return `${sign}${magnitude}%`
}

/**
 * Formats a backend ratio decimal string with at least the contract-defined
 * scale of 2 decimal places without losing any extra precision.
 */
export function formatRatioDecimal(
  value: string | null | undefined,
  minDecimals = 2,
): string {
  const parsed = parseDecimalString(value)
  if (!parsed) {
    return KPI_UNAVAILABLE
  }

  const groupedInteger = groupIntegerDigits(parsed.integerPart)
  const fraction = formatFractionPart(parsed.fractionPart, minDecimals)
  const magnitude = fraction.length > 0 ? `${groupedInteger}.${fraction}` : groupedInteger
  const sign = parsed.isNegative ? '-' : ''

  return `${sign}${magnitude}`
}

/**
 * Formats Profit Factor, honoring the backend's profitFactorInfinite flag
 * before inspecting the nullable numeric string.
 */
export function formatProfitFactor(
  profitFactor: string | null | undefined,
  profitFactorInfinite: boolean,
): { display: string; isInfinite: boolean; isUnavailable: boolean } {
  if (profitFactorInfinite) {
    return {
      display: KPI_INFINITY,
      isInfinite: true,
      isUnavailable: false,
    }
  }

  const formatted = formatRatioDecimal(profitFactor, 2)
  if (formatted === KPI_UNAVAILABLE) {
    return {
      display: KPI_UNAVAILABLE,
      isInfinite: false,
      isUnavailable: true,
    }
  }

  return {
    display: formatted,
    isInfinite: false,
    isUnavailable: false,
  }
}
